/**
 * Lock upstream: парсинг и сверка с read-only snapshot.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import yaml from 'js-yaml';
import { sha256File } from './hash.mjs';

const LOCK_DIGEST_RE = /^[a-f0-9]{64}$/;

/**
 * Относительный POSIX-путь без выхода из корня (lock keys, snapshot rel).
 * @param {string} relativePosix
 * @param {string} context для сообщения об ошибке
 */
export function assertSafeRelativeLockPath(relativePosix, context) {
	const n = String(relativePosix).replaceAll('\\', '/').trim();
	if (n === '') {
		throw new Error(`${context}: пустой путь`);
	}
	if (n.startsWith('/') || n.startsWith('\\')) {
		throw new Error(`${context}: абсолютные пути запрещены (${relativePosix})`);
	}
	const segments = n.split('/').filter((s) => s.length > 0);
	if (segments.some((s) => s === '..')) {
		throw new Error(`${context}: запрещён сегмент .. (${relativePosix})`);
	}
	if (segments.some((s) => s.includes(':'))) {
		throw new Error(`${context}: недопустимый сегмент пути (${relativePosix})`);
	}
}

/**
 * @param {string} text
 * @returns {{ upstream_ref: string, files: Record<string, string> }}
 */
export function parseLockYamlText(text) {
	const doc = yaml.load(text);
	if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
		throw new Error('Корень lock-файла должен быть объектом');
	}
	if (doc.upstream_ref === undefined || doc.upstream_ref === null || String(doc.upstream_ref).trim() === '') {
		throw new Error('Обязательное поле upstream_ref пустое или отсутствует');
	}
	if (!doc.files || typeof doc.files !== 'object' || Array.isArray(doc.files)) {
		throw new Error('Ожидается объект files с относительными путями upstream');
	}
	/** @type {Record<string, string>} */
	const files = {};
	for (const [k, v] of Object.entries(doc.files)) {
		const rel = String(k).replaceAll('\\', '/').trim();
		assertSafeRelativeLockPath(rel, `lock.files[${k}]`);
		const hex = String(v).trim().toLowerCase();
		if (!LOCK_DIGEST_RE.test(hex)) {
			throw new Error(`lock.files[${k}]: ожидается SHA-256 (64 hex), получено некорректное значение`);
		}
		files[rel] = hex;
	}
	return { upstream_ref: String(doc.upstream_ref).trim(), files };
}

/**
 * @param {string} snapshotRoot
 * @param {string} relativePosix путь от корня snapshot
 * @returns {string}
 */
export function resolveSnapshotFile(snapshotRoot, relativePosix) {
	const n = String(relativePosix).replaceAll('\\', '/').trim();
	assertSafeRelativeLockPath(n, 'snapshot');
	const segments = n.split('/').filter((s) => s.length > 0);
	const full = path.resolve(path.join(snapshotRoot, ...segments));
	const normalizedRoot = path.resolve(snapshotRoot);
	const rel = path.relative(normalizedRoot, full);
	if (rel.startsWith('..') || path.isAbsolute(rel)) {
		throw new Error(`Небезопасный путь snapshot: ${relativePosix}`);
	}
	return full;
}

/**
 * @param {{ upstream_ref: string, files: Record<string, string> }} lockDoc
 * @param {string} snapshotRoot
 * @returns {Promise<{ ok: boolean, errors: string[] }>}
 */
export async function verifyLockMatchesSnapshot(lockDoc, snapshotRoot) {
	const errors = [];
	for (const [rel, expectedHex] of Object.entries(lockDoc.files)) {
		let full;
		try {
			full = resolveSnapshotFile(snapshotRoot, rel);
		} catch (err) {
			errors.push(`${rel}: ${err instanceof Error ? err.message : String(err)}`);
			continue;
		}
		let actual;
		try {
			actual = (await sha256File(full)).toLowerCase();
		} catch {
			errors.push(`${rel}: файл отсутствует или не читается`);
			continue;
		}
		if (actual !== expectedHex) {
			errors.push(`${rel}: хеш не совпадает с lock (ожидалось ${expectedHex}, получено ${actual})`);
		}
	}
	return { ok: errors.length === 0, errors };
}

/**
 * @param {{ ok: boolean, errors: string[], snapshotRoot: string, lockLabel: string }} p
 */
export function formatLockValidationReport(p) {
	const lines = [
		'BMADRUS Validation Report — upstream lock',
		'Формат отчёта: 1.0 (UX-DR16)',
		`Статус: ${p.ok ? 'OK' : 'ERROR'}`,
		`Lock: ${p.lockLabel}`,
		`Snapshot: ${p.snapshotRoot}`,
	];
	if (p.errors.length > 0) {
		lines.push('Ошибки:');
		for (const e of p.errors) lines.push(`  - ${e}`);
	}
	return lines.join('\n');
}

/**
 * Рекурсивно собирает относительные пути файлов под корнем (только файлы).
 * @param {string} dir
 * @param {string} basePosix
 * @param {string[]} out
 */
async function collectFiles(dir, basePosix, out) {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	for (const e of entries) {
		const name = e.name;
		const rel = basePosix ? `${basePosix}/${name}` : name;
		const full = path.join(dir, name);
		if (e.isSymbolicLink()) {
			continue;
		}
		if (e.isDirectory()) {
			await collectFiles(full, rel, out);
		} else if (e.isFile()) {
			if (name.startsWith('.')) continue;
			out.push(rel.replaceAll('\\', '/'));
		}
	}
}

/**
 * @param {string} snapshotRoot
 * @param {string} upstreamRef
 * @returns {Promise<{ upstream_ref: string, files: Record<string, string> }>}
 */
export async function buildLockFromSnapshot(snapshotRoot, upstreamRef) {
	const abs = path.resolve(snapshotRoot);
	const relPaths = [];
	try {
		await collectFiles(abs, '', relPaths);
	} catch (err) {
		if (err && typeof err === 'object' && /** @type {{ code?: string }} */ (err).code === 'ENOENT') {
			throw new Error(`Каталог snapshot не найден или недоступен: ${abs}`);
		}
		throw err;
	}
	relPaths.sort();
	/** @type {Record<string, string>} */
	const files = {};
	for (const rel of relPaths) {
		const full = resolveSnapshotFile(abs, rel);
		const h = await sha256File(full);
		files[rel] = h.toLowerCase();
	}
	return { upstream_ref: upstreamRef.trim(), files };
}
