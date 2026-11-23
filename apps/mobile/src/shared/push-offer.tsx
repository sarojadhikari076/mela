import { usePushOffer } from '@mela/native/push';
import { Notice } from '@mela/native/ui/notice';
import { useTranslations } from 'use-intl';

import { PHONE } from './phone';

type PushOfferProps = {
  /** Whether now is a moment pushes are of use, such as an account with tickets. */
  isWanted: boolean;
};

/**
 * Pushes, offered once on a phone not yet asked (decision 1050), at a moment they're plainly of
 * use: over the account's tickets once it has some. It says what they are, and that a lock screen
 * shows no codes or amounts, before iOS asks; turned down, it isn't made again.
 */
export function PushOffer({ isWanted }: PushOfferProps) {
  const t = useTranslations('push');
  const offer = usePushOffer(PHONE, !isWanted);

  if (!offer.isShown) {
    return null;
  }

  return (
    <Notice
      action={{ label: t('turnOn'), onPress: offer.turnOn }}
      description={t('offerLead')}
      dismiss={{ label: t('notNow'), onPress: offer.dismiss }}
      icon="bell"
      title={t('offer')}
      tone="accent"
    />
  );
}
