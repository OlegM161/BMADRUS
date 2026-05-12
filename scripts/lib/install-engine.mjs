import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import {
	isUnderManagedAllowlist,
	isUnderCustomZone,
	normalizeManifestPath
} from './managed-paths.mjs';
import { sha256File, sha256Buffer } from './hash.mjs';

export const INSTALLED_MANIFEST_REL = '_bmad/installed-manifest.json';
export const STATE_FILE_REL = '_bmad/.bmadrus-state.json';
export const BACKUP_ROOT_REL = '_bmad/.bmadrus-backup';

/**
 * Обход каталога-источника (stub layer): относительные пути POSIX от stubRoot.
 * @param {string} stubRoot
 * @returns {Promise<string[]>}
 */
export async function listStubFilesRecursive(stubRoot) {
	const out = [];
	async function walk(dir, relPrefix) {
		const entries = await fs.readdir(dir, { withFileTypes: true });
		for (const e of entries) {
			const rel = relPrefix ? `${relPrefix}/${e.name}` : e.name;
			const full = path.join(dir, e.name);
			if (e.isDirectory()) {
				await walk(full, rel);
			} else if (e.isFile()) {
				out.push(rel.replace(/\\/g, '/'));
			}
		}
	}
	await walk(stubRoot, '');
	return out;
}

/**
 * @param {string} stubRoot
 * @param {string} targetRoot
 * @param {string[]} allowPrefixes
 */
export async function buildInstallPlan(stubRoot, targetRoot, allowPrefixes) {
	const stubFiles = await listStubFilesRecursive(stubRoot);
	/** @type {{ relativePath: string, action: 'create'|'update'|'unchanged', sourceSha256: string, targetSha256?: string|null }[]} */
	const ops = [];

	for (const rel of stubFiles) {
		const posixRel = normalizeManifestPath(rel);
		if (!isUnderManagedAllowlist(posixRel, allowPrefixes)) {
			continue;
		}
		if (isUnderCustomZone(posixRel)) {
			const err = new Error('CUSTOM_ZONE_WRITE');
			err.code = 'CUSTOM_ZONE_WRITE';
			throw err;
		}
		const srcAbs = path.join(stubRoot, ...posixRel.split('/'));
		const tgtAbs = path.join(targetRoot, ...posixRel.split('/'));
		const sourceSha256 = await sha256File(srcAbs);
		let targetSha256 = null;
		let action = 'create';
		try {
			targetSha256 = await sha256File(tgtAbs);
			if (targetSha256 === sourceSha256) {
				action = 'unchanged';
			} else {
				action = 'update';
			}
		} catch {
			action = 'create';
		}
		ops.push({ relativePath: posixRel, action, sourceSha256, targetSha256 });
	}
	return ops;
}

/**
 * @param {typeof buildInstallPlan extends (...a: infer A) => any ? A : never} args
 */
export function planHasWrites(ops) {
	return ops.some((o) => o.action === 'create' || o.action === 'update');
}

/**
 * @param {Awaited<ReturnType<typeof buildInstallPlan>>} ops
 */
export function formatPlanReport(ops) {
	const hasPendingWrites = planHasWrites(ops);
	const statusLine = hasPendingWrites ? 'STATUS: OK' : 'STATUS: WARNING';
	const lines = [statusLine, 'План изменений (managed-paths, без записи на диск):', ''];
	for (const o of ops) {
		const tag = o.action.toUpperCase();
		const extra = o.targetSha256 ? ` было:${o.targetSha256.slice(0, 8)}…` : '';
		lines.push(`  [${tag}] ${o.relativePath} sha256=${o.sourceSha256.slice(0, 12)}…${extra}`);
	}
	if (!hasPendingWrites) {
		lines.push('');
		lines.push('Изменений нет — дерево уже соответствует слою.');
	}
	lines.push('');
	lines.push('Следующий безопасный шаг (UX-DR9): просмотрите план, затем `apply` с явным подтверждением или отмена.');
	return lines.join('\n');
}

/**
 * @param {string} targetRoot
 * @param {Awaited<ReturnType<typeof buildInstallPlan>>} ops
 * @param {string} backupId
 */
