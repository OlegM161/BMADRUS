#!/usr/bin/env node
/**
 * Агрегатор release gates (история 5.1): FR17–FR19, NFR4 (markdown), бюджет NFR3.
 * Запуск: из каталога BMADRUS — npm run release-check
 *
 * Коды выхода: 0 — OK; 1 — ошибка gate; 2 — превышен бюджет NFR3 (без ошибок gate).
 *
 * Переменные окружения:
 * - BMADRUS_RELEASE_CHECK_BUDGET_SEC — суммарный лимит гейтов, сек (по умолчанию 120)
 * - BMADRUS_GLOSSARY_STRICT=1 — задаётся внутри для шагов глоссария
 * - BMADRUS_RELEASE_CHECK_INCLUDE_BASELINE=1 — добавить npm run test:baseline
 * - BMADRUS_READINESS_REPORT=0 — не писать reports/readiness-report.md
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');
const node = process.execPath;
const strictGlossaryEnv = { BMADRUS_GLOSSARY_STRICT: '1' };
const markdownCli = path.join(toolkitRoot, 'node_modules', 'markdownlint-cli', 'markdownlint.js');

function readBudgetMs() {
	const sec = process.env.BMADRUS_RELEASE_CHECK_BUDGET_SEC;
	if (sec != null && sec !== '') {
		const n = Number(sec);
		if (!Number.isFinite(n) || n <= 0) {
			process.stderr.write(
				`BMADRUS_RELEASE_CHECK_BUDGET_SEC должно быть положительным числом, получено: ${sec}\n`,
			);
			process.exit(2);
		}
		return Math.round(n * 1000);
	}
	const ms = process.env.BMADRUS_RELEASE_CHECK_BUDGET_MS;
	if (ms != null && ms !== '') {
		const n = Number(ms);
		if (!Number.isFinite(n) || n <= 0) {
			process.stderr.write(
				`BMADRUS_RELEASE_CHECK_BUDGET_MS должно быть положительным числом, получено: ${ms}\n`,
			);
			process.exit(2);
		}
		return Math.round(n);
	}
	return 120_000;
}

const BUDGET_MS = readBudgetMs();

/**
 * @param {string} gateId
 * @param {string[]} command
 * @param {Record<string, string>} [extraEnv]
 */
function runGate(gateId, command, extraEnv = {}) {
	const t0 = performance.now();
	const r = spawnSync(command[0], command.slice(1), {
		cwd: toolkitRoot,
		encoding: 'utf8',
		env: {
			...process.env,
			...extraEnv,
			NO_COLOR: process.env.NO_COLOR || '1',
		},
	});
	const ms = Math.round(performance.now() - t0);
	const ok = r.status === 0;
	return {
		gateId,
		status: ok ? 'OK' : 'ERROR',
		ms,
		exitCode: r.status == null ? 1 : r.status,
		out: `${r.stdout || ''}${r.stderr || ''}`.trimEnd(),
	};
}

/** @type {{ gateId: string, command: string[], env?: Record<string, string> }[]} */
const gateDefs = [
	{
		gateId: 'FR17-artifact-contract',
		command: [node, path.join(toolkitRoot, 'scripts', 'validate-artifact-contract.mjs')],
	},
	{
		gateId: 'FR18-managed-paths',
		command: [
			node,
			path.join(toolkitRoot, 'scripts', 'validate-managed-paths.mjs'),
			path.join(toolkitRoot, 'config', 'managed-paths.example.yaml'),
		],
	},
	{
		gateId: 'FR18-mapping',
		command: [node, path.join(toolkitRoot, 'scripts', 'validate-mapping.mjs')],
	},
	{
		gateId: 'FR18-upstream-lock',
		command: [node, path.join(toolkitRoot, 'scripts', 'validate-upstream-lock.mjs')],
	},
	{
		gateId: 'FR19-glossary',
		command: [node, path.join(toolkitRoot, 'scripts', 'validate-glossary.mjs')],
		env: strictGlossaryEnv,
	},
	{
		gateId: 'FR19-glossary-content',
		command: [node, path.join(toolkitRoot, 'scripts', 'validate-glossary.mjs'), '--content-only'],
		env: strictGlossaryEnv,
	},
	{
		gateId: 'FR22-release-manifest',
		command: [node, path.join(toolkitRoot, 'scripts', 'release-metadata.mjs')],
	},
	{
		gateId: 'NFR4-markdown',
		command: [
			node,
			markdownCli,
			'-i',
			'**/prompts/**',
			'ru/source/**/*.md',
			'docs/**/*.md',
		],
	},
];

if (process.env.BMADRUS_RELEASE_CHECK_INCLUDE_BASELINE === '1') {
	gateDefs.push({
		gateId: 'baseline-lifecycle',
		command: [node, path.join(toolkitRoot, 'scripts', 'compare-baseline-lifecycle.mjs'), '--check'],
	});
}

