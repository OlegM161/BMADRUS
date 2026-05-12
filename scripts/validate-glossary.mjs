#!/usr/bin/env node
/**
 * Локальная проверка глоссария и связки mapping (история 3.1, расширение 3.5).
 * Запуск из корня BMADRUS: npm run validate:glossary
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	formatGlossaryReport,
	runGlossaryValidation,
} from './lib/glossary-check.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');

const argv = process.argv.slice(2);
const strictFlag = argv.includes('--strict') || process.env.BMADRUS_GLOSSARY_STRICT === '1';
const contentOnly = argv.includes('--content-only');

const { violations, infos } = await runGlossaryValidation(toolkitRoot, {
	scanMode: contentOnly ? 'content' : 'default',
});

const onlyForbidden =
	violations.length > 0 &&
	violations.every((v) => v.type === 'FORBIDDEN');

const treatAsWarn = contentOnly && !strictFlag && onlyForbidden;

const report = formatGlossaryReport(violations, infos, {
	treatViolationsAsWarnings: treatAsWarn,
});
process.stdout.write(`${report}\n`);

if (violations.length === 0) process.exit(0);
if (treatAsWarn) process.exit(0);
process.exit(1);
