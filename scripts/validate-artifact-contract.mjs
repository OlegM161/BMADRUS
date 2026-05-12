#!/usr/bin/env node
/**
 * FR17: инварианты из docs/contracts/artifact-contract.md (структурные пути и канон файлов).
 * Запуск из корня BMADRUS.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { formatActionableErrorBlock } from './lib/actionable-error.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

/** @param {string} rel */
function mustExist(rel, kind) {
	const abs = path.join(root, ...rel.split('/'));
	if (!fs.existsSync(abs)) {
		process.stderr.write(
			`${formatActionableErrorBlock({
				code: 'ARTIFACT_CONTRACT_PATH',
				path: abs,
				cause: `Ожидался ${kind}: отсутствует по контракту артефактов`,
				action: `Создайте или восстановите путь «${rel}» согласно docs/contracts/artifact-contract.md`,
				retryable: false,
				severity: 'blocker',
			})}\n`,
		);
		process.exit(1);
	}
}

mustExist('ru/source', 'каталог русского слоя');
mustExist('glossary/terms.yaml', 'файл глоссария');
mustExist('ru/mapping/mapping.yaml', 'канон mapping');
mustExist('schemas/glossary.schema.json', 'схема глоссария');
mustExist('schemas/release-manifest.schema.json', 'схема release-manifest');
mustExist('docs/contracts/artifact-contract.md', 'контракт артефактов');
mustExist('NOTICE.md', 'юридическая прозрачность зависимостей');

const contractStat = fs.statSync(path.join(root, 'docs', 'contracts', 'artifact-contract.md'));
if (contractStat.size < 50) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'ARTIFACT_CONTRACT_EMPTY',
			path: path.join(root, 'docs', 'contracts', 'artifact-contract.md'),
			cause: 'Файл контракта слишком мал — возможна порча',
			action: 'Восстановите docs/contracts/artifact-contract.md',
			retryable: false,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

let mapDoc;
try {
	const mapRaw = fs.readFileSync(path.join(root, 'ru', 'mapping', 'mapping.yaml'), 'utf8');
	mapDoc = yaml.load(mapRaw);
} catch (err) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'ARTIFACT_CONTRACT_MAPPING_PARSE',
			path: path.join(root, 'ru', 'mapping', 'mapping.yaml'),
			cause: err instanceof Error ? err.message : String(err),
			action: 'Исправьте YAML в ru/mapping/mapping.yaml (ожидается объект с rows)',
			retryable: false,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}
if (!mapDoc || typeof mapDoc !== 'object' || !Array.isArray(mapDoc.rows)) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'ARTIFACT_CONTRACT_MAPPING_SHAPE',
			path: path.join(root, 'ru', 'mapping', 'mapping.yaml'),
			cause: 'Ожидался объект с непустым массивом rows согласно контракту mapping',
			action: 'Добавьте rows в ru/mapping/mapping.yaml',
			retryable: false,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

try {
	const raw = fs.readFileSync(path.join(root, 'glossary', 'terms.yaml'), 'utf8');
	const doc = yaml.load(raw);
	if (doc == null || typeof doc !== 'object') {
		throw new Error('terms.yaml: ожидался YAML-объект');
	}
} catch (err) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code: 'ARTIFACT_CONTRACT_GLOSSARY_PARSE',
			path: path.join(root, 'glossary', 'terms.yaml'),
			cause: err instanceof Error ? err.message : String(err),
			action: 'Исправьте синтаксис YAML в glossary/terms.yaml',
			retryable: false,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

process.stdout.write('OK: artifact-contract (структурные инварианты BMADRUS)\n');
