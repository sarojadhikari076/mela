import { useTranslations } from 'next-intl';

import type { Claims } from '../../lib/claims';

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
