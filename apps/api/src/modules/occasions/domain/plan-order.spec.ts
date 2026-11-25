import type { PlanTask } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { byWhatIsNext, dueOf, missingTemplateTasks } from './plan-order.js';

const task = (id: string, due: string | null, doneAt: string | null = null): PlanTask => ({
  id,
  key: null,
  title: id,
  due,
  daysBefore: null,
  assignee: null,
  doneAt,
});

describe('the plan (K1.5)', () => {
  it('times a template task from the day, and a date the family set wins', () => {
    expect(dueOf({ dueOn: null, daysBefore: 90 }, '2027-03-01')).toBe('2026-12-01');
    expect(dueOf({ dueOn: '2026-12-15', daysBefore: 90 }, '2027-03-01')).toBe('2026-12-15');
    expect(dueOf({ dueOn: null, daysBefore: 90 }, null)).toBeNull();
  });

  it('suggests only the template tasks a plan doesn’t have', () => {
    const missing = missingTemplateTasks('PUJA', new Set(['BOOK_PANDIT', 'BOOK_CATERING']));

    expect(missing.map(({ key }) => key)).toEqual(['BUY_PUJA_ITEMS', 'INVITE_GUESTS']);
  });

  it('puts what is due soonest first, undated after, and done last', () => {
    const order = [
      task('done earlier', '2026-12-01', '2026-11-20T10:00:00.000Z'),
      task('undated', null),
      task('later', '2027-01-10'),
      task('done later', '2026-12-02', '2026-11-24T10:00:00.000Z'),
      task('sooner', '2026-12-05'),
    ].toSorted(byWhatIsNext);

    expect(order.map(({ id }) => id)).toEqual([
      'sooner',
      'later',
      'undated',
      'done later',
      'done earlier',
    ]);
  });
});
