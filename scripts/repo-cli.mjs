#!/usr/bin/env node
/**
 * Репозиторный CLI BMADRUS: валидация mapping, отчёты drift и смежные задачи эпика 2.
 * Установочный контур целевого проекта остаётся в install-cli.mjs.
 */

import path from 'node:path';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Command, Help } from 'commander';
import { formatActionableErrorBlock } from './lib/actionable-error.mjs';
import {
	formatMappingValidationReport,
	parseMappingYamlText,
	validateMappingRows,
} from './lib/mapping-validate.mjs';
import { parseLockYamlText } from './lib/upstream-lock.mjs';
import { buildDriftReportFromYaml, formatDriftReportMarkdown } from './lib/drift-report.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(path.join(toolkitRoot, 'package.json'), 'utf8'));

const program = new Command();

program
	.name('bmadrus-repo')
	.description(
		'Инструменты сопровождения редакции BMADRUS в этом репозитории (не путать с установкой в целевой проект).',
	)
	.version(pkg.version || '0.0.0', '-V, --version', 'Версия пакета из package.json')
	.configureHelp({
		sortSubcommands: true,
		formatHelp(cmd, helper) {
			let text = Help.prototype.formatHelp.call(helper, cmd, helper);
			return text
				.replace(/^Options:/gm, 'Опции:')
				.replace(/^Commands:/gm, 'Команды:')
				.replace(/^Global Options:/gm, 'Глобальные опции:')
				.replaceAll('(default:', '(по умолчанию:');
		},
	})
	.helpOption('-h, --help', 'Показать справку для команды')
	.helpCommand('help [command]', 'Справка по подкоманде')
	.addHelpText(
		'after',
		'\nДокументация по командам: docs/cli-commands-inventory.md. Карта агентов: docs/agents-overview.md.\n',
	);

const validateCmd = program.command('validate').description('Проверки структуры артефактов редакции (эпик 2).');

validateCmd
	.command('mapping')
	.description('Валидация канонического mapping.yaml (обязательные поля и статусы).')
	.option('-f, --file <path>', 'Путь к mapping.yaml (по умолчанию ru/mapping/mapping.yaml)')
	.action(async (opts) => {
		const mappingPath = path.resolve(opts.file || path.join(toolkitRoot, 'ru', 'mapping', 'mapping.yaml'));
		let text;
		try {
			text = await readFile(mappingPath, 'utf8');
		} catch (err) {
			console.error(
				formatActionableErrorBlock({
					code: 'MAPPING_READ',
					path: mappingPath,
					cause: err instanceof Error ? err.message : String(err),
					action: 'Проверьте путь и кодировку UTF-8',
					retryable: true,
					severity: 'blocker',
				}),
			);
			process.exitCode = 1;
			return;
		}
		let doc;
		try {
			doc = parseMappingYamlText(text);
		} catch (err) {
			console.error(
				formatActionableErrorBlock({
					code: 'MAPPING_PARSE',
					path: mappingPath,
					cause: err instanceof Error ? err.message : String(err),
					action: 'Исправьте YAML: корень — объект с массивом rows',
					retryable: true,
					severity: 'blocker',
				}),
			);
			process.exitCode = 1;
			return;
		}
		const result = validateMappingRows(doc);
		console.log(
			formatMappingValidationReport({
				ok: result.ok,
				errors: result.errors,
				rowCount: result.rowCount,
				fileLabel: mappingPath,
			}),
		);
		if (!result.ok) {
			console.error(
				formatActionableErrorBlock({
					code: 'MAPPING_INVALID',
					path: mappingPath,
					cause: 'Строки mapping не прошли проверку',
					action: 'Исправьте поля по отчёту и повторите команду',
					retryable: true,
					severity: 'blocker',
				}),
			);
			process.exitCode = 1;
		}
	});

const reportCmd = program.command('report').description('Отчёты для сопровождения редакции (эпик 2).');

reportCmd
	.command('drift')
	.description('Отчёт рассинхронизации lock upstream и mapping (FR20).')
	.option('-m, --mapping <path>', 'Путь к mapping.yaml', path.join(toolkitRoot, 'ru', 'mapping', 'mapping.yaml'))
	.option('-l, --lock <path>', 'Путь к lock.yaml', path.join(toolkitRoot, 'upstream', 'lock.yaml'))
	.option('-f, --format <fmt>', 'markdown | json', 'markdown')
	.action(async (opts) => {
		const mappingPath = path.resolve(opts.mapping);
		const lockPath = path.resolve(opts.lock);
		const fmt = String(opts.format).toLowerCase();
		let mappingText;
		try {
			mappingText = await readFile(mappingPath, 'utf8');
		} catch (err) {
			console.error(
				formatActionableErrorBlock({
					code: 'DRIFT_READ',
					path: mappingPath,
					cause: err instanceof Error ? err.message : String(err),
					action: 'Проверьте путь --mapping',
					retryable: true,
					severity: 'blocker',
				}),
			);
			process.exitCode = 1;
			return;
		}
		let lockText;
		try {
			lockText = await readFile(lockPath, 'utf8');
		} catch (err) {
			console.error(
				formatActionableErrorBlock({
					code: 'DRIFT_READ',
					path: lockPath,
					cause: err instanceof Error ? err.message : String(err),
					action: 'Проверьте путь --lock',
					retryable: true,
					severity: 'blocker',
				}),
			);
			process.exitCode = 1;
			return;
		}
		let lockDoc;
		try {
			lockDoc = parseLockYamlText(lockText);
		} catch (err) {
			console.error(
				formatActionableErrorBlock({
					code: 'LOCK_PARSE',
					path: lockPath,
					cause: err instanceof Error ? err.message : String(err),
					action: 'Исправьте upstream/lock.yaml',
					retryable: true,
					severity: 'blocker',
				}),
			);
			process.exitCode = 1;
			return;
		}
		let report;
		try {
			report = buildDriftReportFromYaml(mappingText, lockDoc);
		} catch (err) {
			console.error(
				formatActionableErrorBlock({
					code: 'MAPPING_PARSE',
					path: mappingPath,
					cause: err instanceof Error ? err.message : String(err),
					action: 'Исправьте mapping.yaml: корень — объект с массивом rows',
					retryable: true,
					severity: 'blocker',
				}),
			);
			process.exitCode = 1;
			return;
		}
		if (fmt === 'json') {
			console.log(JSON.stringify({ lock: { upstream_ref: lockDoc.upstream_ref }, ...report }, null, 2));
		} else {
			console.log(formatDriftReportMarkdown(report, lockDoc));
		}
		if (report.readiness === 'BLOCKED') {
			process.exitCode = 2;
		} else if (report.readiness === 'NEEDS WORK') {
			process.exitCode = 1;
		}
	});

program.parse(process.argv);
