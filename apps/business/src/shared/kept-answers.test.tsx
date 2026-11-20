import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AccountQueryProvider } from '@mela/native/cache';
import { keptValues, openAccountDatabase, type KeptValues } from '@mela/native/vault';
import { render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { person } from '../../test/fake-auth';
import type * as FakeAuth from '../../test/fake-auth';
import { testQueryClient } from '../../test/render';

import { keepsAnswer, ME_QUERY, ownerOfAnswers } from './session';

// The fake is required inside, as Jest runs these before the imports above.
jest.mock('@mela/native/auth', () => ({
  createNativeAuth: () =>
    jest.requireActual<typeof FakeAuth>('../../test/fake-auth').fakeAuthClient,
}));

const ADA = person('Ada Admin', 1);
const MANI = person('Mani Manager', 2);

/** Each account's database, in memory: what the cache kept in it, by name. */
const databases = new Map<string, Map<string, string>>();

beforeEach(() => {
  databases.clear();
  jest.mocked(openAccountDatabase).mockImplementation((_app, userId) => {
    databases.set(userId, databases.get(userId) ?? new Map<string, string>());
    return userId as never;
  });
  jest.mocked(keptValues).mockImplementation((database) => {
    const held = databases.get(database as unknown as string) ?? new Map<string, string>();

    return {
      getItem: (name) => Promise.resolve(held.get(name) ?? null),
      setItem: (name, value) => Promise.resolve(void held.set(name, value)),
      removeItem: (name) => Promise.resolve(void held.delete(name)),
    } satisfies KeptValues;
  });
});

const keptFor = (userId: string) => databases.get(userId)?.get('answers') ?? '';

describe("each account's answers, kept on the phone (decision 994)", () => {
  const client = testQueryClient();

  type AppProps = { userId: string | null };

  function App({ userId }: AppProps) {
    return (
      <AccountQueryProvider
        app="business"
        client={client}
        keeps={keepsAnswer}
        ownerOf={ownerOfAnswers}
        userId={userId}
        version="1"
      >
        <Text>Home</Text>
      </AccountQueryProvider>
    );
  }

  it("keeps the next account's answers in its own database after a switch, never the last one's", async () => {
    client.clear();
    const app = await render(<App userId={ADA.id} />);

    await waitFor(() => {
      expect(databases.has(ADA.id)).toBe(true);
    });
    client.setQueryData(ME_QUERY, ADA);
    await waitFor(() => {
      expect(keptFor(ADA.id)).toContain(ADA.id);
    });

    // The switch: the session names Mani, the cache is emptied and asked again as Mani.
    await app.rerender(<App userId={MANI.id} />);
    await client.resetQueries();
    client.setQueryData(ME_QUERY, MANI);

    await waitFor(() => {
      expect(keptFor(MANI.id)).toContain(MANI.id);
    });
    expect(keptFor(ADA.id)).not.toContain(MANI.id);
  }, 10_000);

  it("keeps the next account's answers when they land before the session names it", async () => {
    client.clear();
    const app = await render(<App userId={ADA.id} />);

    await waitFor(() => {
      expect(databases.has(ADA.id)).toBe(true);
    });

    // A switch whose `GET /v1/me` answers before Better Auth's session store says who's in use.
    await client.resetQueries();
    client.setQueryData(ME_QUERY, MANI);
    await app.rerender(<App userId={MANI.id} />);

    await waitFor(() => {
      expect(keptFor(MANI.id)).toContain(MANI.id);
    });
  }, 10_000);

  it('reads back the answers of an account coming into use again', async () => {
    client.clear();
    const app = await render(<App userId={MANI.id} />);

    await waitFor(() => {
      expect(databases.has(MANI.id)).toBe(true);
    });
    client.setQueryData(ME_QUERY, MANI);
    await waitFor(() => {
      expect(keptFor(MANI.id)).toContain(MANI.id);
    });

    await app.rerender(<App userId={ADA.id} />);
    client.clear();
    await app.rerender(<App userId={MANI.id} />);

    await waitFor(() => {
      expect(client.getQueryData(ME_QUERY)).toEqual(MANI);
    });
  }, 10_000);
});
