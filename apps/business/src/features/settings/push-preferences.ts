import { preferencesQueryOf, useChangePreference as useChange } from '@mela/native/preferences';
import { useTranslations } from 'use-intl';

import { api } from '../../shared/session';

/** The account's own choices, the dashboard's Account › Preferences and Notifications (845, 846). */
export const preferencesQuery = preferencesQueryOf(api);

/** One switch at a time, a push's or an email's, put back with a message if the API refuses it. */
export function useChangePreference() {
  const t = useTranslations('settings.pushes');

  return useChange(api, t('failed'));
}
