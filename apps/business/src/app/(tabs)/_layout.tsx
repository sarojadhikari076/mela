import { includesLine, roleCan } from '@mela/contracts';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslations } from 'use-intl';

import { useActiveOrganisation } from '../../shared/organisations';

/** Mela red, what you press (doc 04's house red), for the tab in use. */
const HOUSE_RED = '#e50914';

/**
 * The app's tabs, native on both platforms (doc 23). A venue has the palace's day, as the
 * dashboard's venue sections (decision 995); any other organisation has its home alone until its
 * own tabs arrive (M3 to M5). Changing them remounts the tabs, which a switch of organisation
 * does anyway.
 */
export default function TabsLayout() {
  const t = useTranslations('tabs');
  const { organisation, isVenue } = useActiveOrganisation();
  // An organisation that sells tickets has its orders, for the roles that read them (M5).
  const sellsTickets =
    organisation !== null &&
    includesLine(organisation.offers, 'tickets') &&
    roleCan(organisation.role, 'read', 'Order');
  // And its issues, for the roles that work them, door staff among them (M5).
  const worksIssues =
    organisation !== null &&
    includesLine(organisation.offers, 'tickets') &&
    roleCan(organisation.role, 'read', 'Issue');

  return (
    <NativeTabs tintColor={HOUSE_RED}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{isVenue ? t('today') : t('home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md={isVenue ? 'today' : 'home'}
          sf={
            isVenue
              ? { default: 'sun.max', selected: 'sun.max.fill' }
              : { default: 'house', selected: 'house.fill' }
          }
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!isVenue} name="calendar">
        <NativeTabs.Trigger.Label>{t('calendar')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="calendar_month" sf="calendar" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!isVenue} name="bookings">
        <NativeTabs.Trigger.Label>{t('bookings')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="list_alt"
          sf={{ default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!isVenue} name="functions">
        <NativeTabs.Trigger.Label>{t('functions')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="celebration"
          sf={{ default: 'party.popper', selected: 'party.popper.fill' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!sellsTickets || isVenue} name="orders">
        <NativeTabs.Trigger.Label>{t('orders')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="receipt_long"
          sf={{ default: 'list.clipboard', selected: 'list.clipboard.fill' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!sellsTickets || isVenue} name="events">
        <NativeTabs.Trigger.Label>{t('events')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="event" sf={{ default: 'ticket', selected: 'ticket.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!worksIssues || isVenue} name="issues">
        <NativeTabs.Trigger.Label>{t('issues')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="support_agent"
          sf={{ default: 'tray', selected: 'tray.fill' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!isVenue} name="money">
        <NativeTabs.Trigger.Label>{t('money')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="payments"
          sf={{ default: 'banknote', selected: 'banknote.fill' }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
