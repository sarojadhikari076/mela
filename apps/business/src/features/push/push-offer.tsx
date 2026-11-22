import { useTranslations } from 'use-intl';

import { OfferCard } from '../../shared/offer-card';

export type PushOfferProps = {
  onTurnOn: () => void;
  onDismiss: () => void;
};

/**
 * Pushes, offered once on a phone that hasn't been asked (decision 1001), saying what they are
 * before iOS asks, and that a lock screen shows no amounts or numbers.
 */
export function PushOffer({ onTurnOn, onDismiss }: PushOfferProps) {
  const t = useTranslations('push');

  return (
    <OfferCard
      icon="bell"
      lead={t('offerLead')}
      notNow={t('notNow')}
      onDismiss={onDismiss}
      onTurnOn={onTurnOn}
      title={t('offer')}
      turnOn={t('turnOn')}
    />
  );
}
