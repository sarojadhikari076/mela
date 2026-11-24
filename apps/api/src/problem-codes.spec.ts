import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_PROBLEM_CODES, FILTER_PROBLEM_CODES } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

const SOURCE = import.meta.dirname;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);

    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }

    return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [path] : [];
  });
}

const thrown = (pattern: RegExp) =>
  [
    ...new Set(
      sourceFiles(SOURCE).flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(pattern)].map(([, code]) => code ?? ''),
      ),
    ),
  ].toSorted((a, b) => a.localeCompare(b));

/**
 * The registry the apps type their words against (decision 1067) is exactly what the API throws:
 * a new error class adds its code there, and a renamed one renames it, which every app that still
 * names the old code then fails to build on.
 */
describe('the problem codes', () => {
  it('list every code a DomainError subclass declares, and no other', () => {
    expect([...DOMAIN_PROBLEM_CODES].toSorted((a, b) => a.localeCompare(b))).toEqual(
      thrown(/readonly code = '([A-Z0-9_]+)'/g),
    );
  });

  it('list every code the problem filter makes itself', () => {
    const filter = readFileSync(join(SOURCE, 'core/http/problem-details.filter.ts'), 'utf8');
    const made = [...filter.matchAll(/code: '([A-Z0-9_]+)'/g)].map(([, code]) => code ?? '');

    expect([...new Set(made)].toSorted((a, b) => a.localeCompare(b))).toEqual(
      [...FILTER_PROBLEM_CODES].toSorted((a, b) => a.localeCompare(b)),
    );
  });
});
