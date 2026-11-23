import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslations } from 'use-intl';

/** Mela red, what you press (doc 04's house red), for the tab in use. */
const HOUSE_RED = '#e50914';

/**
 * Mela's tabs, native on both platforms (doc 23): Tickets first, as the reason most people open
 * the app is to show one at a door; then the account. Discover and Functions join them (B3, B5).
 */
export default function TabsLayout() {
  const t = useTranslations('tabs');

  return (
    <NativeTabs tintColor={HOUSE_RED}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('tickets')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="confirmation_number"
          sf={{ default: 'ticket', selected: 'ticket.fill' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>{t('account')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="account_circle"
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
