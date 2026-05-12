import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');

test('baseline lifecycle: эталоны совпадают с manifest', () => {
	const r = spawnSync(
		process.execPath,
		['scripts/compare-baseline-lifecycle.mjs', '--check'],
		{
			cwd: root,
			encoding: 'utf8',
		},
	);
	if (r.status !== 0) {
		throw new Error(
			`compare-baseline-lifecycle failed: ${r.stderr || r.stdout || r.status}`,
		);
	}
});
