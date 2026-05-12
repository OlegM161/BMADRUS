import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;

function run(args) {
	return spawnSync(node, args, {
		cwd: root,
		encoding: 'utf8',
		env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', LC_ALL: 'C.UTF-8' },
	});
}

function normalizeOut(s) {
	return (s || '').replace(/\r\n/g, '\n');
}

/** @param {string} relFromTest */
function snapshotPath(relFromTest) {
	return path.join(root, 'test', 'fixtures', 'cli-snapshots', relFromTest);
}

/** @param {string} scriptRel @param {string[]} args */
function runScript(scriptRel, args) {
	const r = run([path.join(root, scriptRel), ...args]);
	const out = normalizeOut(`${r.stdout || ''}${r.stderr || ''}`);
	return { status: r.status, out };
}

const cases = [
	{ script: 'scripts/repo-cli.mjs', args: ['--help'], snap: 'repo-help.txt' },
	{ script: 'scripts/repo-cli.mjs', args: ['-h'], snap: 'repo-h.txt' },
	{ script: 'scripts/install-cli.mjs', args: ['--help'], snap: 'install-help.txt' },
	{ script: 'scripts/install-cli.mjs', args: ['preflight', '--help'], snap: 'install-preflight-help.txt' },
	{ script: 'scripts/install-cli.mjs', args: ['plan', '--help'], snap: 'install-plan-help.txt' },
	{ script: 'scripts/install-cli.mjs', args: ['apply', '--help'], snap: 'install-apply-help.txt' },
	{ script: 'scripts/install-cli.mjs', args: ['verify', '--help'], snap: 'install-verify-help.txt' },
	{ script: 'scripts/install-cli.mjs', args: ['rollback', '--help'], snap: 'install-rollback-help.txt' },
];

for (const c of cases) {
	test(`CLI snapshot: ${c.script} ${c.args.join(' ')}`, () => {
		const { status, out } = runScript(c.script, c.args);
		assert.equal(status, 0, out);
		const expected = normalizeOut(fs.readFileSync(snapshotPath(c.snap), 'utf8'));
		assert.equal(out.trimEnd() + '\n', expected, `обновите эталон (${c.snap})`);
	});
}

test('apply без --yes: actionable блок и код ≠ 0', async () => {
	const tmp = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'bmadrus-noyes-'));
	await fsPromises.mkdir(path.join(tmp, '_bmad', 'custom'), { recursive: true });
	const r = spawnSync(node, ['scripts/install-cli.mjs', 'apply', '-t', tmp], {
		cwd: root,
		encoding: 'utf8',
		env: { ...process.env, NO_COLOR: '1' },
	});
	const out = normalizeOut(`${r.stdout || ''}${r.stderr || ''}`);
	assert.notEqual(r.status, 0);
	assert.match(out, /Безопасное действие:/);
	assert.match(out, /Сначала выполните `plan`/);
});
