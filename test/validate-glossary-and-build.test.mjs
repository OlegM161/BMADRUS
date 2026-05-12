import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;

function hashDistTree() {
	const dist = path.join(root, 'dist');
	const files = [];

	function walk(rel) {
		const abs = path.join(dist, rel);
		const st = fs.statSync(abs);
		if (st.isDirectory()) {
			for (const name of fs.readdirSync(abs).sort((a, b) => a.localeCompare(b, 'ru'))) {
				walk(rel ? `${rel}/${name}` : name);
			}
		} else {
			const posixRel = rel.replaceAll('\\', '/');
			if (posixRel === 'README.md') return;
			files.push(posixRel);
		}
	}
	if (fs.existsSync(dist)) walk('');

	let acc = '';
	for (const rel of files.sort((a, b) => a.localeCompare(b, 'ru'))) {
		const h = createHash('sha256')
			.update(fs.readFileSync(path.join(dist, ...rel.split('/'))))
			.digest('hex');
		acc += `${rel}:${h}\n`;
	}
	return createHash('sha256').update(acc).digest('hex');
}

function runBuild() {
	return spawnSync(node, ['scripts/build.mjs'], {
		cwd: root,
		encoding: 'utf8',
		env: { ...process.env, NO_COLOR: '1' },
	});
}

test('validate:glossary успешный прогон', () => {
	const r = spawnSync(node, ['scripts/validate-glossary.mjs'], { cwd: root, encoding: 'utf8' });
	assert.equal(r.status, 0, `${r.stderr || ''}\n${r.stdout || ''}`);
});

test('validate:glossary --content-only', () => {
	const r = spawnSync(node, ['scripts/validate-glossary.mjs', '--content-only'], {
		cwd: root,
		encoding: 'utf8',
	});
	assert.equal(r.status, 0, `${r.stderr || ''}\n${r.stdout || ''}`);
});

test('validate:glossary падает на запретной фразе (самопроверка файла)', () => {
	const badRel = ['ru', 'source', '__glossary_validate_selftest__.md'];
	const badAbs = path.join(root, ...badRel);
	fs.writeFileSync(badAbs, 'Недопустимо: BMAD agent\n', 'utf8');
	try {
		const r = spawnSync(node, ['scripts/validate-glossary.mjs'], { cwd: root, encoding: 'utf8' });
		assert.equal(r.status, 1);
		const out = `${r.stdout || ''}${r.stderr || ''}`;
		assert.match(out, /BMADRUS_GLOSSARY_FORBIDDEN/);
		assert.match(out, /__glossary_validate_selftest__\.md/);
	} finally {
		fs.unlinkSync(badAbs);
	}
});

test('validate:glossary --content-only: нарушение в templates → при --strict exit 1', () => {
	const badRel = ['ru', 'source', 'templates', '__glossary_content_zone_selftest__.md'];
	const badAbs = path.join(root, ...badRel);
	fs.mkdirSync(path.dirname(badAbs), { recursive: true });
	fs.writeFileSync(badAbs, 'Контент зоны: BMAD agent\n', 'utf8');
	try {
		const r = spawnSync(node, ['scripts/validate-glossary.mjs', '--content-only', '--strict'], {
			cwd: root,
			encoding: 'utf8',
		});
		assert.equal(r.status, 1);
		const out = `${r.stdout || ''}${r.stderr || ''}`;
		assert.match(out, /BMADRUS_GLOSSARY_FORBIDDEN/);
		assert.match(out, /__glossary_content_zone_selftest__\.md/);
		assert.match(out, /ru\/source\/templates\//);
	} finally {
		fs.unlinkSync(badAbs);
	}
});

test('validate:glossary --content-only без strict: только FORBIDDEN → exit 0, STATUS WARNING', () => {
	const badRel = ['ru', 'source', 'workflows', '__glossary_content_warn_selftest__.md'];
	const badAbs = path.join(root, ...badRel);
	fs.mkdirSync(path.dirname(badAbs), { recursive: true });
	fs.writeFileSync(badAbs, 'Только предупреждение: BMAD agent\n', 'utf8');
	try {
		const r = spawnSync(node, ['scripts/validate-glossary.mjs', '--content-only'], {
			cwd: root,
			encoding: 'utf8',
		});
		assert.equal(r.status, 0);
		const out = `${r.stdout || ''}${r.stderr || ''}`;
		assert.match(out, /STATUS: WARNING/);
		assert.match(out, /BMADRUS_GLOSSARY_FORBIDDEN/);
		assert.match(out, /__glossary_content_warn_selftest__\.md/);
	} finally {
		fs.unlinkSync(badAbs);
	}
});

test('два прогона build:ru дают идентичное дерево dist', () => {
	const a = runBuild();
	assert.equal(a.status, 0, a.stderr || a.stdout);
	const h1 = hashDistTree();
	const b = runBuild();
	assert.equal(b.status, 0, b.stderr || b.stdout);
	const h2 = hashDistTree();
	assert.equal(h1, h2);
});
