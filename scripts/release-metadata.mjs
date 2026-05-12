#!/usr/bin/env node
/**
 * Генерация release-manifest.json + валидация схемы (история 5.3).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { sha256File } from './lib/hash.mjs';
import { formatActionableErrorBlock } from './lib/actionable-error.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const lockPath = path.join(root, 'upstream', 'lock.yaml');
const mapPath = path.join(root, 'ru', 'mapping', 'mapping.yaml');
const glossaryPath = path.join(root, 'glossary', 'terms.yaml');
const schemaPath = path.join(root, 'schemas', 'release-manifest.schema.json');

function fail(code, absPath, cause, action) {
	process.stderr.write(
		`${formatActionableErrorBlock({
			code,
			path: absPath,
			cause,
			action,
			retryable: false,
			severity: 'blocker',
		})}\n`,
	);
	process.exit(1);
}

/** @type {{ version?: string }} */
let pkg;
try {
	pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
} catch (e) {
	fail(
		'RELEASE_METADATA_PACKAGE_JSON',
		path.join(root, 'package.json'),
		e instanceof Error ? e.message : String(e),
		'Восстановите корректный JSON в package.json',
	);
}

let lockText;
let lockDoc;
try {
	lockText = fs.readFileSync(lockPath, 'utf8');
	lockDoc = yaml.load(lockText);
} catch (e) {
	fail(
		'RELEASE_METADATA_LOCK_READ',
		lockPath,
		e instanceof Error ? e.message : String(e),
		'Проверьте upstream/lock.yaml (чтение / YAML)',
	);
}

const upstreamRef =
	lockDoc && typeof lockDoc === 'object' && lockDoc.upstream_ref
		? String(lockDoc.upstream_ref)
		: 'unknown';

let mapDoc;
try {
	const mapText = fs.readFileSync(mapPath, 'utf8');
	mapDoc = yaml.load(mapText);
} catch (e) {
	fail(
		'RELEASE_METADATA_MAPPING_READ',
		mapPath,
		e instanceof Error ? e.message : String(e),
		'Проверьте ru/mapping/mapping.yaml',
	);
}

const mappingVersion =
	mapDoc && typeof mapDoc === 'object' && mapDoc.mapping_version != null
		? String(mapDoc.mapping_version)
		: '1';

let upstreamDigest;
let mappingDigest;
let glossaryDigest;
try {
	[upstreamDigest, mappingDigest, glossaryDigest] = await Promise.all([
		sha256File(lockPath),
		sha256File(mapPath),
		sha256File(glossaryPath),
	]);
} catch (e) {
	fail(
		'RELEASE_METADATA_DIGEST',
		root,
		e instanceof Error ? e.message : String(e),
		'Проверьте наличие lock, mapping и glossary/terms.yaml',
	);
}

const releaseVersion = process.env.BMADRUS_RELEASE_VERSION || pkg.version || '0.0.0';

const manifest = {
	releaseVersion,
	upstreamRef,
	upstreamDigest: upstreamDigest.toLowerCase(),
	mappingVersion,
	mappingDigest: mappingDigest.toLowerCase(),
	glossaryDigest: glossaryDigest.toLowerCase(),
	bundleDigest:
		process.env.BMADRUS_BUNDLE_DIGEST || 'placeholder:offline-bundle-not-produced-yet',
};

let schemaRaw;
try {
	schemaRaw = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
} catch (e) {
	fail(
		'RELEASE_METADATA_SCHEMA_READ',
		schemaPath,
		e instanceof Error ? e.message : String(e),
		'Восстановите schemas/release-manifest.schema.json',
	);
}

delete schemaRaw.$schema;
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schemaRaw);
if (!validate(manifest)) {
	console.error(validate.errors);
	process.exit(1);
}

const outDir = path.join(root, 'reports');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'release-manifest.json');
fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`OK: ${outPath}`);
