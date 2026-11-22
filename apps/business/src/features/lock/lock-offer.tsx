import { useTranslations } from 'use-intl';

import { OfferCard } from '../../shared/offer-card';

export type LockOfferProps = {
  methodName: string;
  onTurnOn: () => void;
  onDismiss: () => void;
};

/** The app lock, offered once after the first sign-in on a phone (decision 981). */
export function LockOffer({ methodName, onTurnOn, onDismiss }: LockOfferProps) {
  const t = useTranslations('lock');

  return (
    <OfferCard
      icon="faceId"
      lead={t('offerLead')}
      notNow={t('notNow')}
      onDismiss={onDismiss}
      onTurnOn={onTurnOn}
      title={t('offer', { method: methodName })}
      turnOn={t('turnOn')}
    />
  );
}
