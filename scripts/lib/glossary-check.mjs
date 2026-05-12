/**
 * Загрузка глоссария, связка mapping → id, поиск запретных формулировок (истории 3.1, 3.5).
 */

import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parseMappingYamlText } from './mapping-validate.mjs';

/** @typedef {{ id: string, russianLabel: string, forbiddenAlternatives?: string[] }} GlossaryTerm */

const DEFAULT_TEXT_EXTS = new Set(['.md', '.yaml', '.yml', '.txt', '.mdc']);

/**
 * @param {string} toolkitRoot
 * @param {object} opts
 * @param {'default' | 'content'} [opts.scanMode]
 * @returns {Promise<{ violations: Array<{ type: string, relativePath: string, line?: number, message: string }>, infos: string[] }>}
 */
export async function runGlossaryValidation(toolkitRoot, opts = {}) {
	const scanMode = opts.scanMode || 'default';

	const violations = [];
	/** @type {string[]} */
	const infos = [];

	const termsPath = path.join(toolkitRoot, 'glossary', 'terms.yaml');
	const schemaPath = path.join(toolkitRoot, 'schemas', 'glossary.schema.json');

	let termsText;
	try {
		termsText = fs.readFileSync(termsPath, 'utf8');
	} catch (e) {
		violations.push({
			type: 'READ',
			relativePath: path.relative(toolkitRoot, termsPath).replaceAll('\\', '/'),
			message: `Не удалось прочитать глоссарий: ${e instanceof Error ? e.message : String(e)}`,
		});
		return { violations, infos };
	}

	let doc;
	try {
		doc = yaml.load(termsText);
	} catch (e) {
		violations.push({
			type: 'PARSE',
			relativePath: 'glossary/terms.yaml',
			message: `YAML глоссария не разобран: ${e instanceof Error ? e.message : String(e)}`,
		});
		return { violations, infos };
	}

	let schema;
	try {
		schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
	} catch (e) {
		violations.push({
			type: 'SCHEMA_READ',
			relativePath: path.relative(toolkitRoot, schemaPath).replaceAll('\\', '/'),
			message: `Схема глоссария недоступна: ${e instanceof Error ? e.message : String(e)}`,
		});
		return { violations, infos };
	}

	const ajv = new Ajv({ allErrors: true, strict: false });
	addFormats(ajv);
	const validate = ajv.compile(schema);
	if (!validate(doc)) {
		const lines = (validate.errors || []).map(
			(err) =>
				`BMADRUS_GLOSSARY_SCHEMA_INVALID: ${err.instancePath || '(корень)'} ${err.message || ''}`,
		);
		for (const line of lines) {
			violations.push({
				type: 'SCHEMA_INVALID',
				relativePath: 'glossary/terms.yaml',
				message: line,
			});
		}
		return { violations, infos };
	}

	/** @type {GlossaryTerm[]} */
	const terms = doc.terms;
	const idSet = new Set(terms.map((t) => t.id));

	const mappingRel = 'ru/mapping/mapping.yaml';
	const mappingAbs = path.join(toolkitRoot, 'ru', 'mapping', 'mapping.yaml');

	try {
		const mapText = fs.readFileSync(mappingAbs, 'utf8');
		const mapDoc = parseMappingYamlText(mapText);
		const rows = mapDoc.rows || [];
		if (!Array.isArray(rows) || rows.length === 0) {
			infos.push(
				'WARNING: файл mapping содержит 0 строк — проверка glossary_term_ids пропущена (не ошибка).',
			);
		} else {
			let anyIds = false;
			for (let i = 0; i < rows.length; i++) {
				const row = rows[i];
				const gid = row.glossary_term_ids;
				if (!Array.isArray(gid) || gid.length === 0) continue;
				anyIds = true;
				for (let j = 0; j < gid.length; j++) {
					const id = String(gid[j]).trim();
					if (!idSet.has(id)) {
						violations.push({
							type: 'MISSING_ID',
							relativePath: mappingRel,
							message: `Идентификатор «${id}» из glossary_term_ids отсутствует в glossary/terms.yaml (якорь: элемент массива rows с индексом ${i}; это индекс в разобранном YAML, не номер строки файла).`,
						});
					}
				}
			}
			if (!anyIds) {
				infos.push(
					'INFO: в строках mapping нет glossary_term_ids — проверка ссылок на термины пропущена.',
				);
			}
		}
	} catch (e) {
		infos.push(
			`WARNING: mapping не прочитан (${e instanceof Error ? e.message : String(e)}) — проверка id пропущена.`,
		);
	}

	/** @type {{ root: string, relBase: string }[]} */
	let scanRoots = [];

	if (scanMode === 'default') {
		scanRoots.push({
			root: path.join(toolkitRoot, 'ru', 'source'),
			relBase: 'ru/source',
		});
	} else {
		const subdirs = ['templates', 'workflows', 'core-skills', 'bmm-skills'];
		for (const sd of subdirs) {
			const abs = path.join(toolkitRoot, 'ru', 'source', sd);
			if (fs.existsSync(abs)) {
				scanRoots.push({
					root: abs,
					relBase: `ru/source/${sd}`,
				});
			}
		}
		if (scanRoots.length === 0) {
			infos.push(
				'INFO: режим контента — подкаталоги templates/workflows/core-skills/bmm-skills отсутствуют; сканирование пропущено.',
			);
		}
	}

	const filesToScan = [];
	for (const { root: scanRoot, relBase } of scanRoots) {
		if (!fs.existsSync(scanRoot)) {
			if (scanMode === 'default') {
				infos.push(`WARNING: каталог отсутствует: ${relBase} — смысловое сканирование пропущено.`);
			}
			continue;
		}
		for (const rel of listTextFilesSorted(scanRoot)) {
			const full = path.join(scanRoot, rel);
			const relFull = `${relBase}/${rel}`.replaceAll('\\', '/');
			filesToScan.push({ full, relFull });
		}
	}

	for (const { full, relFull } of filesToScan) {
		const ext = path.extname(full).toLowerCase();
		if (!DEFAULT_TEXT_EXTS.has(ext)) continue;
		const body = fs.readFileSync(full, 'utf8');
		const scanBody = ext === '.md' ? stripMdFencedCode(body) : body;
		for (const term of terms) {
			const alts = term.forbiddenAlternatives || [];
			for (const phrase of alts) {
				if (!phrase) continue;
				const idx = indexOfInsensitivePhraseBounded(scanBody, phrase);
				if (idx >= 0) {
					const line = lineNumberAt(scanBody, idx);
					violations.push({
						type: 'FORBIDDEN',
						relativePath: relFull,
						line,
						message: `Запретная формулировка относительно термина «${term.id}» (${term.russianLabel}): найдено «${phrase}»`,
					});
				}
			}
		}
	}

	return { violations, infos };
}

