#!/usr/bin/env node
/**
 * Генерация NOTICE.md по production-зависимостям package.json и версиям из package-lock.json (история 5.4).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @type {Record<string, unknown>} */
let pkg;
try {
	pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
} catch (e) {
	console.error(e instanceof Error ? e.message : String(e));
	process.exit(1);
}

/** @type {Record<string, { version?: string; dev?: boolean }>} */
let lockPackages = {};
const lockPath = path.join(root, 'package-lock.json');
if (fs.existsSync(lockPath)) {
	try {
		const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
		if (lock && typeof lock.packages === 'object') {
			lockPackages = lock.packages;
		}
	} catch (e) {
		console.error('NOTICE: не удалось прочитать package-lock.json:', e instanceof Error ? e.message : e);
		process.exit(1);
	}
}

const lines = [];
lines.push('# Third-party notices (BMADRUS toolkit)');
lines.push('');
lines.push('Этот файл генерируется скриптом `npm run notice:generate`.');
lines.push('Точные тексты лицензий см. в каталоге `node_modules/<имя-пакета>/`.');
lines.push('');
lines.push('## npm production dependencies');
lines.push('');
const deps = pkg.dependencies && typeof pkg.dependencies === 'object' ? pkg.dependencies : {};
for (const name of Object.keys(deps).sort((a, b) => a.localeCompare(b, 'ru'))) {
	const want = deps[name];
	const wantStr = typeof want === 'string' ? want : JSON.stringify(want);
	const ent = lockPackages[`node_modules/${name}`];
	const resolved = ent && typeof ent.version === 'string' ? ent.version : wantStr;
	lines.push(`- **${name}**@${resolved} (диапазон в package.json: ${wantStr}) — см. LICENSE в node_modules/${name}`);
}
lines.push('');
lines.push('## Upstream');
lines.push('');
lines.push(
	'Исходные тексты навыков и шаблонов upstream (bmad-release) распространяются на условиях проекта BMAD; см. корень монорепозитория и `upstream/lock.yaml`.',
);
lines.push('');

const out = path.join(root, 'NOTICE.md');
fs.writeFileSync(out, lines.join('\n'), 'utf8');
console.log(`OK: ${out}`);
