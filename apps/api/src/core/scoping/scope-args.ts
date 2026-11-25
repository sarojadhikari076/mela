/**
 * The argument rewriting both scoped clients share (ADR 0003 and ADR 0013): the tenant client
 * adds an organisation to every query, the occasion client a family's function. Each read and
 * write is narrowed by `where`, each create has the scope written into its rows, and anything
 * else is refused, so an operation nobody has thought about never runs unscoped.
 */

/** Narrowed by `where`. Upserts, raw queries and the rest are refused. */
const FILTERED_OPERATIONS: ReadonlySet<string> = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
]);

export type Where = { AND?: unknown } | undefined;

export type ScopeRule = {
  /** Which client is asking, for the error a refused operation throws. */
  client: string;
  /** The column the scope is written in, such as `organizationId`. */
  field: string;
  value: string;
  /**
   * True for the scope's own root, the `Occasion` row whose `id` is the scope: its id is added
   * beside the caller's conditions rather than over them, and it can't be created through the
   * client, since there's no scope until it exists.
   */
  isRoot?: boolean;
  /** More conditions, added beside the caller's own: the tenant client's event scope. */
  narrow?: (where: Where) => object;
  /** Checks a row about to be created: that it is in one of the member's events. */
  checkRow?: (row: object) => void;
};

/** `condition` beside any `AND` the caller wrote, so every one of their conditions still applies. */
export function alongside(where: Where, condition: object): { AND: unknown[] } {
  return { AND: [where?.AND ?? []].flat().concat(condition) };
}

function scopedWhere(where: Where, rule: ScopeRule): object {
  const { field, value, isRoot = false, narrow } = rule;
  const scope = isRoot ? alongside(where, { [field]: value }) : { [field]: value };

  // The root's `AND` already holds the caller's, so narrowing adds to that one.
  const base = { ...where, ...scope };

  return { ...base, ...narrow?.(isRoot ? base : where) };
}

export function scopeArgs(operation: string, args: object, rule: ScopeRule): object {
  const { field, value } = rule;

  if (FILTERED_OPERATIONS.has(operation)) {
    const { where } = args as { where?: Where };

    return { ...args, where: scopedWhere(where, rule) };
  }

  if (operation === 'create' && !rule.isRoot) {
    const { data } = args as { data: object };

    rule.checkRow?.(data);

    return { ...args, data: { ...data, [field]: value } };
  }

  if (operation === 'createManyAndReturn' && !rule.isRoot) {
    const { data } = args as { data: object | object[] };
    const rows = [data].flat();

    rows.forEach((row) => rule.checkRow?.(row));

    return { ...args, data: rows.map((row) => ({ ...row, [field]: value })) };
  }

  // Failing closed: an operation nobody has thought about shouldn't run unscoped.
  throw new Error(`${operation} is not supported on the ${rule.client}`);
}
