import { Prisma } from '@mela/db';

/**
 * The one definition of what a buyer may find, for every statement in this module, which joins
 * `event` as `e` and `organization` as `org`. Published, asked to be listed by its organiser and
 * approved by staff (decisions 274 and 307), not taken down, from an organisation that isn't
 * suspended (decision 272). The first four are exactly `event_listed_idx`'s predicate, so the
 * planner can use that index; change one and change the other.
 *
 * `discovery.test.ts` proves each part against every list, search and page that uses it.
 */
export const LISTED = Prisma.sql`
  e.status = 'PUBLISHED' AND e.is_listed AND e.discovery = 'APPROVED' AND e.taken_down_at IS NULL
  AND org.suspended_at IS NULL`;

/** Still to end: an event with a date that hasn't finished. */
export const upcoming = (now: Date) => Prisma.sql`
  EXISTS (SELECT 1 FROM occurrence u WHERE u.event_id = e.id AND u.ends_at > ${now})`;

/** How many listed events still to come match `where`, for a city, artist, venue or organiser. */
export const upcomingCount = (now: Date, where: Prisma.Sql) => Prisma.sql`(
  SELECT count(*)::int FROM event e JOIN organization org ON org.id = e.organization_id
  WHERE ${LISTED} AND ${upcoming(now)} AND ${where})`;

/**
 * Whether any listed event still to come matches `where`: the first one found answers, where
 * `upcomingCount` counts every one (CAT-01, decision 1062).
 */
export const hasUpcoming = (now: Date, where: Prisma.Sql) => Prisma.sql`EXISTS (
  SELECT 1 FROM event e JOIN organization org ON org.id = e.organization_id
  WHERE ${LISTED} AND ${upcoming(now)} AND ${where})`;

/** Whether anything listed, past or future, matches `where`: a page exists only once it has. */
export const everListed = (where: Prisma.Sql) => Prisma.sql`EXISTS (
  SELECT 1 FROM event e JOIN organization org ON org.id = e.organization_id
  WHERE ${LISTED} AND ${where})`;
