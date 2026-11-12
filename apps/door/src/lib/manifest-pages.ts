import { manifestSchema, MAX_MANIFEST_PAGE, type Manifest } from '@mela/contracts';

/** What one request for a manifest page gave back, as the generated client reports it. */
export type PageReply = { response?: { status: number } | undefined; data?: unknown };

type PageQuery = {
  since?: string;
  limit: number;
  afterTicket?: string;
  afterScan?: string;
};

/** How many tickets and admissions to ask for at a time: the most the server allows. */
export const MANIFEST_PAGE_SIZE = MAX_MANIFEST_PAGE;

/**
 * Reads a whole manifest a page at a time and gives it back as one (decision 568): the first page's
 * event, gates, keys and cursor, with every page's tickets and admissions in it. Nothing is applied
 * until every page has come, so a phone that loses signal halfway keeps the manifest it had, exactly
 * as it did when the manifest was one answer. A page that fails is the whole read failing, and its
 * reply is what the caller sees (a 401 or 404 still means what it meant).
 *
 * The first page's `cursor` is the one kept: it was made before the later pages were read, so the
 * next delta starts a little early, which merging by id makes harmless.
 */
export async function readManifest(
  fetchPage: (query: PageQuery) => Promise<PageReply>,
  since: string | undefined,
): Promise<PageReply> {
  let query: PageQuery = { ...(since && { since }), limit: MANIFEST_PAGE_SIZE };
  const pages: Manifest[] = [];

  // A server that ignores `limit` answers once with no `next`, which ends this at the first pass.
  for (;;) {
    const reply = await fetchPage(query);
    const parsed = reply.data === undefined ? null : manifestSchema.safeParse(reply.data);

    if (parsed === null || !parsed.success) {
      return reply.data === undefined ? reply : { response: reply.response, data: undefined };
    }

    pages.push(parsed.data);

    const { next } = parsed.data;

    if (next === undefined) {
      const [first] = pages;

      return {
        response: reply.response,
        data: {
          ...first,
          next: undefined,
          tickets: pages.flatMap(({ tickets }) => tickets),
          admissions: pages.flatMap(({ admissions }) => admissions),
        },
      };
    }

    query = {
      ...query,
      ...(next.afterTicket && { afterTicket: next.afterTicket }),
      ...(next.afterScan && { afterScan: next.afterScan }),
    };
  }
}
