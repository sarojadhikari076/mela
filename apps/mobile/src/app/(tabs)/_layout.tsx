import { useTabBarLook } from '@mela/native/ui/tab-bar';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslations } from 'use-intl';

import { useFinishPaidCheckouts } from '../../features/checkout/finish-paid';
import { useTicketsKeptOffline } from '../../features/tickets/keep-tickets';

/**
 * Mela's tabs, native on both platforms (doc 23, decisions 1038 and 1043): Discover first, where
 * the app opens, with the buyer's own ticket on top of it on the night; Tickets; a family's
 * Functions; the account; and Search, which iOS 26 sets apart at the bar's end.
 */
export default function TabsLayout() {
  useFinishPaidCheckouts();
  useTicketsKeptOffline();

  const t = useTranslations('tabs');
  const look = useTabBarLook();

  return (
    <NativeTabs {...look}>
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
      <NativeTabs.Trigger name="functions">
        <NativeTabs.Trigger.Label>{t('functions')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="celebration"
          sf={{ default: 'party.popper', selected: 'party.popper.fill' }}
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
