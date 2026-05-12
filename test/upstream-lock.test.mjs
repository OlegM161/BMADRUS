import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256Buffer } from '../scripts/lib/hash.mjs';
import {
	buildLockFromSnapshot,
	parseLockYamlText,
	resolveSnapshotFile,
	verifyLockMatchesSnapshot,
} from '../scripts/lib/upstream-lock.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('buildLockFromSnapshot — отсутствующий каталог snapshot', async () => {
	const missing = path.join(os.tmpdir(), 'bmadrus-no-snapshot-dir-' + Date.now());
	await assert.rejects(
		() => buildLockFromSnapshot(missing, 'ref'),
		/не найден или недоступен/,
	);
});

test('parseLockYamlText минимальный lock', () => {
	const doc = parseLockYamlText(`upstream_ref: v1\nfiles: {}`);
	assert.equal(doc.upstream_ref, 'v1');
	assert.deepEqual(doc.files, {});
});

test('parseLockYamlText отклоняет путь с ..', () => {
	assert.throws(
		() =>
			parseLockYamlText(
				`upstream_ref: x\nfiles:\n  "../evil.txt": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"`,
			),
		/\.\./,
	);
});

test('parseLockYamlText отклоняет неверный хеш', () => {
	assert.throws(
		() => parseLockYamlText(`upstream_ref: x\nfiles:\n  a.txt: "deadbeef"`),
		/64 hex/,
	);
});

test('resolveSnapshotFile отклоняет ..', () => {
	const e = path.join(root, 'upstream', 'snapshot');
	assert.throws(() => resolveSnapshotFile(e, '../x'), /\.\./);
});

test('verifyLockMatchesSnapshot — совпадение и несовпадение хеша', async (t) => {
	const snapFix = await fs.mkdtemp(path.join(os.tmpdir(), 'bmadrus-snap-'));
	t.after(async () => {
		await fs.rm(snapFix, { recursive: true, force: true });
	});
	const f = path.join(snapFix, 'sample.txt');
	await fs.writeFile(f, 'bmadrus-fixture\n', 'utf8');
	const h = sha256Buffer(Buffer.from('bmadrus-fixture\n', 'utf8')).toLowerCase();
	const lockOk = parseLockYamlText(`upstream_ref: test\nfiles:\n  sample.txt: "${h}"`);
	const vOk = await verifyLockMatchesSnapshot(lockOk, snapFix);
	assert.equal(vOk.ok, true, vOk.errors.join('; '));

	const lockBad = parseLockYamlText(
		`upstream_ref: test\nfiles:\n  sample.txt: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"`,
	);
	const vBad = await verifyLockMatchesSnapshot(lockBad, snapFix);
	assert.equal(vBad.ok, false);
	assert.ok(vBad.errors.length > 0);
});

test('buildLockFromSnapshot собирает files', async (t) => {
	const snapFix = await fs.mkdtemp(path.join(os.tmpdir(), 'bmadrus-snap-'));
	t.after(async () => {
		await fs.rm(snapFix, { recursive: true, force: true });
	});
	await fs.writeFile(path.join(snapFix, 'sample.txt'), 'bmadrus-fixture\n', 'utf8');
	const built = await buildLockFromSnapshot(snapFix, 'ref@x');
	assert.equal(built.upstream_ref, 'ref@x');
	const h = sha256Buffer(Buffer.from('bmadrus-fixture\n', 'utf8')).toLowerCase();
	assert.equal(built.files['sample.txt'], h);
});
