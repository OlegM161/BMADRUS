import test from 'node:test';
import assert from 'node:assert/strict';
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

test('repo-cli --help возвращает код 0 и справку', () => {
	const r = runCli(['--help']);
	assert.equal(r.status, 0);
	const out = `${r.stdout || ''}${r.stderr || ''}`;
	assert.ok(out.includes('Инструменты сопровождения'));
	assert.ok(out.includes('validate'), 'в справке должны быть подкоманды validate (AC 2.1)');
	assert.ok(out.includes('report'), 'в справке должны быть подкоманды report (AC 2.1)');
});

test('repo-cli -h алиас работает', () => {
	const r = runCli(['-h']);
	assert.equal(r.status, 0);
	const out = `${r.stdout || ''}${r.stderr || ''}`;
	assert.ok(out.includes('validate'));
	assert.ok(out.includes('report'));
});

test('repo-cli --version код 0 и непустая версия', () => {
	const r = runCli(['--version']);
	assert.equal(r.status, 0);
	const v = `${r.stdout || ''}${r.stderr || ''}`.trim();
	assert.ok(v.length > 0);
});
