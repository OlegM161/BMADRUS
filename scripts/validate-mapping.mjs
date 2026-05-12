#!/usr/bin/env node
/**
 * Валидация структуры mapping.yaml (история 2.2).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatActionableErrorBlock } from './lib/actionable-error.mjs';
import {
	formatMappingValidationReport,
	parseMappingYamlText,
	validateMappingRows,
} from './lib/mapping-validate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');
const fileArg = process.argv[2] ? path.resolve(process.argv[2]) : path.join(toolkitRoot, 'ru', 'mapping', 'mapping.yaml');

let text;
try {
	text = fs.readFileSync(fileArg, 'utf8');
} catch (err) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'MAPPING_READ',
			path: fileArg,
			cause: err instanceof Error ? err.message : String(err),
			action: 'Проверьте путь к файлу и кодировку UTF-8',
			retryable: true,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

let doc;
try {
	doc = parseMappingYamlText(text);
} catch (err) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'MAPPING_PARSE',
			path: fileArg,
			cause: err instanceof Error ? err.message : String(err),
			action: 'Исправьте синтаксис YAML и убедитесь, что корень — объект с массивом rows',
			retryable: true,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

const result = validateMappingRows(doc);
const report = formatMappingValidationReport({
	ok: result.ok,
	errors: result.errors,
	rowCount: result.rowCount,
	fileLabel: fileArg,
});
console.log(report);
if (!result.ok) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'MAPPING_INVALID',
			path: fileArg,
			cause: 'Строка или строки mapping не соответствуют канону эпика 2',
			action: 'Исправьте поля по отчёту выше и снова запустите validate:mapping',
			retryable: true,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}
process.exit(0);
