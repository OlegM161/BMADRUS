#!/usr/bin/env node
/**
 * Выравнивание поля upstream_digest в ru/mapping/mapping.yaml по текущему upstream/lock.yaml.
 * Без полного yaml.dump — сохраняет комментарии и форматирование.
 * Запуск после обновления snapshot и npm run upstream:update-lock.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLockYamlText } from './lib/upstream-lock.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const lockPath = path.join(root, 'upstream', 'lock.yaml');
const mapPath = path.join(root, 'ru', 'mapping', 'mapping.yaml');

const lockText = fs.readFileSync(lockPath, 'utf8');
const lock = parseLockYamlText(lockText);
const mapText = fs.readFileSync(mapPath, 'utf8');

/**
 * @param {string} text
 * @param {{ files: Record<string, string> }} lock
 */
function replaceDigestsPreservingFormat(text, lock) {
	const lines = text.split(/\r?\n/);
	let pendingPath = null;
	let changed = 0;
	const out = [];
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const pathMatch = line.match(/^(\s*)upstream_path:\s+(.+?)\s*$/);
		if (pathMatch) {
			let raw = pathMatch[2].trim();
			if (
				(raw.startsWith('"') && raw.endsWith('"')) ||
				(raw.startsWith("'") && raw.endsWith("'"))
			) {
				raw = raw.slice(1, -1);
			}
			pendingPath = raw;
			out.push(line);
			continue;
		}
		if (pendingPath && lock.files[pendingPath]) {
			const digMatch = line.match(/^(\s*upstream_digest:\s*)(\S+)/);
			if (digMatch) {
				const next = lock.files[pendingPath].toLowerCase();
				const prev = digMatch[2].toLowerCase();
				if (prev !== next) {
					changed++;
				}
				out.push(`${digMatch[1]}${next}`);
				pendingPath = null;
				continue;
			}
		}
		out.push(line);
	}
	return { text: out.join('\n'), changed };
}

const missingInLock = [];
for (const line of mapText.split(/\r?\n/)) {
	const pathMatch = line.match(/^\s*upstream_path:\s+(.+?)\s*$/);
	if (!pathMatch) continue;
	let raw = pathMatch[1].trim();
	if (
		(raw.startsWith('"') && raw.endsWith('"')) ||
		(raw.startsWith("'") && raw.endsWith("'"))
	) {
		raw = raw.slice(1, -1);
	}
	if (!raw) continue;
	if (!lock.files[raw]) {
		missingInLock.push(raw);
	}
}
if (missingInLock.length > 0) {
	console.error(`В lock нет путей из mapping: ${missingInLock[0]}`);
	process.exit(1);
}

const { text: nextText, changed } = replaceDigestsPreservingFormat(mapText, lock);
if (nextText !== mapText) {
	fs.writeFileSync(mapPath, nextText, 'utf8');
}
console.log(`Обновлено upstream_digest в строках mapping: ${changed}, файл: ${mapPath}`);
