import { includesLine, roleCan } from '@mela/contracts';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslations } from 'use-intl';

import { useActiveOrganisation } from '../../shared/organisations';

/** Mela red, what you press (doc 04's house red), for the tab in use. */
const HOUSE_RED = '#e50914';

type Membership = ReturnType<typeof useActiveOrganisation>['organisation'];

/**
 * Which of a ticketing organisation's tabs the role reads (M5): its orders; its issues, door staff
 * among those who work them; and its money, for the roles that see payouts (decision 1014).
 */
function ticketingTabs(organisation: Membership) {
  const sells = organisation !== null && includesLine(organisation.offers, 'tickets');
  const can = (subject: 'Order' | 'Issue' | 'PayoutAccount') =>
    sells && roleCan(organisation.role, 'read', subject);

  return { sellsTickets: can('Order'), worksIssues: can('Issue'), seesMoney: can('PayoutAccount') };
}

/**
 * The app's tabs, native on both platforms (doc 23). A venue has the palace's day, as the
 * dashboard's venue sections (decision 995); any other organisation has its home alone until its
 * own tabs arrive (M3 to M5). Changing them remounts the tabs, which a switch of organisation
 * does anyway.
 */
export default function TabsLayout() {
  const t = useTranslations('tabs');
  const { organisation, isVenue } = useActiveOrganisation();
  const { sellsTickets, worksIssues, seesMoney } = ticketingTabs(organisation);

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
      <NativeTabs.Trigger hidden={!isVenue && !seesMoney} name="money">
        {/* A palace's takings by cashier, or an organiser's sales and payouts. */}
        <NativeTabs.Trigger.Label>{isVenue ? t('money') : t('finance')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="payments"
          sf={{ default: 'banknote', selected: 'banknote.fill' }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
