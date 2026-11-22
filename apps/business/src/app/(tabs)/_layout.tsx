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
 * The app's tabs, native on both platforms (doc 23). iOS sizes a tab's symbol itself, so each is a
 * compact glyph (a bag, a wallet, a bubble) rather than a wide one (a banknote, a ticket, a
 * clipboard), which drew larger and heavier than the bar's own proportions (decision 1015). A venue has the palace's day, as the
 * dashboard's venue sections (decision 995); any other organisation has its home alone until its
 * own tabs arrive (M3 to M5). Changing them remounts the tabs, which a switch of organisation
 * does anyway.
 */
export default function TabsLayout() {
  const t = useTranslations('tabs');
  const { organisation, isVenue } = useActiveOrganisation();
  const { sellsTickets, worksIssues, seesMoney } = ticketingTabs(organisation);

  return (
    // On iOS 26 the bar shrinks to its chosen tab as a page scrolls down and comes back as it
    // scrolls up, as Music and News do, so a long list gets the screen (decision 1015).
    <NativeTabs minimizeBehavior="onScrollDown" tintColor={HOUSE_RED}>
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
          md="book"
          sf={{ default: 'book.closed', selected: 'book.closed.fill' }}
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
        <NativeTabs.Trigger.Icon md="shopping_bag" sf={{ default: 'bag', selected: 'bag.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!sellsTickets || isVenue} name="events">
        <NativeTabs.Trigger.Label>{t('events')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="event" sf={{ default: 'calendar', selected: 'calendar' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!worksIssues || isVenue} name="issues">
        <NativeTabs.Trigger.Label>{t('issues')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="forum"
          sf={{ default: 'bubble.left', selected: 'bubble.left.fill' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger hidden={!isVenue && !seesMoney} name="money">
        {/* A palace's takings by cashier, or an organiser's sales and payouts. */}
        <NativeTabs.Trigger.Label>{isVenue ? t('money') : t('finance')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          md="account_balance_wallet"
          sf={{ default: 'wallet.bifold', selected: 'wallet.bifold.fill' }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
