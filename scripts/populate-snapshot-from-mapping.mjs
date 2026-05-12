#!/usr/bin/env node
/**
 * Заполняет upstream/snapshot только путями из ru/mapping/mapping.yaml (+ bmadrus/bundled из ru/source).
 * Источник bmad-release: каталог bmad-release/ от корня монорепозитория BMAD (на уровень выше BMADRUS).
 * Затем: npm run upstream:update-lock и npm run sync:mapping-digests-from-lock
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(toolkitRoot, '..');
const bmadReleaseRoot = path.join(repoRoot, 'bmad-release');
const mapPath = path.join(toolkitRoot, 'ru', 'mapping', 'mapping.yaml');
const snapRoot = path.join(toolkitRoot, 'upstream', 'snapshot');

function rmrf(p) {
	if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function mkdirp(p) {
	fs.mkdirSync(p, { recursive: true });
}

function copyFile(src, dst) {
	mkdirp(path.dirname(dst));
	fs.copyFileSync(src, dst);
}

const mapText = fs.readFileSync(mapPath, 'utf8');
const doc = yaml.load(mapText);
if (!doc || !Array.isArray(doc.rows)) {
	console.error('Нет rows в mapping.yaml');
	process.exit(1);
}

rmrf(snapRoot);
mkdirp(snapRoot);

for (const row of doc.rows) {
	const up = row && row.upstream_path != null ? String(row.upstream_path).trim() : '';
	if (!up) continue;

	const parts = up.split('/').filter(Boolean);
	if (parts.includes('..')) {
		console.error(`upstream_path содержит недопустимые сегменты: ${up}`);
		process.exit(1);
	}
	const dst = path.resolve(snapRoot, ...parts);
	const snapResolved = path.resolve(snapRoot);
	if (dst !== snapResolved && !dst.startsWith(snapResolved + path.sep)) {
		console.error(`Небезопасный целевой путь snapshot: ${dst}`);
		process.exit(1);
	}

	if (up.startsWith('bmad-release/')) {
		const rel = up.slice('bmad-release/'.length);
		const src = path.join(bmadReleaseRoot, rel);
		if (!fs.existsSync(src)) {
			console.error(`Нет источника upstream: ${src} (для ${up})`);
			process.exit(1);
		}
		copyFile(src, dst);
	} else if (up.startsWith('bmadrus/bundled/')) {
		const rel = up.slice('bmadrus/bundled/'.length);
		const src = path.join(toolkitRoot, rel);
		if (!fs.existsSync(src)) {
			console.error(`Нет источника bundled: ${src} (для ${up})`);
			process.exit(1);
		}
		copyFile(src, dst);
	} else {
		console.error(`Неизвестный префикс upstream_path: ${up}`);
		process.exit(1);
	}
}

console.log(`Snapshot заполнен под ${doc.rows.length} строк mapping → ${snapRoot}`);
