#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatActionableErrorBlock } from './lib/actionable-error.mjs';
import {
	formatLockValidationReport,
	parseLockYamlText,
	verifyLockMatchesSnapshot,
} from './lib/upstream-lock.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');
const lockPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(toolkitRoot, 'upstream', 'lock.yaml');
const snapshotRoot = process.argv[3] ? path.resolve(process.argv[3]) : path.join(toolkitRoot, 'upstream', 'snapshot');

let text;
try {
	text = fs.readFileSync(lockPath, 'utf8');
} catch (err) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'LOCK_READ',
			path: lockPath,
			cause: err instanceof Error ? err.message : String(err),
			action: 'Создайте lock.yaml или укажите путь: node scripts/validate-upstream-lock.mjs <lock> <snapshot>',
			retryable: false,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

let lockDoc;
try {
	lockDoc = parseLockYamlText(text);
} catch (err) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'LOCK_PARSE',
			path: lockPath,
			cause: err instanceof Error ? err.message : String(err),
			action: 'Проверьте поля upstream_ref и files в lock.yaml',
			retryable: true,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

const verify = await verifyLockMatchesSnapshot(lockDoc, snapshotRoot);
const report = formatLockValidationReport({
	ok: verify.ok,
	errors: verify.errors,
	snapshotRoot,
	lockLabel: lockPath,
});
console.log(report);
if (!verify.ok) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'LOCK_SNAPSHOT_MISMATCH',
			path: snapshotRoot,
			cause: 'Хеши файлов snapshot не совпадают с lock',
			action: 'Выполните upstream:update-lock после корректного обновления snapshot или откатите правки',
			retryable: true,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}
process.exit(0);
