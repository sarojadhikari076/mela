import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { PHONE } from './phone';
import { pushPermissionQuery, useAskForPushes } from './push';

/** The push offer, once answered, isn't made again on this phone. */
const OFFERED = 'push-offered';

/** What the last install chose, cleared on a first launch (decision 994). */
export const PUSH_SETTINGS = [OFFERED] as const;

/**
 * Today's offer (decision 1001): made once on a phone not yet asked, and only after the app lock's
 * offer is answered, so a new phone never shows two at once.
 */
export function usePushOffer(isLockOfferShown: boolean) {
  const permission = useQuery(pushPermissionQuery).data;
  const ask = useAskForPushes();
  const [isAnswered, setIsAnswered] = useState(() => PHONE.read(OFFERED) === 'yes');
  const answer = () => {
    PHONE.write(OFFERED, 'yes');
    setIsAnswered(true);
  };

  return {
    isShown: !isLockOfferShown && !isAnswered && permission === 'undetermined',
    turnOn: () => {
      answer();
      void ask();
    },
    dismiss: answer,
  };
}
