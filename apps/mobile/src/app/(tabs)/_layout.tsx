import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslations } from 'use-intl';

/** Mela red, what you press (doc 04's house red), for the tab in use. */
const HOUSE_RED = '#e50914';

/**
 * Mela's tabs, native on both platforms (doc 23, decision 1038): Discover first, where the app
 * opens, with the buyer's own ticket on top of it on the night; Tickets; the account; and Search,
 * which iOS 26 sets apart at the bar's end. Functions joins them in B5.
 */
export default function TabsLayout() {
  const t = useTranslations('tabs');

  return (
    <NativeTabs tintColor={HOUSE_RED}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('discover')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="explore" sf={{ default: 'sparkles', selected: 'sparkles' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tickets">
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
      <NativeTabs.Trigger name="search" role="search">
        <NativeTabs.Trigger.Label>{t('search')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="search" sf="magnifyingglass" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
