import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;
const validateScript = path.join(root, 'scripts', 'validate-managed-paths.mjs');

function runValidate(file) {
	return spawnSync(node, [validateScript, file], { encoding: 'utf8' });
}

test('валидный managed-paths проходит валидацию', () => {
	const r = runValidate(path.join(root, 'config', 'managed-paths.example.yaml'));
	assert.equal(r.status, 0);
});

test('невалидный fixture отклоняется (exit != 0)', () => {
	const r = runValidate(path.join(root, 'fixtures', 'invalid-managed-paths.yaml'));
	assert.notEqual(r.status, 0);
});
