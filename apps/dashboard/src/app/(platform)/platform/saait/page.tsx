import { SAAIT_FIRST_YEAR, SAAIT_LAST_YEAR } from '@mela/contracts';
import { bikramSambatOfDate, NEPAL_TIME_ZONE } from '@mela/i18n';
import type { Metadata } from 'next';

import { SaaitBoard } from '../../../../components/platform/saait-board';
import { getSaaitYear } from '../../../../lib/server/platform';
import { getCurrentUser } from '../../../../lib/server/session';
import { ButtonLink } from '../../../../shared/button-link';
import { Panel } from '../../../../shared/panel';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Saait dates · Platform · Mela' };

/** Today's date in Nepal, `YYYY-MM-DD`, which Canada's English writes in that order. */
const TODAY_IN_NEPAL = new Intl.DateTimeFormat('en-CA', { timeZone: NEPAL_TIME_ZONE });

const inRange = (year: number) => year >= SAAIT_FIRST_YEAR && year <= SAAIT_LAST_YEAR;

/** The Bikram Sambat year asked for, or the one it is in Nepal now. */
function yearFrom(asked: string | undefined): number {
  const year = Number(asked);

  if (Number.isInteger(year) && inRange(year)) {
    return year;
  }

  const now = bikramSambatOfDate(TODAY_IN_NEPAL.format(new Date()))?.year ?? SAAIT_FIRST_YEAR;

  return Math.min(Math.max(now, SAAIT_FIRST_YEAR), SAAIT_LAST_YEAR);
}

export type PlatformSaaitPageProps = { searchParams: Promise<{ year?: string }> };

/** Mela's saait dates a Bikram Sambat year at a time, which every venue reads (decision 676). */
export default async function PlatformSaaitPage({ searchParams }: PlatformSaaitPageProps) {
  const year = yearFrom((await searchParams).year);
  const [list, user] = await Promise.all([getSaaitYear(year), getCurrentUser()]);
  // The years with dates, the one open, and the next one to enter.
  const next = Math.max(year, ...list.years) + 1;
  const years = [...new Set([...list.years, year, ...(inRange(next) ? [next] : [])])].sort(
    (first, second) => first - second,
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description="The days the patro names as auspicious, which palaces sell first. Enter each Bikram Sambat year once from the published patro; every venue's calendar reads the same list."
        title="Saait dates"
      />
      <nav aria-label="Years" className="flex flex-wrap gap-2">
        {years.map((each) => (
          <ButtonLink
            key={each}
            href={`/platform/saait?year=${String(each)}`}
            variant={each === year ? 'primary' : 'secondary'}
          >
            BS {each}
          </ButtonLink>
        ))}
      </nav>
      <Panel title={`BS ${String(year)}`}>
        <SaaitBoard dates={list.dates} isAdmin={user?.platformRole === 'ADMIN'} year={year} />
      </Panel>
    </div>
  );
}
