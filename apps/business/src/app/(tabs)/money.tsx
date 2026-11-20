import { openURL } from 'expo-linking';
import { useTranslations } from 'use-intl';

import { ComingScreen } from '../../features/coming/coming-screen';
import { DASHBOARD_URL } from '../../lib/config';
import { TabHeader } from '../../shared/tab-header';

/** The venue's money tab, until its slice of M2 lands: the dashboard's page meanwhile. */
export default function MoneyRoute() {
  const t = useTranslations('tabs');

  return (
    <ComingScreen
      header={<TabHeader title={t('money')} />}
      onOpenDashboard={() => {
        void openURL(`${DASHBOARD_URL}/venue/money`);
      }}
      section={t('money')}
    />
  );
}
