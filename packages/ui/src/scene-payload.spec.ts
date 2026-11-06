import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * three.js is 130 KB gzipped, and the only reason it is affordable at all is that no page
 * downloads it until something on screen is about to draw. Two things protect that, and neither
 * is visible to types or to any other check in the toolchain:
 *
 * 1. The scenes are reached through `import()`, so they are chunks of their own.
 * 2. Nothing a scene's *component* imports statically may reach three.js — the components are in
 *    their pages' first payload, because they are what decides whether to fetch a scene at all.
 *
 * The second is easy to break by accident and silent when broken. Putting one capability check
 * in the same file as the colour helpers was enough to put 49 KB of three.js into the storefront
 * home page's initial scripts, and nothing said so until the build was weighed by hand.
 */

/** Only what runs when the module is loaded: `import type` is erased and `import()` is a chunk. */
function staticImports(source: string): { specifiers: string[]; hasDynamic: boolean } {
  const statements = [...source.matchAll(/^import\s+(?!type\s)[^;]*?from\s+'([^']+)';/gm)];
  const bare = [...source.matchAll(/^import\s+'([^']+)';/gm)];

  return {
    specifiers: [...statements, ...bare].map(([, specifier = '']) => specifier),
    hasDynamic: /\bimport\('/.test(source),
  };
}

/** Which of the two source files `./name.js` was compiled from. */
function sourceOf(stem: string): string {
  try {
    read(`${stem}.ts`);

    return `${stem}.ts`;
  } catch {
    return `${stem}.tsx`;
  }
}

function read(module: string): string {
  return readFileSync(fileURLToPath(new URL(`./${module}`, import.meta.url)), 'utf8');
}

/** Every module loaded as a consequence of loading this one, short of a dynamic import. */
function reachedFrom(entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry];
  const reached: string[] = [];

  while (queue.length > 0) {
    const module = queue.shift() ?? '';

    if (seen.has(module)) {
      continue;
    }

    seen.add(module);

    for (const specifier of staticImports(read(module)).specifiers) {
      if (!specifier.startsWith('./')) {
        reached.push(specifier);
        continue;
      }

      // Emitted JavaScript is imported as `.js`; the source beside it is `.ts` or `.tsx`.
      const stem = specifier.slice(2).replace(/\.js$/, '');

      queue.push(sourceOf(stem));
    }
  }

  return reached;
}

describe.each(['hero-field.tsx', 'ticket-fall.tsx'])('%s', (component) => {
  it('loads its scene with an import(), so three.js is a chunk of its own', () => {
    expect(staticImports(read(component)).hasDynamic).toBe(true);
  });

  it('never reaches three.js without one, so no page pays for it before it draws', () => {
    expect(reachedFrom(component)).not.toContain('three');
  });
});

describe('the capability check', () => {
  it('stays free of three.js, because both components load it eagerly', () => {
    expect(reachedFrom('scene-support.ts')).toEqual([]);
  });
});
