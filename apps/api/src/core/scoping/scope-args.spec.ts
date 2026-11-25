import { describe, expect, it } from 'vitest';

import { scopeArgs } from './scope-args.js';

const child = { client: 'occasion client', field: 'occasionId', value: 'mine' };
const root = { ...child, field: 'id', isRoot: true };

describe('the scoped clients’ shared rewriting (ADR 0003, ADR 0013)', () => {
  it('writes a child’s scope over whatever the caller named', () => {
    expect(scopeArgs('findMany', { where: { occasionId: 'theirs' } }, child)).toEqual({
      where: { occasionId: 'mine' },
    });
    expect(scopeArgs('create', { data: { name: 'Tilak' } }, child)).toEqual({
      data: { name: 'Tilak', occasionId: 'mine' },
    });
  });

  it('adds the root’s id beside the caller’s, so asking for another function finds nothing', () => {
    expect(scopeArgs('findUnique', { where: { id: 'theirs' } }, root)).toEqual({
      where: { id: 'theirs', AND: [{ id: 'mine' }] },
    });
    expect(
      scopeArgs('update', { where: { id: 'mine', AND: [{ status: 'PLANNING' }] } }, root),
    ).toEqual({ where: { id: 'mine', AND: [{ status: 'PLANNING' }, { id: 'mine' }] } });
  });

  it('refuses to create a root, and anything it can’t scope', () => {
    expect(() => scopeArgs('create', { data: {} }, root)).toThrow('occasion client');
    expect(() => scopeArgs('upsert', { where: {} }, child)).toThrow(
      'upsert is not supported on the occasion client',
    );
  });
});
