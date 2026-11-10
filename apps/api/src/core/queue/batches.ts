/**
 * How long one run of a scheduled job may keep working. Measured on the process's own clock, not
 * `Clock`, because it is about time spent, which tests that move `Clock` don't change.
 */
export class TimeBudget {
  private readonly endsAt: number;

  constructor(milliseconds: number) {
    this.endsAt = performance.now() + milliseconds;
  }

  get isSpent(): boolean {
    return performance.now() >= this.endsAt;
  }
}

type Limits = { batchSize: number; budget: TimeBudget };

/**
 * For a sweep whose rows leave its query once handled, such as claimed holds. Runs `takeBatch`
 * again while it comes back full and the budget lasts, so a backlog clears within one run rather
 * than one batch a run. The budget stops a run lasting into the next. Returns how many it took.
 */
export async function drain(
  takeBatch: () => Promise<number>,
  { batchSize, budget }: Limits,
): Promise<number> {
  let total = 0;

  for (;;) {
    const taken = await takeBatch();

    total += taken;

    if (taken < batchSize || budget.isSpent) {
      return total;
    }
  }
}

/** Rows after `after` in id order, at most `limit` of them. */
export type Page = { after: string | undefined; limit: number };

/**
 * For a walk whose rows can stay in its query, such as reminders that failed to send: each page
 * starts after the last one's final id, so a row that stays is passed rather than read again.
 * `readPage` must order by id. Stops at a short page or once the budget is spent.
 */
export async function* byPage<Row extends { id: string }>(
  readPage: (page: Page) => Promise<Row[]>,
  { batchSize, budget }: Limits,
): AsyncGenerator<Row[]> {
  let after: string | undefined;

  for (;;) {
    const page = await readPage({ after, limit: batchSize });

    if (page.length > 0) {
      yield page;
    }

    after = page.at(-1)?.id;

    if (page.length < batchSize || after === undefined || budget.isSpent) {
      return;
    }
  }
}
