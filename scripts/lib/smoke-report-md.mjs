/**
 * Публикуемый smoke-report (FR21, UX-DR16) — стабильные заголовки и текстовые статусы.
 */

/**
 * @typedef {{ id: string, titleRu: string, result: 'PASS' | 'FAIL' | 'SKIP', detailRu: string, uxDr4Code?: string }} SmokeScenarioRow
 */

/**
 * @param {object} p
 * @param {string} p.releaseVersion
 * @param {string} [p.gitSha]
 * @param {string} [p.upstreamRef]
 * @param {string} [p.upstreamDigest]
 * @param {string} [p.osInfo]
 * @param {string} p.nodeVersion
 * @param {string} p.runIsoDate
 * @param {SmokeScenarioRow[]} p.scenarios
 * @param {Record<string, unknown>} [p.metrics]
 */
export function formatSmokeReportMarkdown(p) {
	const lines = [];
	lines.push('# BMADRUS — отчёт smoke-установки (релиз)');
	lines.push('');
	lines.push('## Метаданные воспроизводимости');
	lines.push('');
	lines.push(`| Поле | Значение |`);
	lines.push(`|------|-----------|`);
	lines.push(`| releaseVersion / package | ${p.releaseVersion} |`);
	if (p.gitSha) lines.push(`| git SHA | ${p.gitSha} |`);
	if (p.upstreamRef) lines.push(`| upstream_ref (lock) | ${p.upstreamRef} |`);
	if (p.upstreamDigest) lines.push(`| upstreamDigest (lock, sha256) | ${p.upstreamDigest} |`);
	lines.push(`| Node.js | ${p.nodeVersion} |`);
	lines.push(`| ОС / среда | ${p.osInfo || '—'} |`);
	lines.push(`| Дата прогона (UTC) | ${p.runIsoDate} |`);
	lines.push('');
	lines.push('## Сводка готовности (UX-DR1)');
	lines.push('');
	const anyFail = p.scenarios.some((s) => s.result === 'FAIL');
	const anySkip = p.scenarios.some((s) => s.result === 'SKIP');
	let overall = 'OK';
	if (anyFail) overall = 'BLOCKED';
	else if (anySkip) overall = 'NEEDS WORK';
	lines.push(`| Статус | ${overall} |`);
	lines.push(`| Пояснение | ${anyFail ? 'Есть сценарий FAIL — релизный smoke не пройден.' : anySkip ? 'Есть SKIP — проверьте offline/bundle (эпик 5.4).' : 'Все обязательные сценарии PASS.'} |`);
	lines.push('');
	lines.push('## Матрица сценариев FR21');
	lines.push('');
	lines.push('| Сценарий | Результат | Пояснение (RU) |');
	lines.push('|----------|-----------|----------------|');
	for (const s of p.scenarios) {
		const code = s.uxDr4Code ? ` Код UX-DR4: \`${s.uxDr4Code}\`.` : '';
		lines.push(`| ${s.titleRu} | **${s.result}** | ${s.detailRu}${code} |`);
	}
	lines.push('');
	if (p.metrics && Object.keys(p.metrics).length > 0) {
		lines.push('## Метрики');
		lines.push('');
		lines.push('```json');
		lines.push(JSON.stringify(p.metrics, null, 2));
		lines.push('```');
		lines.push('');
	}
	lines.push('## Формат отчёта');
	lines.push('');
	lines.push('- Версия шаблона: **1.0** (UX-DR16).');
	lines.push('- Статусы текстом: PASS / FAIL / SKIP / OK / BLOCKED / NEEDS WORK.');
	lines.push('');
	return lines.join('\n');
}
