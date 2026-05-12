import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import os from 'node:os';
import { randomUUID } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;
const cli = path.join(root, 'scripts', 'install-cli.mjs');

function runCli(args, cwd = root) {
	return spawnSync(node, [cli, ...args], { cwd, encoding: 'utf8' });
}

test('интеграция: preflight/plan/apply/verify на временном каталоге', async () => {
	const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'bmadrus-t-'));
	const customDir = path.join(tmp, '_bmad', 'custom');
	await fs.mkdir(customDir, { recursive: true });
	await fs.writeFile(path.join(customDir, 'x.txt'), 'safe', 'utf8');

	let r = runCli(['preflight', '-t', tmp]);
	assert.equal(r.status, 0, r.stderr);

	r = runCli(['plan', '-t', tmp]);
	assert.equal(r.status, 0, r.stderr);

	r = runCli(['apply', '-t', tmp, '--yes']);
	assert.equal(r.status, 0, r.stderr);

	r = runCli(['verify', '-t', tmp]);
	assert.equal(r.status, 0, r.stderr);

	const hello = path.join(tmp, '_bmad', '.bmadrus-managed', 'hello.txt');
	const content = await fs.readFile(hello, 'utf8');
	assert.match(content, /эпик 1/);
});

test('drift: ручное изменение managed без --force блокируется', async () => {
	const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'bmadrus-drift-'));
	runCli(['apply', '-t', tmp, '--yes']);
	const hello = path.join(tmp, '_bmad', '.bmadrus-managed', 'hello.txt');
	await fs.appendFile(hello, `\n${randomUUID()}`, 'utf8');
	const r = runCli(['apply', '-t', tmp, '--yes']);
	assert.notEqual(r.status, 0);
	assert.match(r.stderr || '', /MANAGED_DRIFT/);
});
