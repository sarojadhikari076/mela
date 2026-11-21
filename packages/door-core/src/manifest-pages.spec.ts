import { describe, expect, it, vi } from 'vitest';

import { MANIFEST_PAGE_SIZE, readManifest, type PageReply } from './manifest-pages.js';

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const ticket = (n: number) => ({
  id: ID(n),
  ticketTypeId: ID(900),
  ticketName: 'Pass',
  holderName: 'Ada',
  buyerName: 'Ada',
  manualCode: `C${String(n)}`,
  orderCode: 'ML-1',
  choices: [],
  status: 'VALID',
  admits: 1,
});

const admission = (n: number) => ({
  scanId: ID(100 + n),
  ticketId: ID(n),
  at: '2027-07-02T15:00:00.000Z',
  byName: 'Door',
  gateId: null,
  isLive: true,
  people: 1,
});

/** A manifest page: the same event, keys and cursor each time, and its own tickets. */
const page = (tickets: number[], admissions: number[], next?: object) => ({
  event: {
    id: ID(1),
    name: 'Festival',
    status: 'PUBLISHED',
    startsAt: '2027-07-02T15:00:00.000Z',
    endsAt: '2027-07-04T21:00:00.000Z',
    timezone: 'Europe/London',
    venueName: 'Park',
    city: 'Bristol',
    gates: [],
  },
  cursor: '2027-07-02T14:59:00.000Z',
  isFull: true,
  validUntil: '2027-07-05T21:00:00.000Z',
  keys: [],
  gates: [],
  entryWindows: [],
  tickets: tickets.map(ticket),
  admissions: admissions.map(admission),
  ...(next && { next }),
});

const ok = (data: unknown): PageReply => ({ response: { status: 200 }, data });

describe('readManifest', () => {
  it('asks for the biggest page, and follows `next` until there is none', async () => {
    const asked: object[] = [];
    const replies = [
      ok(page([1, 2], [1], { afterTicket: ID(2), afterScan: ID(101) })),
      ok(page([3, 4], [], { afterTicket: ID(4), afterScan: ID(101) })),
      ok(page([5], [])),
    ];
    const fetchPage = vi.fn((query: object) => {
      asked.push(query);

      return Promise.resolve(replies[asked.length - 1] ?? ok(undefined));
    });
    const result = await readManifest(fetchPage, undefined);
    const data = result.data as ReturnType<typeof page>;

    expect(asked).toEqual([
      { limit: MANIFEST_PAGE_SIZE },
      { limit: MANIFEST_PAGE_SIZE, afterTicket: ID(2), afterScan: ID(101) },
      { limit: MANIFEST_PAGE_SIZE, afterTicket: ID(4), afterScan: ID(101) },
    ]);
    expect(data.tickets.map(({ id }) => id)).toEqual([ID(1), ID(2), ID(3), ID(4), ID(5)]);
    expect(data.admissions.map(({ scanId }) => scanId)).toEqual([ID(101)]);
    expect(data.next).toBeUndefined();
    expect(data.cursor).toBe('2027-07-02T14:59:00.000Z');
  });

  it('carries the delta cursor into every page', async () => {
    const fetchPage = vi.fn((_query: object) => Promise.resolve(ok(page([1], []))));

    await readManifest(fetchPage, '2027-07-02T10:00:00.000Z');

    expect(fetchPage).toHaveBeenCalledWith({
      since: '2027-07-02T10:00:00.000Z',
      limit: MANIFEST_PAGE_SIZE,
    });
  });

  it('is one read for a server that never heard of pages', async () => {
    const fetchPage = vi.fn((_query: object) => Promise.resolve(ok(page([1, 2, 3], [1]))));
    const result = await readManifest(fetchPage, undefined);

    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect((result.data as ReturnType<typeof page>).tickets).toHaveLength(3);
  });

  it('gives up the whole read when a later page fails, so nothing half-read is applied', async () => {
    const replies = [
      ok(page([1], [], { afterTicket: ID(1) })),
      { response: { status: 503 }, data: undefined } as PageReply,
    ];
    let calls = 0;
    const result = await readManifest(
      () => Promise.resolve(replies[calls++] ?? ok(undefined)),
      undefined,
    );

    expect(result.data).toBeUndefined();
    expect(result.response?.status).toBe(503);
  });

  it('passes a 401 or a 404 on as it came, which means signed out and removed', async () => {
    for (const status of [401, 404]) {
      const result = await readManifest(
        () => Promise.resolve({ response: { status }, data: undefined }),
        undefined,
      );

      expect(result.response?.status).toBe(status);
      expect(result.data).toBeUndefined();
    }
  });

  it('treats a network failure the same, with no response at all', async () => {
    const result = await readManifest(() => Promise.resolve({}), undefined);

    expect(result.response).toBeUndefined();
    expect(result.data).toBeUndefined();
  });

  it('refuses an answer that is not a manifest, rather than applying it', async () => {
    const result = await readManifest(() => Promise.resolve(ok({ tickets: 'nope' })), undefined);

    expect(result.data).toBeUndefined();
  });
});
