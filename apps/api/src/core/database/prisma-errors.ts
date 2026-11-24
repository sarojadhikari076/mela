/** Prisma's codes for the constraint failures our code turns into its own errors. */
const UNIQUE_VIOLATION = 'P2002';
const FOREIGN_KEY_VIOLATION = 'P2003';

const codeOf = (error: unknown): unknown =>
  typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

/** A unique index refused the write, such as a slug or code someone else just took. */
export function isUniqueViolation(error: unknown): boolean {
  return codeOf(error) === UNIQUE_VIOLATION;
}

/** A foreign key refused the write, such as a row that points at another tenant's. */
export function isForeignKeyViolation(error: unknown): boolean {
  return codeOf(error) === FOREIGN_KEY_VIOLATION;
}

/**
 * Runs `write` again when a unique index refuses it, up to `attempts` runs in all: for a write
 * that draws a random code or reference, which can very rarely be one already taken. `write` has
 * to draw a fresh one each run. Any other error, and the last refusal, are thrown.
 */
export async function retryOnUniqueViolation<Result>(
  attempts: number,
  write: () => Promise<Result>,
): Promise<Result> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await write();
    } catch (error) {
      if (!isUniqueViolation(error) || attempt >= attempts) {
        throw error;
      }
    }
  }
}

/**
 * Whether a named constraint refused the write. An exclusion or check constraint has no Prisma
 * code of its own, so this looks for the name, which PostgreSQL puts in its message.
 */
export function violatesConstraint(error: unknown, constraint: string): boolean {
  return describes(error, constraint);
}

/**
 * Whether the database stopped waiting for a lock: another transaction held what this one needed
 * for longer than `lock_timeout` (decision 1056), as when two staff take the same hall or fee at
 * once and the first is slow to commit. Nothing was written, so trying again is safe (decision
 * 1072). Postgres says so as SQLSTATE `55P03`, which the adapter carries in its cause or text.
 */
export function isLockTimeout(error: unknown): boolean {
  return describes(error, '55P03') || describes(error, 'lock timeout');
}

/** Whether an error, its causes or its serialised form mention `words`. */
function describes(error: unknown, words: string): boolean {
  const text = (value: unknown): string =>
    value instanceof Error ? `${value.message} ${text(value.cause)}` : '';

  return text(error).includes(words) || JSON.stringify(error ?? null).includes(words);
}
