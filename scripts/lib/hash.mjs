import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import { createHash } from 'node:crypto';

/**
 * @param {string} filePath
 */
export async function sha256File(filePath) {
	const buf = await fs.readFile(filePath);
	return createHash('sha256').update(buf).digest('hex');
}

/**
 * @param {string} filePath
 */
export function sha256FileSync(filePath) {
	const buf = fsSync.readFileSync(filePath);
	return createHash('sha256').update(buf).digest('hex');
}

/**
 * @param {Buffer} buf
 */
export function sha256Buffer(buf) {
	return createHash('sha256').update(buf).digest('hex');
}
