import { readFile, mkdir, writeFile, access } from 'node:fs/promises';
import { resolve, dirname, sep } from 'node:path';
const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node cms/scripts/unpack-garage.mjs bundle.json NEW_OUTPUT_DIRECTORY');
const root = resolve(output);
const bundle = JSON.parse(await readFile(input, 'utf8'));
if (bundle.format !== 'prodigy-content-garage/v1' || !bundle.files || typeof bundle.files !== 'object') throw new Error('Not a Content Garage export.');
try { await access(root); throw new Error('Output directory already exists. Choose a new directory so existing content cannot be overwritten.'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const entries = Object.entries(bundle.files).map(([name, text]) => {
  const path = resolve(root, name);
  if (!path.startsWith(root + sep) || typeof text !== 'string') throw new Error(`Invalid exported path: ${name}`);
  return [path, text];
});
await mkdir(root);
for (const [path, text] of entries) { await mkdir(dirname(path), { recursive: true }); await writeFile(path, text, { flag: 'wx' }); }
console.log(`Wrote ${entries.length} files to ${root}. Live content was not changed.`);
