#!/usr/bin/env node
import { loadManagedPathsManifest } from './lib/managed-paths.mjs';

const file = process.argv[2];
if (!file) {
	console.error('Использование: node scripts/validate-managed-paths.mjs <путь-к-yaml>');
	process.exit(2);
}

try {
	await loadManagedPathsManifest(file);
	console.log('OK:', file);
} catch (e) {
	console.error(e.message);
	process.exit(1);
}
