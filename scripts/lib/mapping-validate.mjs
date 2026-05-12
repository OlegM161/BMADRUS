/**
 * Парсинг и валидация канонического mapping.yaml (эпик 2).
 */

import yaml from 'js-yaml';

const STATUSES = new Set(['mapped', 'skipped', 'deferred']);
const DIGEST_RE = /^[a-f0-9]{64}$/i;

/**
 * @param {string} text
 * @returns {object}
 */
export function parseMappingYamlText(text) {
	const doc = yaml.load(text);
	if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
		throw new Error('Корень YAML должен быть объектом с ключом rows');
	}
	if (!Array.isArray(doc.rows)) {
		throw new Error('Ожидается массив rows');
	}
	return doc;
}

/**
 * @param {object} doc
 * @returns {{ ok: boolean, errors: string[], rowCount: number }}
 */
export function validateMappingRows(doc) {
	const errors = [];
	const rows = doc.rows;
	/** @type {Set<string>} */
	const upstreamSeen = new Set();
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i];
		const prefix = `Строка ${i + 1}`;
		if (!row || typeof row !== 'object' || Array.isArray(row)) {
			errors.push(`${prefix}: ожидается объект строки таблицы mapping`);
			continue;
		}
		const required = ['upstream_path', 'upstream_digest', 'ru_path', 'status'];
		for (const k of required) {
			if (row[k] === undefined || row[k] === null || String(row[k]).trim() === '') {
				errors.push(`${prefix}: отсутствует или пусто обязательное поле «${k}»`);
			}
		}
		const upKey =
			row.upstream_path !== undefined && row.upstream_path !== null
				? String(row.upstream_path).replaceAll('\\', '/').trim()
				: '';
		if (upKey !== '') {
			if (upstreamSeen.has(upKey)) {
				errors.push(`${prefix}: повторяется upstream_path «${upKey}» (дубликат строки)`);
			}
			upstreamSeen.add(upKey);
		}
		const st =
			row.status !== undefined && row.status !== null ? String(row.status).trim() : '';
		if (st !== '') {
			if (!STATUSES.has(st)) {
				errors.push(
					`${prefix}: недопустимый status «${row.status}» (ожидается mapped, skipped или deferred)`,
				);
			}
		}
		if (row.upstream_digest !== undefined && row.upstream_digest !== null && String(row.upstream_digest).trim() !== '') {
			if (!DIGEST_RE.test(String(row.upstream_digest).trim())) {
				errors.push(`${prefix}: upstream_digest должен быть SHA-256 (ровно 64 hex-символа)`);
			}
		}
		if (st === 'skipped') {
			if (!row.skip_reason || String(row.skip_reason).trim() === '') {
				errors.push(`${prefix}: для status=skipped обязателен непустой skip_reason`);
			}
		}
		if (st === 'deferred') {
			if (!row.locale_note || String(row.locale_note).trim() === '') {
				errors.push(
					`${prefix}: для status=deferred обязателен непустой locale_note (см. политику в ru/mapping/README.md)`,
				);
			}
		}
		if (row.glossary_term_ids !== undefined && row.glossary_term_ids !== null) {
			if (!Array.isArray(row.glossary_term_ids)) {
				errors.push(`${prefix}: glossary_term_ids должен быть массивом строк`);
			} else {
				for (let j = 0; j < row.glossary_term_ids.length; j++) {
					const tid = row.glossary_term_ids[j];
					if (tid === undefined || tid === null || String(tid).trim() === '') {
						errors.push(`${prefix}: glossary_term_ids[${j}] — пустой идентификатор`);
					} else if (typeof tid !== 'string') {
						errors.push(`${prefix}: glossary_term_ids[${j}] должен быть строкой`);
					}
				}
			}
		}
	}
	return { ok: errors.length === 0, errors, rowCount: rows.length };
}

/**
 * @param {{ ok: boolean, errors: string[], rowCount: number, fileLabel: string }} p
 * @returns {string}
 */
export function formatMappingValidationReport(p) {
	const lines = [
		'BMADRUS Validation Report — mapping.yaml',
		'Формат отчёта: 1.0 (UX-DR16)',
		`Статус: ${p.ok ? 'OK' : 'ERROR'}`,
		`Объект: ${p.fileLabel}`,
		`Строк проверено: ${p.rowCount}`,
	];
	if (p.errors.length > 0) {
		lines.push('Ошибки:');
		for (const e of p.errors) lines.push(`  - ${e}`);
	}
	return lines.join('\n');
}
