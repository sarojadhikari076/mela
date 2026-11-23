/** The keys tickets are signed under, by id, and the one new tickets are signed with. */
export type TicketKeySet = { currentId: string; secrets: ReadonlyMap<string, string> };

type TicketKeySetArgs = {
  /** `TICKET_SIGNING_KEYS`: `k2=<secret>,k1=<secret>`, or nothing. */
  list: string | undefined;
  /** `TICKET_SIGNING_KEY_ID`: the key new tickets are signed with. */
  currentId: string;
  /** `TICKET_SIGNING_SECRET`, which every ticket before decision 1060 was signed under, as `k1`. */
  fallback: string;
};

const KEY_ID = /^k\d{1,3}$/;
const MIN_SECRET_LENGTH = 32;

/**
 * Ticket signing keys that can be rotated (decision 1060, ADR 0006). A credential names its key,
 * so a new key can sign new tickets while the old one still verifies the tickets already out, and
 * a key that leaks is retired by reissuing its tickets under another and leaving it off the list.
 * With no list the one key is `k1`, the secret every ticket so far was signed under, so nothing
 * changes until a second key is added. A list that can't be read stops the API at boot, before it
 * signs anything with a key it misread.
 */
export function ticketKeySet({ list, currentId, fallback }: TicketKeySetArgs): TicketKeySet {
  if (list === undefined || list.trim() === '') {
    return { currentId: 'k1', secrets: new Map([['k1', fallback]]) };
  }

  const secrets = new Map<string, string>();

  for (const entry of list.split(',')) {
    const at = entry.indexOf('=');
    const [id, secret] = [entry.slice(0, at).trim(), entry.slice(at + 1).trim()];

    if (at < 0 || !KEY_ID.test(id) || secret.length < MIN_SECRET_LENGTH || secrets.has(id)) {
      throw new Error(`TICKET_SIGNING_KEYS can't be read at "${id || entry.trim().slice(0, 4)}"`);
    }

    secrets.set(id, secret);
  }

  if (!secrets.has(currentId)) {
    throw new Error(
      `TICKET_SIGNING_KEY_ID names ${currentId}, which TICKET_SIGNING_KEYS doesn't hold`,
    );
  }

  return { currentId, secrets };
}
