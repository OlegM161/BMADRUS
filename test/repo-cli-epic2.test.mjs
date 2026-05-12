import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;
const repoCli = path.join(root, 'scripts', 'repo-cli.mjs');

function runCli(args) {
	const r = spawnSync(node, [repoCli, ...args], { encoding: 'utf8' });
	if (r.error) throw r.error;
	return r;
}

test('validate mapping — код 0', () => {
	const r = runCli(['validate', 'mapping']);
	assert.equal(r.status, 0);
	assert.ok((r.stdout || '').includes('Статус: OK'));
});

test('report drift markdown — код 0 на пустых артефактах', () => {
	const r = runCli(['report', 'drift']);
	assert.equal(r.status, 0);
	assert.ok((r.stdout || '').includes('READY'));
});

test('report drift json — код 0', () => {
	const r = runCli(['report', 'drift', '--format', 'json']);
	assert.equal(r.status, 0);
	const j = JSON.parse(r.stdout);
	assert.equal(j.readiness, 'READY');
});

test('validate-mapping.mjs как npm-скрипт (интеграция)', () => {
	const script = path.join(root, 'scripts', 'validate-mapping.mjs');
	const r = spawnSync(node, [script], { encoding: 'utf8', cwd: root });
	if (r.error) throw r.error;
	assert.equal(r.status, 0);
});

test('report drift: невалидный YAML mapping — код 1 без падения процесса', async (t) => {
	const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bmadrus-bad-map-'));
	t.after(async () => {
		await fs.rm(dir, { recursive: true, force: true });
	});
	const bad = path.join(dir, 'bad.yaml');
	await fs.writeFile(bad, 'rows: [broken', 'utf8');
	const r = runCli(['report', 'drift', '-m', bad]);
	assert.equal(r.status, 1);
	assert.ok(((r.stderr || '') + (r.stdout || '')).includes('MAPPING_PARSE') || (r.stderr || '').includes('BMADRUS'));
});
