import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import type { PublicEvent } from '@mela/contracts';
import { getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { getOrganizer } from '../../lib/discovery';
import { OrganiserAvatar } from '../discovery/organiser-avatar';

export type OrganiserCardProps = { event: PublicEvent };

/**
 * Who is putting the event on, with the way to everything else of theirs (decision 791). Their
 * logo and count come from their own page; the card still names them when that can't be read.
 */
export async function OrganiserCard({ event }: OrganiserCardProps) {
  const [t, organiser] = await Promise.all([
    getTranslations('event'),
    getOrganizer(event.organiserSlug).catch(() => null),
  ]);

  return (
    <section
      aria-labelledby="organiser-heading"
      className="flex flex-col gap-4 rounded-xl border border-separator p-5"
    >
      <Heading className="text-xl" id="organiser-heading" level={2}>
        {t('organiser')}
      </Heading>
      <div className="flex items-center gap-4">
        <OrganiserAvatar logoUrl={organiser?.logoUrl ?? null} name={event.organiserName} />
        <div className="flex min-w-0 flex-col">
          <Paragraph className="truncate font-semibold">{event.organiserName}</Paragraph>
          {organiser && organiser.upcomingCount > 0 && (
            <Paragraph size="sm" className="text-muted">
              {t('organiserUpcoming', { count: organiser.upcomingCount })}
            </Paragraph>
          )}
        </div>
      </div>
      {organiser && (
        <Link
          className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}
          href={`/o/${event.organiserSlug}`}
        >
          {t('seeAllEvents')}
        </Link>
      )}
    </section>
  );
}
