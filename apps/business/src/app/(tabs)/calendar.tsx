import { openURL } from 'expo-linking';
import { useTranslations } from 'use-intl';

import { ComingScreen } from '../../features/coming/coming-screen';
import { DASHBOARD_URL } from '../../lib/config';
import { TabHeader } from '../../shared/tab-header';

/** The venue's calendar tab, until its slice of M2 lands: the dashboard's page meanwhile. */
export default function CalendarRoute() {
  const t = useTranslations('tabs');

  return (
    <ComingScreen
      header={<TabHeader title={t('calendar')} />}
      onOpenDashboard={() => {
        void openURL(`${DASHBOARD_URL}/venue/calendar`);
      }}
      section={t('calendar')}
    />
  );
}
