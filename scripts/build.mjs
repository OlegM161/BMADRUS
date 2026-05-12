#!/usr/bin/env node
/**
 * MVP AOT сборка: ru/source (+ политика mapped в mapping.yaml) → dist/ (история 3.2).
 * Детерминизм: сортированный порядок, UTF-8, переводы строк в LF при записи текста.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseMappingYamlText } from './lib/mapping-validate.mjs';
import { formatActionableErrorBlock } from './lib/actionable-error.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');

function posix(p) {
	return p.replaceAll('\\', '/');
}

function dieBuild(msg, meta = {}) {
	const block = formatActionableErrorBlock({
		code: meta.code || 'BUILD_FAILED',
		path: meta.path,
		cause: msg,
		action:
			meta.action ||
			'Исправьте входные файлы, прогоните npm run validate:glossary и повторите npm run build:ru.',
		retryable: true,
		severity: meta.severity || 'blocker',
	});
	process.stderr.write(`${block}\n`);
	process.exit(1);
}

function normText(buf) {
	return buf.replace(/\r\n/g, '\n');
}

function prepareDist() {
	const distDir = path.join(toolkitRoot, 'dist');
	if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
	for (const name of fs.readdirSync(distDir)) {
		if (name === 'README.md') continue;
		fs.rmSync(path.join(distDir, name), { recursive: true, force: true });
	}
}

/**
 * @param {string} rootDir
 * @returns {string[]} относительные пути от rootDir, через `/`
 */
function listFilesSorted(rootDir) {
	/** @type {string[]} */
	const out = [];
	function walk(rel) {
		const abs = path.join(rootDir, rel);
		const ents = fs.readdirSync(abs, { withFileTypes: true });
		const names = ents.map((e) => e.name).sort((a, b) => a.localeCompare(b, 'ru'));
		for (const name of names) {
			const e = ents.find((x) => x.name === name);
			if (!e) continue;
			const nextRel = rel ? `${rel}/${name}` : name;
			if (e.isDirectory()) walk(nextRel);
			else if (e.isFile()) out.push(nextRel.replaceAll('\\', '/'));
		}
	}
	if (!fs.existsSync(rootDir)) return [];
	walk('');
	return out.sort((a, b) => a.localeCompare(b, 'ru'));
}

function copyDeterministic(absSrc, absDst) {
	const buf = fs.readFileSync(absSrc);
	const isBinary = /\.(png|jpg|jpeg|gif|ico|woff2?)$/i.test(absSrc);
	fs.mkdirSync(path.dirname(absDst), { recursive: true });
	if (isBinary) {
		fs.writeFileSync(absDst, buf);
		return;
	}
	const text = normText(buf.toString('utf8'));
	fs.writeFileSync(absDst, text, 'utf8');
}

function planCopyWholeSource() {
	const srcRoot = path.join(toolkitRoot, 'ru', 'source');
	if (!fs.existsSync(srcRoot)) {
		dieBuild('Каталог ru/source отсутствует — скопировать нечего.', {
			code: 'BUILD_MISSING_SOURCE',
			action: 'Создайте ru/source или проверьте рабочий каталог.',
		});
	}
	/** @type {{ from: string, to: string }[]} */
	const plans = [];
	for (const rel of listFilesSorted(srcRoot)) {
		const fromAbs = path.join(srcRoot, rel);
		const toAbs = path.join(toolkitRoot, 'dist', rel);
		plans.push({ from: fromAbs, to: toAbs });
	}
	return plans.sort((a, b) =>
		posix(path.relative(toolkitRoot, a.to)).localeCompare(
			posix(path.relative(toolkitRoot, b.to)),
			'ru',
		),
	);
}

function parseMappingDoc() {
	const mapPath = path.join(toolkitRoot, 'ru', 'mapping', 'mapping.yaml');
	let text;
	try {
		text = fs.readFileSync(mapPath, 'utf8');
	} catch {
		return null;
	}
	return parseMappingYamlText(text);
}

function planFromMapping(doc) {
	const rows = [...doc.rows].filter((r) => r && String(r.status).trim() === 'mapped');
	rows.sort((a, b) =>
		String(a.upstream_path || '').localeCompare(String(b.upstream_path || ''), 'ru'),
	);

	/** @type {{ from: string, to: string }[]} */
	const plans = [];
	for (const row of rows) {
		const ruPathRaw = row.ru_path !== undefined ? String(row.ru_path).trim() : '';
		if (!ruPathRaw) continue;
		const ruPath = posix(ruPathRaw);
		if (!ruPath.startsWith('ru/source/')) {
			dieBuild(`Строка mapping ожидает ru_path с префиксом ru/source/: «${ruPath}»`, {
				code: 'BUILD_MAPPING_RU_PATH',
			});
		}
		const rel = ruPath.slice('ru/source/'.length);
		const absFrom = path.join(toolkitRoot, 'ru', 'source', ...rel.split('/'));
		if (!fs.existsSync(absFrom) || !fs.statSync(absFrom).isFile()) {
			dieBuild(`Файл ru_path не найден: ru/source/${rel}`, {
				code: 'BUILD_SOURCE_MISSING',
				path: posix(path.relative(toolkitRoot, absFrom)),
			});
		}
		const absTo = path.join(toolkitRoot, 'dist', ...rel.split('/'));
		plans.push({ from: absFrom, to: absTo });
	}
	return plans.sort((a, b) =>
		posix(path.relative(toolkitRoot, a.to)).localeCompare(
			posix(path.relative(toolkitRoot, b.to)),
			'ru',
		),
	);
}

console.log('BMADRUS_BUILD: начало сборки ru → dist');

const vg = spawnSync(process.execPath, [path.join(__dirname, 'validate-glossary.mjs')], {
	cwd: toolkitRoot,
	encoding: 'utf8',
});
if (vg.stderr) process.stderr.write(vg.stderr);
if (vg.stdout) process.stdout.write(vg.stdout);
if (vg.status !== 0) {
	dieBuild('Валидация глоссария завершилась с ошибкой — сборка остановлена.', {
		code: 'BUILD_GLOSSARY_GATE',
		action: 'Выполните npm run validate:glossary и исправьте терминологию или схему.',
	});
}

prepareDist();

/** @type {{ from: string, to: string }[]} */
let plans;
try {
	const doc = parseMappingDoc();
	const mappedRows =
		doc &&
		Array.isArray(doc.rows) &&
		doc.rows.some((r) => r && String(r.status).trim() === 'mapped');
	if (mappedRows) plans = planFromMapping(doc);
	else {
		console.log(
			'BMADRUS_BUILD: в mapping.yaml нет строк со status=mapped — копируется всё дерево ru/source (MVP).',
		);
		plans = planCopyWholeSource();
		if (plans.length === 0) {
			dieBuild('Не найдены файлы в ru/source для копирования.', { code: 'BUILD_EMPTY_SOURCE' });
		}
	}
} catch (e) {
	dieBuild(e instanceof Error ? e.message : String(e), {
		code: 'BUILD_MAPPING_PARSE',
		path: 'ru/mapping/mapping.yaml',
	});
}

for (const p of plans) copyDeterministic(p.from, p.to);

console.log('BMADRUS_BUILD: готово');
console.log(`BMADRUS_BUILD: записано файлов: ${plans.length}`);
process.exit(0);
