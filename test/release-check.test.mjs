import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
const node = process.execPath;

test('release-check: код ≠ 0 при нарушении глоссария в строгом режиме (интеграция ворот)', () => {
	const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
	const badRel = ['ru', 'source', `__release_check_glossary_fail__-${suffix}.md`];
	const badAbs = path.join(root, ...badRel);
	fs.writeFileSync(badAbs, 'Недопустимо: BMAD agent\n', 'utf8');
	try {
		const r = spawnSync(node, ['scripts/release-check.mjs'], {
			cwd: root,
			encoding: 'utf8',
			env: { ...process.env, NO_COLOR: '1', BMADRUS_RELEASE_CHECK_BUDGET_SEC: '600' },
		});
		assert.notEqual(r.status, 0, `${r.stdout || ''}\n${r.stderr || ''}`);
		const out = `${r.stdout || ''}`;
		assert.match(out, /Readiness Report/i);
		assert.match(out, /BLOCKED|ERROR/i);
	} finally {
		try {
			fs.unlinkSync(badAbs);
		} catch {
			// игнорируем отсутствие файла / гонки тестов
		}
	}
});

test('release-check: успешный прогон на чистом дереве', () => {
	const r = spawnSync(node, ['scripts/release-check.mjs'], {
		cwd: root,
		encoding: 'utf8',
		env: { ...process.env, NO_COLOR: '1', BMADRUS_RELEASE_CHECK_BUDGET_SEC: '600' },
	});
	assert.equal(r.status, 0, `${r.stdout || ''}\n${r.stderr || ''}`);
	assert.match(`${r.stdout || ''}`, /READY/);
});
