import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	formatMappingValidationReport,
	parseMappingYamlText,
	validateMappingRows,
} from '../scripts/lib/mapping-validate.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('пустой rows — OK', () => {
	const doc = parseMappingYamlText(`
mapping_version: "1"
rows: []
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, true);
	assert.equal(r.rowCount, 0);
	const rep = formatMappingValidationReport({ ...r, fileLabel: 'x' });
	assert.ok(rep.includes('Статус: OK'));
});

test('некорректный YAML корень — ошибка парсера', () => {
	assert.throws(() => parseMappingYamlText('[]'), /объектом/);
});

test('skipped без skip_reason — ERROR', () => {
	const doc = parseMappingYamlText(`
rows:
  - upstream_path: a
    upstream_digest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    ru_path: b
    status: skipped
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, false);
	assert.ok(r.errors.some((e) => e.includes('skip_reason')));
});

test('deferred без locale_note — ERROR', () => {
	const doc = parseMappingYamlText(`
rows:
  - upstream_path: a
    upstream_digest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    ru_path: b
    status: deferred
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, false);
	assert.ok(r.errors.some((e) => e.includes('locale_note')));
});

test('mapped минимальная строка — OK', () => {
	const doc = parseMappingYamlText(`
rows:
  - upstream_path: _bmad/x.md
    upstream_digest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    ru_path: ru/source/x.md
    status: mapped
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, true);
});

test('дубликат upstream_path — ERROR', () => {
	const doc = parseMappingYamlText(`
rows:
  - upstream_path: _bmad/a.md
    upstream_digest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    ru_path: r1
    status: mapped
  - upstream_path: _bmad/a.md
    upstream_digest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    ru_path: r2
    status: mapped
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, false);
	assert.ok(r.errors.some((e) => e.includes('повторяется upstream_path')));
});

test('неверная длина digest — ERROR', () => {
	const doc = parseMappingYamlText(`
rows:
  - upstream_path: a
    upstream_digest: "deadbeef"
    ru_path: b
    status: mapped
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, false);
});

test('glossary_term_ids: нестроковый элемент — ERROR', () => {
	const doc = parseMappingYamlText(`
rows:
  - upstream_path: a
    upstream_digest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    ru_path: b
    status: mapped
    glossary_term_ids: [1, "ok"]
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, false);
	assert.ok(r.errors.some((e) => e.includes('glossary_term_ids[0]')));
});

test('status с пробелами: skipped и skip_reason — OK', () => {
	const doc = parseMappingYamlText(`
rows:
  - upstream_path: a
    upstream_digest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    ru_path: b
    status: "  skipped  "
    skip_reason: "причина"
`);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, true);
});

test('валидация на fixture из репозитория (дефолтный mapping.yaml)', async () => {
	const p = path.join(root, 'ru', 'mapping', 'mapping.yaml');
	const text = await fs.readFile(p, 'utf8');
	const doc = parseMappingYamlText(text);
	const r = validateMappingRows(doc);
	assert.equal(r.ok, true);
});
