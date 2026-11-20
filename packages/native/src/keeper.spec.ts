import { dehydrate, QueryClient, type DehydratedState } from '@tanstack/react-query';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { describe, expect, it, vi } from 'vitest';

import { KEEPS_NOTHING, keeperFor } from './keeper';
import type { KeptValues } from './vault';

const ADA = '019a0000-0000-7000-8000-000000000001';
const MANI = '019a0000-0000-7000-8000-000000000002';

/** An account's values, in memory rather than its encrypted database. */
function values(): KeptValues & { held: Map<string, string> } {
  const held = new Map<string, string>();

  return {
    held,
    getItem: (name) => Promise.resolve(held.get(name) ?? null),
    setItem: (name, value) => {
      held.set(name, value);
      return Promise.resolve();
    },
    removeItem: (name) => {
      held.delete(name);
      return Promise.resolve();
    },
  };
}

/** A cache holding who `GET /v1/me` said was signed in. */
function cacheOf(userId: string): PersistedClient {
  const client = new QueryClient();

  client.setQueryData(['me'], { id: userId });

  return { timestamp: Date.now(), buster: '1', clientState: dehydrate(client) };
}

const ownerOf = (state: DehydratedState) => {
  const me = state.queries.find(({ queryKey }) => queryKey[0] === 'me')?.state.data;

  return (me as { id: string } | undefined)?.id ?? null;
};

describe("an account's kept answers (decision 994)", () => {
  it('keeps them, and gives them back when the app opens again', async () => {
    const kept = values();
    const keeper = keeperFor(kept, ADA, ownerOf, 0);

    await keeper.persistClient(cacheOf(ADA));
    await vi.waitFor(() => {
      expect(kept.held.has('answers')).toBe(true);
    });

    const restored = await keeperFor(kept, ADA, ownerOf, 0).restoreClient();

    expect(restored && ownerOf(restored.clientState)).toBe(ADA);
  });

  it("never writes another account's answers into this one's database, as during a switch", async () => {
    const kept = values();

    await keeperFor(kept, ADA, ownerOf, 0).persistClient(cacheOf(MANI));
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(kept.held.size).toBe(0);
  });

  it("writes nothing when it can't tell whose answers the cache holds", async () => {
    const kept = values();
    const empty = { ...cacheOf(ADA), clientState: { queries: [], mutations: [] } };

    await keeperFor(kept, ADA, ownerOf, 0).persistClient(empty);
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(kept.held.size).toBe(0);
  });

  it('keeps and restores nothing while signed out', async () => {
    await KEEPS_NOTHING.persistClient(cacheOf(ADA));

    await expect(KEEPS_NOTHING.restoreClient()).resolves.toBeUndefined();
  });
});
