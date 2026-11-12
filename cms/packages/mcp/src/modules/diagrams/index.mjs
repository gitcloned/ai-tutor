import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { tool } from '../../shared/tools.mjs';

// Resolve from this module so MCP works regardless of the host application's cwd.
const libraryUrl = new URL('../../../../../../diagrams/library/', import.meta.url);
const libraryPath = fileURLToPath(libraryUrl);

async function catalog() {
  const entries = await readdir(libraryPath, { withFileTypes: true });
  const manifests = await Promise.all(entries
    .filter(entry => entry.isDirectory())
    .map(async entry => {
      try {
        const path = new URL(`./${entry.name}/manifest.json`, libraryUrl);
        const manifest = JSON.parse(await readFile(path, 'utf8'));
        return { ...manifest, directory: entry.name };
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw new Error(`Could not read diagram manifest in ${entry.name}: ${error.message}`);
      }
    }));
  return manifests.filter(Boolean).sort((a, b) => a.title.localeCompare(b.title));
}

export function register(server) {
  tool(server, 'diagrams_list',
    'List diagrams available to lesson plans and activities. Filter by a topic or capability; use diagrams_get for syntax examples, parameters, actions and events.',
    { query: z.string().optional() },
    async ({ query }) => {
      const all = await catalog();
      const matches = query?.trim()
        ? all.filter(item => JSON.stringify(item).toLowerCase().includes(query.trim().toLowerCase()))
        : all;
      return {
        total: matches.length,
        diagrams: matches.map(({ id, title, whenToUse, description, capabilities, studentEvents, parameters, examples, renderer }) => ({
          id, title, description: whenToUse ?? description, renderer,
          capabilities: capabilities ?? [],
          parameters: parameters ?? [],
          events: studentEvents ?? [],
          exampleCount: examples?.length ?? 0,
        })),
      };
    }, true);

  tool(server, 'diagrams_get',
    'Read a diagram manifest by id. Returns its purpose, exact syntax examples, parameters, supported actions and emitted student events.',
    { id: z.string().min(1).max(100).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/) },
    async ({ id }) => {
      const all = await catalog();
      const item = all.find(candidate => candidate.id === id || candidate.directory === id);
      if (!item) throw new Error(`Unknown diagram "${id}". Available diagrams: ${all.map(d => d.id).join(', ')}.`);
      const { directory, ...manifest } = item;
      return manifest;
    }, true);
}
