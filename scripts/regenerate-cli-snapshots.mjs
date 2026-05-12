#!/usr/bin/env node
/**
 * Перезапись эталонов help в test/fixtures/cli-snapshots/ (история 3.4).
 * Запуск из корня BMADRUS.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;

function cap(script, args) {
	const r = spawnSync(node, [path.join(root, 'scripts', script), ...args], {
		encoding: 'utf8',
		env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
	});
	return (r.stdout || '') + (r.stderr || '');
}

const rows = [
	['repo-help.txt', 'repo-cli.mjs', ['--help']],
	['repo-h.txt', 'repo-cli.mjs', ['-h']],
	['install-help.txt', 'install-cli.mjs', ['--help']],
	['install-preflight-help.txt', 'install-cli.mjs', ['preflight', '--help']],
	['install-plan-help.txt', 'install-cli.mjs', ['plan', '--help']],
	['install-apply-help.txt', 'install-cli.mjs', ['apply', '--help']],
	['install-verify-help.txt', 'install-cli.mjs', ['verify', '--help']],
	['install-rollback-help.txt', 'install-cli.mjs', ['rollback', '--help']],
];
const dir = path.join(root, 'test/fixtures/cli-snapshots');
fs.mkdirSync(dir, { recursive: true });
for (const [fn, scr, args] of rows) {
	const t = `${cap(scr, args).replace(/\r\n/g, '\n').trimEnd()}\n`;
	fs.writeFileSync(path.join(dir, fn), t, 'utf8');
}
console.log('BMADRUS: CLI snapshots записаны в test/fixtures/cli-snapshots/');
