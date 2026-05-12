/**
 * Отчёт рассинхронизации lock upstream и mapping (FR20).
 */

import { parseMappingYamlText, validateMappingRows } from './mapping-validate.mjs';

/**
 * @param {object} p
 * @param {{ upstream_ref: string, files: Record<string, string> }} p.lockDoc
 * @param {object} p.mappingDoc — распарсенный mapping (с rows)
 * @returns {{
 *   readiness: 'READY' | 'NEEDS WORK' | 'BLOCKED',
 *   issues: { type: string, path: string, row?: number, detail?: string }[],
 *   rows: { upstream_path: string, mapping_status: string, drift: string }[],
 * }}
 */
export function buildDriftReport({ lockDoc, mappingDoc }) {
	const structure = validateMappingRows(mappingDoc);
	if (!structure.ok) {
		return {
			readiness: 'BLOCKED',
			issues: structure.errors.map((msg) => ({
				type: 'mapping_invalid',
				path: 'mapping.yaml',
				row: undefined,
				detail: msg,
			})),
			rows: [],
		};
	}

	const lockFiles = lockDoc.files;
	const rows = mappingDoc.rows;
	/** @type { { type: string, path: string, row?: number }[] } */
	const issues = [];
	/** @type { { upstream_path: string, mapping_status: string, drift: string }[] } */
	const rowOut = [];

	for (let i = 0; i < rows.length; i++) {
		const r = rows[i];
		const up = String(r.upstream_path).replaceAll('\\', '/').trim();
		const dig = String(r.upstream_digest).trim().toLowerCase();
		const st = String(r.status).trim();
		const locked = lockFiles[up];
		let drift = 'in_sync';
		if (locked === undefined) {
			drift = 'missing_in_lock';
			issues.push({ type: 'missing_in_lock', path: up, row: i + 1 });
		} else if (locked !== dig) {
			drift = 'digest_mismatch';
			issues.push({ type: 'digest_mismatch', path: up, row: i + 1 });
		}
		rowOut.push({ upstream_path: up, mapping_status: st, drift });
	}

	const mappedPaths = new Set(rows.map((r) => String(r.upstream_path).replaceAll('\\', '/').trim()));
	for (const p of Object.keys(lockFiles)) {
		if (!mappedPaths.has(p)) {
			issues.push({ type: 'unmapped_lock_path', path: p });
		}
	}

	const digestMismatch = issues.some((x) => x.type === 'digest_mismatch');
	const other = issues.some((x) => x.type !== 'digest_mismatch');
	let readiness = 'READY';
	if (digestMismatch) readiness = 'BLOCKED';
	else if (other) readiness = 'NEEDS WORK';

	return { readiness, issues, rows: rowOut };
}

/**
 * @param {string} mappingText
 * @param {{ upstream_ref: string, files: Record<string, string> }} lockDoc
 */
export function buildDriftReportFromYaml(mappingText, lockDoc) {
	const mappingDoc = parseMappingYamlText(mappingText);
	return buildDriftReport({ lockDoc, mappingDoc });
}

/**
 * @param {ReturnType<typeof buildDriftReport>} report
 * @param {{ upstream_ref: string }} lockDoc
 */
export function formatDriftReportMarkdown(report, lockDoc) {
	const lines = [
		'# Отчёт рассинхронизации upstream ↔ локализация',
		'',
		'## Блок готовности (UX-DR1)',
		'',
		`| Статус | ${report.readiness} |`,
		'|--------|---------------------|',
		`| upstream_ref (lock) | ${lockDoc.upstream_ref} |`,
		'',
		'## Сводка',
		'',
		`- Строк mapping: ${report.rows.length}`,
		`- Замечаний: ${report.issues.length}`,
		'',
	];

	if (report.issues.length > 0) {
		lines.push('## Замечания (blocker / warning)', '');
		for (const is of report.issues) {
			const rowHint = is.row !== undefined ? `, строка mapping ${is.row}` : '';
			const detail = is.detail ? ` — ${is.detail}` : '';
			lines.push(`- **${is.type}** — \`${is.path}\`${rowHint}${detail}`);
		}
		lines.push('');
	}

	lines.push('## Покрытие по строкам mapping', '', '| upstream_path | status (mapping) | drift |', '|---------------|------------------|-------|');
	for (const r of report.rows) {
		lines.push(`| \`${r.upstream_path}\` | ${r.mapping_status} | ${r.drift} |`);
	}
	lines.push('');

	return lines.join('\n');
}
