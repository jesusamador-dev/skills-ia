import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

export function loadCatalog() {
  const catalogPath = join(ROOT, 'catalog.json');
  return JSON.parse(readFileSync(catalogPath, 'utf-8'));
}

export function getRoot() {
  return ROOT;
}
