#!/usr/bin/env node
/**
 * Сравнение эталонных артефактов lifecycle (FR16, история 4.5).
 * Запуск из корня BMADRUS: npm run test:baseline
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');
const manifestPath = path.join(
	toolkitRoot,
	'fixtures',
	'baseline-lifecycle',
	'manifest.json',
);
const reportPath = path.join(toolkitRoot, 'reports', 'baseline-lifecycle-diff.md');

function normalizeContent(buf) {
	return Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
}

function sha256(buf) {
	return crypto.createHash('sha256').update(buf).digest('hex');
}

async function loadManifest() {
	const raw = await fs.readFile(manifestPath, 'utf8');
	return JSON.parse(raw);
}

async function writeReport(lines) {
	await fs.mkdir(path.dirname(reportPath), { recursive: true });
	await fs.writeFile(reportPath, lines.join('\n'), 'utf8');
}

async function updateManifest() {
	const baseDir = path.join(toolkitRoot, 'fixtures', 'baseline-lifecycle');
	const files = ['prd-rus-header.md', 'sprint-rus-snippet.yaml'];
	const entries = [];
	for (const rel of files) {
		const abs = path.join(baseDir, rel);
		const buf = normalizeContent(await fs.readFile(abs));
		entries.push({
			path: `fixtures/baseline-lifecycle/${rel}`,
			sha256: sha256(buf),
		});
	}
	const manifest = {
		version: 1,
		updated: new Date().toISOString(),
		files: entries,
	};
	await fs.writeFile(
		manifestPath,
		`${JSON.stringify(manifest, null, 2)}\n`,
		'utf8',
	);
	process.stdout.write(`manifest обновлён: ${manifestPath}\n`);
}

async function check() {
	let manifest;
	try {
		manifest = await loadManifest();
	} catch (e) {
		await writeReport([
			'# Сравнение baseline lifecycle',
			'',
			'**Статус:** BLOCKED',
			'',
			'Не удалось прочитать manifest.json.',
			String(e),
		]);
		process.stderr.write(`BMADRUS_BASELINE_BLOCKED: ${e.message}\n`);
		process.exit(2);
	}

	const lines = [
		'# Сравнение baseline lifecycle',
		'',
		`Дата проверки: ${new Date().toISOString()}`,
		'',
	];

	let failed = false;
	for (const entry of manifest.files) {
		const abs = path.join(toolkitRoot, entry.path.replaceAll('/', path.sep));
		let buf;
		try {
			buf = await fs.readFile(abs);
		} catch (e) {
			failed = true;
			lines.push(`## ${entry.path}`, '', `**BLOCKED:** файл не найден: ${e.message}`, '');
			continue;
		}
		const hash = sha256(normalizeContent(buf));
		const ok = hash === entry.sha256;
		if (!ok) failed = true;
		lines.push(
			`## ${entry.path}`,
			'',
			`- Ожидаемый SHA-256: \`${entry.sha256}\``,
			`- Фактический SHA-256: \`${hash}\``,
			`- Результат: ${ok ? 'OK' : 'NEEDS WORK'}`,
			'',
		);
	}

	lines.unshift('');
	const status = failed ? 'NEEDS WORK' : 'OK';
	lines.splice(3, 0, `**Итог:** ${status}`, '');

	await writeReport(lines);
	if (failed) {
		process.stderr.write(
			`BMADRUS_BASELINE_MISMATCH: отчёт ${reportPath}\n`,
		);
		process.exit(1);
	}
	process.stdout.write('baseline lifecycle: OK\n');
}

const argv = process.argv.slice(2);
const flags = new Set(['--check', '--update-manifest']);
const unknown = argv.filter((a) => !flags.has(a));
if (unknown.length > 0) {
	process.stderr.write(
		`Предупреждение: неизвестные аргументы: ${unknown.join(', ')} (ожидаются только --check и/или --update-manifest)\n`,
	);
}
if (argv.includes('--update-manifest')) {
	await updateManifest();
} else {
	// Режим по умолчанию — проверка; --check явный синоним для скриптов и npm.
	await check();
}
