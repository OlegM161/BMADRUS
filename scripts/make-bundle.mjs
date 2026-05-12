#!/usr/bin/env node
/**
 * Offline bundle (эпик 5.4): `npm pack` пакета BMADRUS + отчёт состава.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reportDir = path.join(root, 'reports');
if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

const npmCli = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const version = readPackageVersion();
const safeVersion = version.replace(/[^a-zA-Z0-9._-]+/g, '_');
const workRoot = path.join(reportDir, `.bundle-work-${safeVersion}`);
const packDir = path.join(workRoot, 'pack');
const extractDir = path.join(workRoot, 'extract');
const bundleDir = path.join(workRoot, 'bundle');
const packageDir = path.join(bundleDir, 'package');

fs.rmSync(workRoot, { recursive: true, force: true });
fs.mkdirSync(packDir, { recursive: true });
fs.mkdirSync(extractDir, { recursive: true });
fs.mkdirSync(bundleDir, { recursive: true });

const toolkitPack = runNpmPack(packDir);
extractTgz(toolkitPack, extractDir);
fs.renameSync(path.join(extractDir, 'package'), packageDir);
fs.copyFileSync(path.join(root, 'package-lock.json'), path.join(packageDir, 'package-lock.json'));

runCommand(npmCli, ['ci', '--omit=dev', '--ignore-scripts'], packageDir);

const toolkitPackDigest = sha256File(toolkitPack);
const manifest = {
	format: 'bmadrus-offline-bundle',
	version: '1',
	createdAt: new Date().toISOString(),
	releaseVersion: version,
	nodeVersion: process.version,
	platform: process.platform,
	arch: process.arch,
	toolkitPack: {
		fileName: path.basename(toolkitPack),
		sha256: toolkitPackDigest,
	},
	dependencies: {
		mode: 'npm ci --omit=dev --ignore-scripts',
		source: 'package-lock.json',
	},
	layout: {
		toolkitRoot: 'package/',
		productionDependencies: 'package/node_modules/',
	},
};

fs.writeFileSync(
	path.join(bundleDir, 'bundle-manifest.json'),
	`${JSON.stringify(manifest, null, 2)}\n`,
	'utf8',
);

const bundleName = `bmadrus-offline-bundle-${safeVersion}.tgz`;
const bundlePath = path.join(reportDir, bundleName);
fs.rmSync(bundlePath, { force: true });
createArchive(bundleDir, bundlePath);
const finalDigest = sha256File(bundlePath);
manifest.bundle = {
	fileName: bundleName,
	sha256: finalDigest,
	note: 'Digest calculated for the final archive; this summary is stored outside the archive to avoid self-referential content.',
};
fs.writeFileSync(
	path.join(reportDir, 'bundle-manifest.json'),
	`${JSON.stringify(manifest, null, 2)}\n`,
	'utf8',
);

const lines = [
	'# BMADRUS offline bundle',
	'',
	`Сформирован самодостаточный offline bundle: \`${bundleName}\` в каталоге \`reports/\`.`,
	'',
	`SHA-256: \`${finalDigest}\``,
	'',
	'Состав архива:',
	'',
	'- `package/` — распакованный `npm pack` BMADRUS toolkit',
	'- `package/node_modules/` — production dependencies после `npm ci --omit=dev --ignore-scripts`',
	'- `bundle-manifest.json` — версия, digest toolkit pack, режим зависимостей и layout',
	'',
	'Smoke `clean-offline` распаковывает этот архив и запускает `package/scripts/install-cli.mjs` без обращения к npm registry.',
	'',
];

const out = path.join(reportDir, 'bundle-layout.md');
fs.writeFileSync(out, lines.join('\n'), 'utf8');
console.log(`OK: ${bundlePath}`);
console.log(`SHA256: ${finalDigest}`);

function readPackageVersion() {
	const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
	return String(pkg.version || '0.0.0');
}

function runNpmPack(destDir) {
	runCommand(npmCli, ['pack', '.', '--pack-destination', destDir], root);
	const packs = fs
		.readdirSync(destDir)
		.filter((f) => f.endsWith('.tgz'))
		.map((f) => ({ f, mtime: fs.statSync(path.join(destDir, f)).mtimeMs }))
		.sort((a, b) => b.mtime - a.mtime);
	if (!packs.length) {
		throw new Error('npm pack не создал .tgz');
	}
	return path.join(destDir, packs[0].f);
}

function extractTgz(tgzPath, destDir) {
	runCommand('tar', ['-xf', tgzPath, '-C', destDir], root);
}

function createArchive(sourceDir, outPath) {
	runCommand('tar', ['-czf', outPath, '-C', sourceDir, '.'], root);
}

function runCommand(command, args, cwd) {
	const r = spawnSync(command, args, {
		cwd,
		encoding: 'utf8',
		env: process.env,
		shell: process.platform === 'win32' && command === npmCli,
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	if (r.status !== 0) {
		process.stderr.write(r.stderr || r.stdout || `${command} failed\n`);
		process.exit(r.status == null ? 1 : r.status);
	}
	return r.stdout;
}

function sha256File(filePath) {
	return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}
