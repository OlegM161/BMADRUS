#!/usr/bin/env node
/**
 * Проверка showcase/*.html через axe-core + jsdom (история 5.5, без Chrome).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const showcaseDir = path.join(root, 'showcase');
const axePath = path.join(root, 'node_modules', 'axe-core', 'axe.min.js');

if (!fs.existsSync(showcaseDir)) {
	console.error(`Нет каталога витрины: ${showcaseDir}`);
	process.exit(1);
}
if (!fs.existsSync(axePath)) {
	console.error(`Не найден axe-core: ${axePath}. Выполните npm ci в BMADRUS.`);
	process.exit(1);
}

const axeSource = fs.readFileSync(axePath, 'utf8');

const files = ['index.html', 'status.html'];
let failed = false;

for (const name of files) {
	const htmlPath = path.join(showcaseDir, name);
	if (!fs.existsSync(htmlPath)) {
		console.error(`Нет файла: ${htmlPath}`);
		failed = true;
		continue;
	}
	const html = fs.readFileSync(htmlPath, 'utf8');
	const dom = new JSDOM(html, {
		url: pathToFileURL(htmlPath).href,
		runScripts: 'dangerously',
		pretendToBeVisual: true,
	});
	dom.window.eval(axeSource);
	const axeApi = dom.window.axe;
	if (!axeApi || typeof axeApi.run !== 'function') {
		console.error(`axe не загрузился в JSDOM: ${name}`);
		failed = true;
		continue;
	}
	const results = await axeApi.run(dom.window.document);
	const bad = (results.violations || []).filter((v) =>
		['critical', 'serious'].includes(v.impact),
	);
	if (bad.length > 0) {
		failed = true;
		console.error(`axe: ${name}`, JSON.stringify(bad, null, 2));
	} else {
		console.log(`axe OK: ${name} (violations: ${results.violations?.length || 0})`);
	}
}

if (failed) process.exit(1);
