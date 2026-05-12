#!/usr/bin/env node
/**
 * Smoke установки (online) + публикуемый отчёт FR21 (история 5.2).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import fsProm from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import yaml from 'js-yaml';
import { formatSmokeReportMarkdown } from './lib/smoke-report-md.mjs';
import { sha256FileSync } from './lib/hash.mjs';

const toolkitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;
const cli = path.join(toolkitRoot, 'scripts', 'install-cli.mjs');

/** @type {{ version?: string }} */
let pkg;
try {
	pkg = JSON.parse(fs.readFileSync(path.join(toolkitRoot, 'package.json'), 'utf8'));
} catch (e) {
	process.stderr.write(e instanceof Error ? `${e.message}\n` : String(e));
	process.exit(1);
}

/**
 * @param {string[]} args
 * @param {string} cliPath
 * @param {string} cwd
 */
function runCli(args, cliPath, cwd) {
	const r = spawnSync(node, [cliPath, ...args], {
		cwd,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	if (r.status !== 0) {
		process.stderr.write(r.stderr || '');
		const err = new Error(`Команда завершилась с кодом ${r.status}: ${args.join(' ')}`);
		err.stderr = r.stderr;
		throw err;
	}
	return r.stdout;
}

/**
 * @param {string[]} args
 * @param {string} [cwd]
 */
function run(args, cwd = toolkitRoot) {
	return runCli(args, cli, cwd);
}

/**
 * Последний по дате production-like offline bundle из `reports/`.
 * @returns {string | null}
 */
function findLatestOfflineBundle() {
	const reportDir = path.join(toolkitRoot, 'reports');
	if (!fs.existsSync(reportDir)) return null;
	const entries = fs
		.readdirSync(reportDir)
		.filter((f) => f.startsWith('bmadrus-offline-bundle-') && f.endsWith('.tgz'))
		.map((f) => {
			const p = path.join(reportDir, f);
			return { p, mtime: fs.statSync(p).mtimeMs };
		})
		.sort((a, b) => b.mtime - a.mtime);
	return entries.length ? entries[0].p : null;
}

/**
 * @param {string} tgzPath
 * @param {string} destDir
 */
function extractTgz(tgzPath, destDir) {
	fs.mkdirSync(destDir, { recursive: true });
	const r = spawnSync('tar', ['-xf', tgzPath, '-C', destDir], {
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	if (r.status !== 0) {
		throw new Error((r.stderr || r.stdout || `tar: код ${r.status}`).trim());
	}
}

function tryGitSha() {
	for (const cwd of [toolkitRoot, path.resolve(toolkitRoot, '..')]) {
		const r = spawnSync('git', ['rev-parse', 'HEAD'], {
			cwd,
			encoding: 'utf8',
		});
		if (r.status === 0) {
			const s = (r.stdout || '').trim();
			if (s) return s;
		}
	}
	return undefined;
}

function readUpstreamRef() {
	try {
		const text = fs.readFileSync(path.join(toolkitRoot, 'upstream', 'lock.yaml'), 'utf8');
		const doc = yaml.load(text);
		if (doc && typeof doc === 'object' && doc.upstream_ref) return String(doc.upstream_ref);
	} catch {
		/* noop */
	}
	return undefined;
}

function readUpstreamDigest() {
	try {
		const p = path.join(toolkitRoot, 'upstream', 'lock.yaml');
		if (!fs.existsSync(p)) return undefined;
		return sha256FileSync(p).toLowerCase();
	} catch {
		return undefined;
	}
}

const tmp = await fsProm.mkdtemp(path.join(os.tmpdir(), 'bmadrus-smoke-'));
const target = tmp;
const customDir = path.join(target, '_bmad', 'custom');
await fsProm.mkdir(customDir, { recursive: true });
const marker = Buffer.from(`do-not-touch-${randomUUID()}`, 'utf8');
await fsProm.writeFile(path.join(customDir, 'marker.txt'), marker);

/** @type {import('./lib/smoke-report-md.mjs').SmokeScenarioRow[]} */
const scenarios = [];
let installPhaseMs = 0;

function add(id, titleRu, result, detailRu, uxDr4Code) {
	scenarios.push({ id, titleRu, result, detailRu, uxDr4Code });
}

try {
	const t0 = Date.now();
	run(['preflight', '-t', target]);
	run(['plan', '-t', target]);
	run(['apply', '-t', target, '--yes']);
	installPhaseMs = Date.now() - t0;
	add('clean-online', 'Чистая online-установка (preflight → plan → apply)', 'PASS', `Успешно, фаза ~${installPhaseMs} мс.`);
} catch (e) {
	add(
		'clean-online',
		'Чистая online-установка (preflight → plan → apply)',
		'FAIL',
		e instanceof Error ? e.message : String(e),
		'INSTALL_SMOKE',
	);
}

try {
	const offlineWork = await fsProm.mkdtemp(path.join(os.tmpdir(), 'bmadrus-smoke-offline-'));
	const tgzPath = findLatestOfflineBundle();
	if (!tgzPath) {
		throw new Error('Не найден reports/bmadrus-offline-bundle-*.tgz — выполните npm run make:bundle перед smoke.');
	}
	const tgzLabel = `reports/${path.basename(tgzPath)}`;
	const extractDir = path.join(offlineWork, 'extracted');
	extractTgz(tgzPath, extractDir);
	const manifestPath = path.join(extractDir, 'bundle-manifest.json');
	if (!fs.existsSync(manifestPath)) {
		throw new Error('В составе offline bundle нет bundle-manifest.json — пересоберите npm run make:bundle.');
	}
	const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
	if (!manifest || manifest.format !== 'bmadrus-offline-bundle') {
		throw new Error('bundle-manifest.json не похож на BMADRUS offline bundle.');
	}
	const bundleRoot = path.join(extractDir, 'package');
	const offlineCliPath = path.join(bundleRoot, 'scripts', 'install-cli.mjs');
	if (!fs.existsSync(offlineCliPath)) {
		throw new Error('В составе offline bundle нет package/scripts/install-cli.mjs — проверьте package.json / .npmignore');
	}
	const bundleModules = path.join(bundleRoot, 'node_modules');
	if (!fs.existsSync(bundleModules)) {
		throw new Error('В составе offline bundle нет package/node_modules — пересоберите самодостаточный bundle.');
	}
	const offlineTarget = await fsProm.mkdtemp(path.join(os.tmpdir(), 'bmadrus-smoke-offline-target-'));
	const offCustom = path.join(offlineTarget, '_bmad', 'custom');
	await fsProm.mkdir(offCustom, { recursive: true });
	await fsProm.writeFile(path.join(offCustom, 'marker.txt'), Buffer.from(`offline-${randomUUID()}`, 'utf8'));
	runCli(['preflight', '-t', offlineTarget], offlineCliPath, bundleRoot);
	runCli(['plan', '-t', offlineTarget], offlineCliPath, bundleRoot);
	runCli(['apply', '-t', offlineTarget, '--yes'], offlineCliPath, bundleRoot);
	add(
		'clean-offline',
		'Чистая offline-установка из release bundle',
		'PASS',
		`Распакован ${tgzLabel}; preflight/plan/apply выполнены из самодостаточного bundle без копирования зависимостей из рабочего дерева.`,
	);
} catch (e) {
	add(
		'clean-offline',
		'Чистая offline-установка из release bundle',
		'FAIL',
		e instanceof Error ? e.message : String(e),
		'OFFLINE_BUNDLE_SMOKE',
	);
}

try {
	const plan2 = run(['plan', '-t', target]);
	if (!plan2.includes('UNCHANGED') && !plan2.includes('изменений нет')) {
		if (plan2.includes('[CREATE]')) {
			throw new Error('Идемпотентность: повторный plan не должен содержать CREATE для тех же файлов');
		}
	}
	run(['apply', '-t', target, '--yes']);
	add('reinstall-same', 'Повторная установка той же версии (идемпотентность)', 'PASS', 'Повторный plan/apply без лишних CREATE.');
} catch (e) {
	add(
		'reinstall-same',
		'Повторная установка той же версии (идемпотентность)',
		'FAIL',
		e instanceof Error ? e.message : String(e),
		'REINSTALL_SMOKE',
	);
}

try {
	run(['rollback', '-t', target]);
	add('rollback', 'Откат (rollback)', 'PASS', 'rollback завершился без ошибки.');
} catch (e) {
	add('rollback', 'Откат (rollback)', 'FAIL', e instanceof Error ? e.message : String(e), 'ROLLBACK_SMOKE');
}

try {
	run(['apply', '-t', target, '--yes']);
	add('reinstall-after-rollback', 'Установка после отката', 'PASS', 'apply после rollback выполнен.');
} catch (e) {
	add(
		'reinstall-after-rollback',
		'Установка после отката',
		'FAIL',
		e instanceof Error ? e.message : String(e),
		'REINSTALL_AFTER_ROLLBACK',
	);
}

try {
	const after = await fsProm.readFile(path.join(customDir, 'marker.txt'));
	if (!after.equals(marker)) {
		throw new Error('FR2: файл в _bmad/custom/ изменился после smoke — запрещено');
	}
	add('custom-readonly', 'Зона `_bmad/custom/` не изменена сценариями', 'PASS', 'Маркерный файл совпадает побайтово.');
} catch (e) {
	add(
		'custom-readonly',
		'Зона `_bmad/custom/` не изменена сценариями',
		'FAIL',
		e instanceof Error ? e.message : String(e),
		'CUSTOM_ZONE',
	);
}

const metrics = {
	installPhaseMs,
	nfr1BudgetMs: 5000,
	nfr1Pass: installPhaseMs < 5000,
};

const offlineRow = scenarios.find((s) => s.id === 'clean-offline');
const offlinePass = Boolean(offlineRow && offlineRow.result === 'PASS');

/** Итог JSON: не READY, пока обязательный offline-сценарий не PASS (решение code review 2/2/1, ветка «1»). */
let reportStatus;
if (!metrics.nfr1Pass) {
	reportStatus = 'BLOCKED';
} else if (!offlinePass) {
	reportStatus = offlineRow?.result === 'FAIL' ? 'BLOCKED' : 'NEEDS WORK';
} else {
	reportStatus = 'READY';
}

const reportJson = {
	format: 'bmadrus-smoke-report',
	version: '1',
	status: reportStatus,
	summary: {
		customZoneUnchanged: scenarios.some((s) => s.id === 'custom-readonly' && s.result === 'PASS'),
		phases: scenarios.map((s) => s.id),
	},
	metrics,
	ux: {
		statusLabels: ['OK', 'WARNING', 'ERROR', 'BLOCKED', 'READY', 'PASS', 'FAIL', 'SKIP', 'NEEDS WORK'],
		note: 'UTF-8; Markdown-отчёт для релиза — UX-DR16',
	},
	fr21Scenarios: scenarios,
};

const runIso = new Date().toISOString();
const md = formatSmokeReportMarkdown({
	releaseVersion: pkg.version || '0.0.0',
	gitSha: tryGitSha(),
	upstreamRef: readUpstreamRef(),
	upstreamDigest: readUpstreamDigest(),
	osInfo: `${os.type()} ${os.release()} (${os.platform()})`,
	nodeVersion: process.version,
	runIsoDate: runIso,
	scenarios,
	metrics,
});

const verSafe = String(pkg.version || '0.0.0').replace(/[^a-zA-Z0-9._-]+/g, '_');
const reportDir = path.join(toolkitRoot, 'reports');
if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
const mdPath = path.join(reportDir, `smoke-report-${verSafe}.md`);
fs.writeFileSync(mdPath, md, 'utf8');

console.log(JSON.stringify(reportJson, null, 2));

if (!metrics.nfr1Pass) {
	throw new Error(
		`NFR1: фаза установки ${installPhaseMs} мс превышает бюджет 5000 мс (эталонный профиль см. docs/installation.md)`,
	);
}

const anyFail = scenarios.some((s) => s.result === 'FAIL');
if (anyFail) {
	throw new Error('Один или несколько сценариев FR21 завершились с FAIL — см. reports/smoke-report-*.md');
}

if (!offlinePass) {
	throw new Error(
		'Сценарий «Чистая offline-установка из release bundle» не PASS — релизный smoke не считается успешным (см. reports/smoke-report-*.md).',
	);
}
