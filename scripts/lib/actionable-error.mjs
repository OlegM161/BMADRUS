/**
 * Форматирование UX-DR4 Actionable Error Block (текст для stderr/лога).
 * @param {object} p
 * @param {string} p.code
 * @param {string} [p.path]
 * @param {string} p.cause
 * @param {string} p.action
 * @param {boolean} p.retryable
 * @param {'warning'|'blocker'|'recoverable'|'requires_manual_action'} p.severity
 */
export function formatActionableErrorBlock(p) {
	const lines = [
		'--- BMADRUS Actionable Error (UX-DR4) ---',
		`Код: ${p.code}`,
		`Серьёзность: ${p.severity}`,
		p.path ? `Путь/объект: ${p.path}` : '',
		`Причина: ${p.cause}`,
		`Безопасное действие: ${p.action}`,
		`Можно повторить команду: ${p.retryable ? 'да' : 'нет'}`,
		'----------------------------------------'
	];
	return lines.filter(Boolean).join('\n');
}
