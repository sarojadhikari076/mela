'use client';

import { toast } from '@heroui/react';
import { attempt, myPreferencesControllerUpdate } from '@mela/api-client';
import type { UpdatePreferences } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

/**
 * Saves one preference the moment it changes, with a "Saved" toast (decision 845): a switch or a
 * choice of one is already a commitment, so a save bar for it would be ceremony. True when it
 * saved; on a failure the toast says why, and the caller puts its control back.
 */
export function useSavePreferences() {
  const t = useTranslations('accountPage.preferences');
  const sayProblem = useProblem();

  return async (change: UpdatePreferences): Promise<boolean> => {
    const result = await attempt(() =>
      myPreferencesControllerUpdate({ client: browserApi, body: change }),
    );

    if (!result.ok) {
      toast.danger(sayProblem(result));
      return false;
    }

    toast.success(t('saved'));
    return true;
  };
}
