import type { EventView, PoolView, TicketSalesState, TicketTypeView } from '@mela/contracts';
import { formatDateTime } from '@mela/i18n';
import type { useTranslations } from 'next-intl';

/** The `countdown` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type CountdownWords = ReturnType<typeof useTranslations<'countdown'>>;

const DAY_MS = 24 * 60 * 60 * 1_000;
const COMING_UP_LIMIT = 5;

export type CapacityRow = {
  id: string;
  name: string;
  capacity: number;
  sold: number;
  held: number;
  left: number;
};

export type SalesStateCount = { state: TicketSalesState; count: number };

export type Milestone = { id: string; at: string; title: string; detail: string };

/** Selling now first, then what needs a decision, then what comes later. */
const STATE_ORDER: readonly TicketSalesState[] = [
  'ON_SALE',
  'SOLD_OUT',
  'PAUSED',
  'SCHEDULED',
  'WAITING_FOR_RELEASE',
  'READY',
  'ENDED',
  'DRAFT',
];

/**
 * A ticket's `stock` describes its tightest pool, not the ticket, so tickets sharing a pool report
 * the same numbers and adding them up counts sales twice. Pools are the only safe totals. A ticket
 * only has a limit of its own to report when the event has no shared pools.
 */
export function capacityRows(pools: PoolView[], tickets: TicketTypeView[]): CapacityRow[] {
  const rows =
    pools.length > 0
      ? pools.map(({ id, name, capacity, sold, held }) => ({ id, name, capacity, sold, held }))
      : tickets.map(({ id, name, stock: { capacity, sold, held } }) => ({
          id,
          name,
          capacity,
          sold,
          held,
        }));

  return rows
    .filter(({ capacity }) => capacity > 0)
    .map((row) => ({ ...row, left: Math.max(row.capacity - row.sold - row.held, 0) }))
    .sort((first, second) => second.capacity - first.capacity);
}

/** The event's biggest limit, or every ticket's own limit added up, which can't overlap. */
export function headlineCapacity(rows: CapacityRow[], hasPools: boolean): CapacityRow | null {
  const [largest] = rows;

  if (!largest || hasPools) {
    return largest ?? null;
  }

  return rows.reduce(
    (total, { capacity, sold, held, left }) => ({
      ...total,
      capacity: total.capacity + capacity,
      sold: total.sold + sold,
      held: total.held + held,
      left: total.left + left,
    }),
    { id: 'all', name: 'All tickets', capacity: 0, sold: 0, held: 0, left: 0 },
  );
}

export function countSalesStates(tickets: TicketTypeView[]): SalesStateCount[] {
  return STATE_ORDER.map((state) => ({
    state,
    count: tickets.filter(({ salesState }) => salesState === state).length,
  })).filter(({ count }) => count > 0);
}

/** Server components render once per request, so one reading of the clock stays consistent. */
export const requestTime = (): number => Date.now();

/** Whole days, rounded up, so the last afternoon still reads "1 day". */
export function describeCountdown(
  { startsAt, endsAt }: Pick<EventView, 'startsAt' | 'endsAt'>,
  now: number,
  t: CountdownWords,
) {
  const start = Date.parse(startsAt);

  if (now >= Date.parse(endsAt)) {
    return { label: t('finished'), value: t('ended') };
  }

  if (now >= start) {
    return { label: t('happening'), value: t('now') };
  }

  const days = Math.ceil((start - now) / DAY_MS);

  return { label: t('startsIn'), value: t('days', { count: days }) };
}

/** What happens next without anyone acting. Undated releases depend on sales, so they're left out. */
export function comingUp(event: EventView, tickets: TicketTypeView[], now: number): Milestone[] {
  const dated = tickets.flatMap(({ id, name, salesState, salesStartsAt, salesEndsAt }) => [
    ...(salesState === 'SCHEDULED' && salesStartsAt
      ? [{ id: `${id}-start`, at: salesStartsAt, title: name, detail: 'Goes on sale' }]
      : []),
    ...(salesState === 'ON_SALE' && salesEndsAt
      ? [{ id: `${id}-end`, at: salesEndsAt, title: name, detail: 'Sales end' }]
      : []),
  ]);
  const start = {
    id: 'event-start',
    at: event.startsAt,
    title: event.name,
    detail: 'Event starts',
  };

  return [...dated, start]
    .filter(({ at }) => Date.parse(at) > now)
    .sort((first, second) => Date.parse(first.at) - Date.parse(second.at))
    .slice(0, COMING_UP_LIMIT)
    .map((milestone) => ({
      ...milestone,
      at: formatDateTime(milestone.at, { timeZone: event.timezone }),
    }));
}
