import { ArrowRight } from '@gravity-ui/icons';
import { Heading } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { Link } from '../../i18n/navigation';
import type { Claims } from '../../lib/claims';

import { Container } from './layout';
import { CardGrid } from './sections';

export type OnTheWayProps = { claims: Claims };

/**
 * What's built or planned but not live, each card marked Coming soon (decision 780). A card leaves
 * this list as soon as production can do it, so an organiser is never promised a date.
 */
export function OnTheWay({ claims }: OnTheWayProps) {
  const t = useTranslations('marketing.organisers.next');
  const common = useTranslations('marketing.common');
  const keys = [
    ...(claims.wallets ? [] : (['wallets'] as const)),
    ...(claims.payoutsInNpr ? [] : (['payouts'] as const)),
    ...(claims.smsCountries.length > 0 ? [] : (['sms'] as const)),
    'qr',
    'plans',
    'seating',
  ] as const;

  return (
    <CardGrid
      cards={keys.map((key) => ({
        title: t(`${key}.title`),
        text: t(`${key}.text`),
        tag: common('comingSoon'),
      }))}
      columns={3}
      eyebrow={t('eyebrow')}
      id="next-title"
      lead={t('lead')}
      title={t('title')}
    />
  );
}

/** A line pointing a palace or hall owner to their own page (decision 785). */
export function PalaceBand() {
  const t = useTranslations('marketing.organisers.palaces');

  return (
    <section aria-labelledby="palaces-band" className="border-b border-separator">
      <Container className="py-10">
        {/* One row that wraps only when the two don't fit (decision 883). */}
        <div className="reveal flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-separator p-6">
          <Heading
            level={2}
            className="min-w-0 grow basis-48 text-xl font-semibold text-balance plain-heading"
            id="palaces-band"
          >
            {t('title')}
          </Heading>
          <Link
            className="inline-flex min-h-11 shrink-0 items-center gap-2 font-medium whitespace-nowrap text-foreground text-link"
            href="/palaces"
          >
            {t('link')}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
