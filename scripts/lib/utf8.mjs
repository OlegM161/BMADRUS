import { TextDecoder } from 'node:util';

/**
 * @param {Buffer} buffer
 * @param {string} label
 */
export function assertValidUtf8(buffer, label) {
	const dec = new TextDecoder('utf-8', { fatal: true });
	try {
		dec.decode(buffer);
	} catch {
		const err = new Error(`Файл не в валидном UTF-8: ${label}`);
		err.code = 'UTF8_INVALID';
		err.path = label;
		throw err;
	}
}
