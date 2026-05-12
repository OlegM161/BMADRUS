#!/usr/bin/env node
/**
 * Пересчёт upstream/lock.yaml по содержимому snapshot (процедурное обновление).
 * usage: node scripts/update-upstream-lock.mjs [upstream_ref] [snapshot_dir] [lock_out]
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { buildLockFromSnapshot } from './lib/upstream-lock.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolkitRoot = path.resolve(__dirname, '..');
const upstreamRef = process.argv[2] || 'placeholder@not-yet-pinned';
const snapshotRoot = process.argv[3] ? path.resolve(process.argv[3]) : path.join(toolkitRoot, 'upstream', 'snapshot');
const lockOut = process.argv[4] ? path.resolve(process.argv[4]) : path.join(toolkitRoot, 'upstream', 'lock.yaml');

const lock = await buildLockFromSnapshot(snapshotRoot, upstreamRef);
const text = yaml.dump(lock, { lineWidth: 120, noRefs: true, sortKeys: true });
await fs.writeFile(lockOut, text, 'utf8');
console.log(`Записан lock: ${lockOut}`);
console.log(`upstream_ref: ${lock.upstream_ref}, файлов в lock: ${Object.keys(lock.files).length}`);
