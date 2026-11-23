/**
 * One idempotency key per request body (decision 1057). The API answers a key it has seen with the
 * first result, whatever the new body says, so a form that made one key as it opened would answer
 * an edited amount with the first amount's payment. This hands out the same key for the same body,
 * so a retry after a lost answer acts once, and a new key for a changed body, so it is never
 * answered with what another body did.
 *
 * The body is what makes the request that request: the fields the API compares when it sees a key
 * again, not the ones it ignores, or editing one of those would record the money a second time.
 *
 * No randomness of its own: the caller passes the function that makes a key (`randomUUID`), and a
 * test passes one it controls.
 */
export type RequestKeys = (body: unknown) => string;

/** The body as JSON with object keys in order, so two bodies with the same fields compare equal. */
export function stableSerialise(value: unknown): string {
  return JSON.stringify(value, (_key, nested: unknown) => {
    if (typeof nested !== 'object' || nested === null || Array.isArray(nested)) {
      return nested;
    }

    return Object.fromEntries(
      Object.entries(nested).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)),
    );
  });
}

/**
 * A function from a request body to its key. Every body it has seen keeps its key for good,
 * including one the user goes back to: its first attempt may have reached the API.
 */
export function createRequestKeys(makeKey: () => string): RequestKeys {
  const keys = new Map<string, string>();

  return (body) => {
    const id = stableSerialise(body);
    const known = keys.get(id);

    if (known !== undefined) {
      return known;
    }

    const made = makeKey();

    keys.set(id, made);

    return made;
  };
}