/**
 * Стабильный отчёт (UX-DR16): одинаковая структура секций между прогонами.
 */
export function formatGlossaryReport(violations, infos, opts = {}) {
	const lines = [];
	lines.push('BMADRUS_GLOSSARY_REPORT: версия блока 1');
	lines.push('');
	lines.push('## Статус проверки глоссария');
	const treatAsWarn = opts.treatViolationsAsWarnings === true;
	if (violations.length === 0) {
		lines.push('STATUS: OK');
	} else if (treatAsWarn) {
		lines.push('STATUS: WARNING');
	} else {
		lines.push('STATUS: ERROR');
	}
	lines.push('');
	lines.push('## Справочные сообщения');
	if (infos.length === 0) lines.push('- (нет)');
	else for (const i of infos) lines.push(`- ${i}`);
	lines.push('');
	lines.push('## Нарушения и ошибки структуры');
	if (violations.length === 0) lines.push('- (нет)');
	else {
		for (const v of violations) {
			const loc = v.line !== undefined ? `${v.relativePath}:${v.line}` : v.relativePath;
			lines.push(`- Path: ${loc}`);
			lines.push(`  BMADRUS_GLOSSARY_${v.type}: ${v.message}`);
		}
	}
	lines.push('');
	lines.push('BMADRUS_GLOSSARY_REPORT: конец');
	return lines.join('\n');
}

/**
 * @param {string} dir
 * @returns {string[]} относительные пути с `/`
 */
function listTextFilesSorted(dir) {
	/** @type {string[]} */
	const out = [];
	function walk(rel) {
		const abs = path.join(dir, rel);
		let ents;
		try {
			ents = fs.readdirSync(abs, { withFileTypes: true });
		} catch {
			return;
		}
		const names = ents.map((e) => e.name).sort((a, b) => a.localeCompare(b, 'ru'));
		for (const name of names) {
			const e = ents.find((x) => x.name === name);
			if (!e) continue;
			const nextRel = rel ? `${rel}/${name}` : name;
			if (e.isDirectory()) {
				if (
					name === 'node_modules' ||
					name === 'generated' ||
					name === 'dist' ||
					name === '.git'
				)
					continue;
				walk(nextRel);
			} else if (e.isFile()) {
				out.push(nextRel.replaceAll('\\', '/'));
			}
		}
	}
	walk('');
	return out;
}

/**
 * Удаляет fenced code blocks из Markdown чтобы не считать примеры кода нарушениями.
 */
function stripMdFencedCode(md) {
	const lines = md.split(/\r?\n/);
	let inFence = false;
	const kept = [];
	for (const line of lines) {
		const t = line.trimStart();
		if (t.startsWith('```')) {
			inFence = !inFence;
			continue;
		}
		if (!inFence) kept.push(line);
	}
	return kept.join('\n');
}

/**
 * Fallback при ошибке Unicode-RegExp: грубые границы слова по буквам/цифрам латиницы и кириллицы.
 * @param {string} haystack
 * @param {string} phrase
 */
function indexBoundedAsciiFallback(haystack, phrase) {
	const h = haystack.toLowerCase();
	const n = phrase.toLowerCase();
	if (!n.length) return -1;
	const isWordChar = (c) => c !== undefined && /[a-zа-яё0-9_]/i.test(c);
	let pos = 0;
	while (pos <= h.length - n.length) {
		const i = h.indexOf(n, pos);
		if (i < 0) return -1;
		const before = i === 0 ? '\u0000' : h[i - 1];
		const after = i + n.length >= h.length ? '\u0000' : h[i + n.length];
		if (!isWordChar(before) && !isWordChar(after)) return i;
		pos = i + 1;
	}
	return -1;
}

/**
 * Первое вхождение фразы без совпадения «внутри слова» (буквы/цифры Unicode и `_` по краям).
 * Снижает ложные срабатывания подстрочного поиска в русском тексте.
 */
function indexOfInsensitivePhraseBounded(haystack, phrase) {
	if (!phrase) return -1;
	const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	try {
		const re = new RegExp(`(?:^|(?<![\\p{L}\\p{N}_]))${escaped}(?![\\p{L}\\p{N}_])`, 'giu');
		const match = re.exec(haystack);
		return match ? match.index : -1;
	} catch {
		return indexBoundedAsciiFallback(haystack, phrase);
	}
}

function lineNumberAt(text, idx) {
	if (idx < 0) return 1;
	const head = text.slice(0, idx);
	return head.split(/\r?\n/).length;
}
