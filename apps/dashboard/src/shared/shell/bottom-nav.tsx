'use client';

import { Ellipsis } from '@gravity-ui/icons';
import type { OrganizationOffers } from '@mela/contracts';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { isItemActive, NAV_GROUPS, type NavItem } from '../../lib/navigation';
import { AppLink } from '../app-link';
import { useOffers } from '../plan/plan-provider';

import { useMenuSheet } from './sidebar-state';

/** The four destinations each kind of organisation reaches most, by address (decision 742). */
const BAR: Record<OrganizationOffers, readonly string[]> = {
  TICKETS: ['/', '/events', '/orders', '/finance'],
  VENUE: ['/', '/venue/calendar', '/venue/bookings', '/venue/money'],
  BOTH: ['/', '/events', '/venue/calendar', '/venue/bookings'],
};

const ITEMS = NAV_GROUPS.flatMap(({ items }) => items);

/** Pages that own the bottom edge themselves. */
const FULL_HEIGHT = /\/preview$/;

const SLOT =
  'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset';

/**
 * What raises a keyboard. A radio, tick box or switch is an `input` too but raises none, and
 * hiding the bar for one moved the page's sticky save bar 56px between a press and its release,
 * so the press missed Save (decision 902).
 */
const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.matches('input:not([type="radio"], [type="checkbox"]), textarea, select'));

/** Hidden while someone types, so the keyboard doesn't lift it over the field. */
function useIsTyping(): boolean {
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      setIsTyping(isEditable(event.target));
    };
    const onBlur = () => {
      setIsTyping(false);
    };

    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);

    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
    };
  }, []);

  return isTyping;
}

type BarLinkProps = { item: NavItem; isCurrent: boolean };

function BarLink({ item, isCurrent }: BarLinkProps) {
  const t = useTranslations('nav');
  const Icon = item.icon;

  return (
    <AppLink
      aria-current={isCurrent ? 'page' : undefined}
      className={`${SLOT} ${isCurrent ? 'font-medium text-foreground before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-full before:bg-accent' : 'text-muted'}`}
      href={item.href}
    >
      <Icon aria-hidden className="size-5" />
      <span className="max-w-full truncate">{t(item.label)}</span>
    </AppLink>
  );
}

/**
 * Below 600px, the four places an organiser goes most and More for the rest, as Material 3's
 * navigation bar does. It sits under the page in the shell's column, so nothing scrolls under it.
 */
export function BottomNav() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const offers = useOffers();
  const { setIsOpen } = useMenuSheet();
  const isTyping = useIsTyping();
  const items = BAR[offers].flatMap((href) => ITEMS.filter((item) => item.href === href));

  if (isTyping || FULL_HEIGHT.test(pathname)) {
    return null;
  }

  return (
    <nav
      aria-label={t('menu')}
      className="flex h-14 shrink-0 border-t border-separator bg-surface pb-[env(safe-area-inset-bottom)] min-[600px]:hidden"
    >
      {items.map((item) => (
        <BarLink key={item.href} isCurrent={isItemActive(item, pathname)} item={item} />
      ))}
      <button
        className={`${SLOT} text-muted`}
        type="button"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        <Ellipsis aria-hidden className="size-5" />
        <span>{t('more')}</span>
      </button>
    </nav>
  );
}
