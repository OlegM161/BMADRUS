import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import yaml from 'js-yaml';
import { assertValidUtf8 } from './utf8.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.resolve(__dirname, '../../config/managed-paths.schema.json');

let compiledValidator;

async function getValidator() {
	if (!compiledValidator) {
		const schemaJson = await fs.readFile(SCHEMA_PATH, 'utf8');
		const schema = JSON.parse(schemaJson);
		const ajv = new Ajv({ allErrors: true, strict: true });
		addFormats(ajv);
		compiledValidator = ajv.compile(schema);
	}
	return compiledValidator;
}

/**
 * @param {string} filePath
 * @returns {Promise<{ schemaVersion: string, paths: string[] }>}
 */
export async function loadManagedPathsManifest(filePath) {
	const abs = path.resolve(filePath);
	const buf = await fs.readFile(abs);
	assertValidUtf8(buf, abs);
	const raw = yaml.load(buf.toString('utf8'));
	const validate = await getValidator();
	if (!validate(raw)) {
		const msg = validate.errors ? validate.errors.map((e) => `${e.instancePath} ${e.message}`).join('; ') : 'unknown';
		const err = new Error(`Манифест не прошёл JSON Schema: ${msg}`);
		err.code = 'MANAGED_PATHS_SCHEMA';
		throw err;
	}
	const paths = raw.paths.map((p) => normalizeManifestPath(p));
	return { schemaVersion: raw.schemaVersion, paths };
}

/**
 * POSIX-нормализация сегментов пути в манифесте (без завершающего /).
 * @param {string} p
 */
export function normalizeManifestPath(p) {
	const s = String(p).replace(/\\/g, '/').replace(/^\/+/, '');
	const segments = s.split('/').filter((x) => x.length > 0);
	if (segments.includes('..')) {
		const err = new Error('Сегмент .. в пути манифеста запрещён');
		err.code = 'PATH_INVALID';
		throw err;
	}
	return segments.join('/');
}

/**
 * Проверка: целевой относительный путь попадает под один из префиксов allowlist (файл или каталог).
 * @param {string} relPosix
 * @param {string[]} allowPrefixes
 */
export function isUnderManagedAllowlist(relPosix, allowPrefixes) {
	const n = normalizeManifestPath(relPosix);
	for (const prefix of allowPrefixes) {
		const pref = normalizeManifestPath(prefix);
		if (n === pref || n.startsWith(`${pref}/`)) {
			return true;
		}
	}
	return false;
}

/**
 * @param {string} relPosix
 */
export function isUnderCustomZone(relPosix) {
	const n = normalizeManifestPath(relPosix);
	return n === '_bmad/custom' || n.startsWith('_bmad/custom/');
}