if (process.env.BMADRUS_RELEASE_CHECK_INCLUDE_A11Y === '1') {
	gateDefs.push({
		gateId: 'UX-DR14-showcase-a11y',
		command: [node, path.join(toolkitRoot, 'scripts', 'check-showcase-a11y.mjs')],
	});
}

if (!fs.existsSync(markdownCli)) {
	process.stderr.write(
		`Не найден markdownlint-cli: ${markdownCli}. Выполните npm ci или npm install в BMADRUS (релизный прогон — без --omit=dev).\n`,
	);
	process.exit(2);
}

/** @type {{ gateId: string, status: string, ms: number, exitCode: number, out: string }[]} */
const results = [];
let stoppedAfterError = false;
for (const g of gateDefs) {
	if (stoppedAfterError) {
		results.push({
			gateId: g.gateId,
			status: 'BLOCKED',
			ms: 0,
			exitCode: -1,
			out: 'Не выполнялся: предыдущий gate завершился с ERROR.',
		});
		continue;
	}
	const r = runGate(g.gateId, g.command, g.env || {});
	results.push(r);
	if (r.status === 'ERROR') {
		stoppedAfterError = true;
	}
}

const manifestPath = path.join(toolkitRoot, 'reports', 'release-manifest.json');
const fr22 = results.find((r) => r.gateId === 'FR22-release-manifest' && r.status === 'OK');
if (fr22 && fs.existsSync(manifestPath)) {
	try {
		const raw = fs.readFileSync(manifestPath, 'utf8');
		const manifest = JSON.parse(raw);
		const bundleDigest =
			manifest && typeof manifest.bundleDigest === 'string' ? manifest.bundleDigest.trim() : '';
		if (
			bundleDigest.length > 0 &&
			(bundleDigest.startsWith('placeholder:') || bundleDigest.includes('not-produced'))
		) {
			fr22.status = 'WARNING';
			fr22.out = `bundleDigest — плейсхолдер (${bundleDigest}). До публикации tarball задайте BMADRUS_BUNDLE_DIGEST.`;
		}
	} catch {
		/* noop */
	}
}

const totalMs = results.reduce((a, r) => a + r.ms, 0);
const overBudget = totalMs > BUDGET_MS;
const anyError = results.some((r) => r.status === 'ERROR');

let overall;
if (anyError) {
	overall = 'BLOCKED';
} else if (overBudget) {
	overall = 'NEEDS WORK';
} else {
	overall = 'READY';
}

const budgetSec = (BUDGET_MS / 1000).toFixed(1);
const totalSec = (totalMs / 1000).toFixed(2);

const lines = [];
lines.push('=== BMADRUS Readiness Report ===');
lines.push(`Overall: ${overall} (${overall === 'READY' ? 'все ворота прошли в бюджете' : overall === 'BLOCKED' ? 'есть ворота с ошибкой' : 'превышен бюджет времени NFR3'})`);
lines.push('');
lines.push('Gates (текстовые статусы OK / WARNING / ERROR / BLOCKED — UX-DR5):');
for (const r of results) {
	lines.push(`- [${r.status}] ${r.gateId} (${r.ms} ms)`);
	if ((r.status === 'ERROR' || r.status === 'WARNING') && r.out) {
		const snippet = r.out.length > 1200 ? `${r.out.slice(0, 1200)}\n…` : r.out;
		lines.push(`  Заметка:\n  ${snippet.split('\n').join('\n  ')}`);
	}
	if (r.status === 'BLOCKED' && r.out) {
		lines.push(`  ${r.out}`);
	}
}

lines.push('');
lines.push(`Timings: сумма шагов ${totalSec} s, бюджет ${budgetSec} s (${overBudget ? 'ПРЕВЫШЕН' : 'не превышен'})`);
if (anyError) {
	lines.push('');
	lines.push('Next action (блокеры): исправьте первый gate со статусом ERROR и повторите npm run release-check.');
} else if (overBudget) {
	lines.push('');
	lines.push(
		'Next action (NFR3): сократите время самых медленных шагов или разнесите проверки; при необходимости задайте BMADRUS_RELEASE_CHECK_BUDGET_SEC для локального профиля.',
	);
}

const reportText = `${lines.join('\n')}\n`;
process.stdout.write(reportText);

const writeReport = process.env.BMADRUS_READINESS_REPORT !== '0';
if (writeReport) {
	const reportDir = path.join(toolkitRoot, 'reports');
	if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
	fs.writeFileSync(path.join(reportDir, 'readiness-report.md'), reportText, 'utf8');
}

let exitCode = 0;
if (anyError) {
	exitCode = 1;
} else if (overBudget) {
	exitCode = 2;
}
process.exit(exitCode);
