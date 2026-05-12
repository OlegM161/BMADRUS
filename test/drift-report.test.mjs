import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDriftReport, formatDriftReportMarkdown } from '../scripts/lib/drift-report.mjs';
import { parseLockYamlText } from '../scripts/lib/upstream-lock.mjs';

const EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

test('drift: пустой mapping и пустой lock — READY', () => {
	const lockDoc = parseLockYamlText('upstream_ref: x\nfiles: {}');
	const mappingDoc = { rows: [] };
	const r = buildDriftReport({ lockDoc, mappingDoc });
	assert.equal(r.readiness, 'READY');
	assert.equal(r.issues.length, 0);
});

test('drift: digest_mismatch — BLOCKED', () => {
	const lockDoc = parseLockYamlText(`upstream_ref: x\nfiles:\n  _bmad/a.md: "${EMPTY}"`);
	const mappingDoc = {
		rows: [
			{
				upstream_path: '_bmad/a.md',
				upstream_digest: 'f' + EMPTY.slice(1),
				ru_path: 'r',
				status: 'mapped',
			},
		],
	};
	const r = buildDriftReport({ lockDoc, mappingDoc });
	assert.equal(r.readiness, 'BLOCKED');
	assert.ok(r.issues.some((i) => i.type === 'digest_mismatch'));
});

test('drift: missing_in_lock — NEEDS WORK', () => {
	const lockDoc = parseLockYamlText('upstream_ref: x\nfiles: {}');
	const mappingDoc = {
		rows: [
			{
				upstream_path: '_bmad/a.md',
				upstream_digest: EMPTY,
				ru_path: 'r',
				status: 'mapped',
			},
		],
	};
	const r = buildDriftReport({ lockDoc, mappingDoc });
	assert.equal(r.readiness, 'NEEDS WORK');
});

test('drift: unmapped_lock_path — NEEDS WORK', () => {
	const lockDoc = parseLockYamlText(`upstream_ref: x\nfiles:\n  orphan.md: "${EMPTY}"`);
	const mappingDoc = { rows: [] };
	const r = buildDriftReport({ lockDoc, mappingDoc });
	assert.equal(r.readiness, 'NEEDS WORK');
	assert.ok(r.issues.some((i) => i.type === 'unmapped_lock_path'));
});

test('formatDriftReportMarkdown содержит блок готовности UX-DR1', () => {
	const lockDoc = parseLockYamlText('upstream_ref: r\nfiles: {}');
	const r = buildDriftReport({ lockDoc, mappingDoc: { rows: [] } });
	const md = formatDriftReportMarkdown(r, lockDoc);
	assert.ok(md.includes('Блок готовности'));
	assert.ok(md.includes('READY'));
});