export async function createBackup(targetRoot, ops, backupId) {
	const backupDir = path.join(targetRoot, ...BACKUP_ROOT_REL.split('/'), backupId);
	await fs.mkdir(backupDir, { recursive: true });
	/** @type {{ backupId: string, files: { relativePath: string, backupRel: string }[] }} */
	const manifest = { backupId, files: [] };

	for (const o of ops) {
		if (o.action !== 'update') {
			continue;
		}
		const tgtAbs = path.join(targetRoot, ...o.relativePath.split('/'));
		try {
			const buf = await fs.readFile(tgtAbs);
			const safeName = o.relativePath.replace(/\//g, '__');
			const backupRel = `${safeName}.bak`;
			await fs.writeFile(path.join(backupDir, backupRel), buf);
			manifest.files.push({ relativePath: o.relativePath, backupRel });
		} catch {
			// нет файла — пропуск
		}
	}
	const withCreates = { ...manifest, createdPaths: ops.filter((o) => o.action === 'create').map((o) => o.relativePath) };
	await fs.writeFile(
		path.join(backupDir, 'backup-manifest.json'),
		JSON.stringify(withCreates, null, 2),
		'utf8'
	);
	return withCreates;
}

/**
 * Атомарная запись: temp в том же каталоге, затем rename.
 * @param {string} targetFile
 * @param {Buffer} data
 */
async function atomicWriteFile(targetFile, data) {
	await fs.mkdir(path.dirname(targetFile), { recursive: true });
	const tmp = `${targetFile}.${randomUUID()}.tmp`;
	await fs.writeFile(tmp, data);
	await fs.rename(tmp, targetFile);
}

/**
 * @param {string} stubRoot
 * @param {string} targetRoot
 * @param {Awaited<ReturnType<typeof buildInstallPlan>>} ops
 * @param {object} opts
 * @param {boolean} [opts.allowOverwrite]
 * @param {Awaited<ReturnType<typeof readInstalledManifest>>|null} [opts.installedManifest]
 */
export async function applyPlan(stubRoot, targetRoot, ops, opts = {}) {
	const toApply = ops.filter((o) => o.action === 'create' || o.action === 'update');
	/** @type {Record<string, string>} */
	const byPath = {};
	if (opts.installedManifest && Array.isArray(opts.installedManifest.files)) {
		for (const f of opts.installedManifest.files) {
			byPath[f.relativePath] = f.sha256;
		}
	}

	for (const o of toApply) {
		const tgtAbs = path.join(targetRoot, ...o.relativePath.split('/'));
		let curHash = null;
		try {
			curHash = await sha256File(tgtAbs);
		} catch {
			curHash = null;
		}

		if (!opts.allowOverwrite) {
			const expected = byPath[o.relativePath];
			if (
				expected !== undefined &&
				curHash !== null &&
				curHash !== expected &&
				curHash !== o.sourceSha256
			) {
				const err = new Error('MANAGED_DRIFT');
				err.code = 'MANAGED_DRIFT';
				err.path = o.relativePath;
				throw err;
			}
			if (o.action === 'update' && curHash !== o.targetSha256) {
				const err = new Error('MANAGED_DRIFT');
				err.code = 'MANAGED_DRIFT';
				err.path = o.relativePath;
				throw err;
			}
		}
		const srcAbs = path.join(stubRoot, ...o.relativePath.split('/'));
		const buf = await fs.readFile(srcAbs);
		await atomicWriteFile(tgtAbs, buf);
	}
}

/**
 * @param {string} targetRoot
 * @param {Awaited<ReturnType<typeof buildInstallPlan>>} ops
 * @param {string} toolkitVersion
 */
export async function writeInstalledManifest(targetRoot, ops, toolkitVersion) {
	const files = [];
	for (const o of ops) {
		if (o.action === 'unchanged' || o.action === 'create' || o.action === 'update') {
			const tgtAbs = path.join(targetRoot, ...o.relativePath.split('/'));
			const h = await sha256File(tgtAbs);
			const st = await fs.stat(tgtAbs);
			files.push({
				relativePath: o.relativePath,
				sha256: h,
				size: st.size
			});
		}
	}
	const doc = {
		schemaVersion: '1',
		installId: randomUUID(),
		toolkitVersion,
		timestamp: new Date().toISOString(),
		files
	};
	const manifestPath = path.join(targetRoot, ...INSTALLED_MANIFEST_REL.split('/'));
	await atomicWriteFile(manifestPath, Buffer.from(JSON.stringify(doc, null, 2), 'utf8'));
	return doc;
}

/**
 * @param {string} targetRoot
 */
export async function readInstalledManifest(targetRoot) {
	const manifestPath = path.join(targetRoot, ...INSTALLED_MANIFEST_REL.split('/'));
	const raw = await fs.readFile(manifestPath, 'utf8');
	return JSON.parse(raw);
}

/**
 * @param {string} targetRoot
 */
export async function verifyInstalled(targetRoot) {
	const doc = await readInstalledManifest(targetRoot);
	for (const f of doc.files) {
		const p = path.join(targetRoot, ...f.relativePath.split('/'));
		const h = await sha256File(p);
		if (h !== f.sha256) {
			const err = new Error('VERIFY_FAILED');
			err.code = 'VERIFY_FAILED';
			err.path = f.relativePath;
			throw err;
		}
	}
	return true;
}

/**
 * @param {string} targetRoot
 * @param {string} backupId
 */
export async function rollbackFromBackup(targetRoot, backupId) {
	const backupDir = path.join(targetRoot, ...BACKUP_ROOT_REL.split('/'), backupId);
	const raw = await fs.readFile(path.join(backupDir, 'backup-manifest.json'), 'utf8');
	const manifest = JSON.parse(raw);
	for (const f of manifest.files || []) {
		const buf = await fs.readFile(path.join(backupDir, f.backupRel));
		const tgt = path.join(targetRoot, ...f.relativePath.split('/'));
		await atomicWriteFile(tgt, buf);
	}
	for (const rel of manifest.createdPaths || []) {
		try {
			await fs.unlink(path.join(targetRoot, ...rel.split('/')));
		} catch {
			// уже отсутствует
		}
	}
	const installedPath = path.join(targetRoot, ...INSTALLED_MANIFEST_REL.split('/'));
	try {
		await fs.unlink(installedPath);
	} catch {
		// ignore
	}
}

/**
 * @param {string} targetRoot
 * @param {string} backupId
 */
export async function saveState(targetRoot, backupId, installId) {
	const statePath = path.join(targetRoot, ...STATE_FILE_REL.split('/'));
	await fs.mkdir(path.dirname(statePath), { recursive: true });
	const doc = { latestBackupId: backupId, lastInstallId: installId };
	await atomicWriteFile(statePath, Buffer.from(JSON.stringify(doc, null, 2), 'utf8'));
}

/**
 * @param {string} targetRoot
 */
export async function readState(targetRoot) {
	const statePath = path.join(targetRoot, ...STATE_FILE_REL.split('/'));
	const raw = await fs.readFile(statePath, 'utf8');
	return JSON.parse(raw);
}

/**
 * @param {string} importMetaUrl
 */
export function toolkitRootFromHere(importMetaUrl) {
	return path.resolve(path.dirname(fileURLToPath(importMetaUrl)), '../..');
}
