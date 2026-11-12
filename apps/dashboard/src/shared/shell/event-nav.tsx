'use client';

import { Plus } from '@gravity-ui/icons';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import {
  eventFromPath,
  eventHref,
  eventNavItems,
  isActive,
  SIDEBAR_EVENT_COOKIE,
} from '../../lib/navigation';
import { shownSidebarEvent, type SidebarEvent } from '../../lib/sidebar-event';
import { useFeatures } from '../plan/plan-provider';
import { useProgressRouter } from '../use-progress-router';

import { EventPicker } from './event-picker';
import { SidebarLink } from './sidebar-link';
import { useSidebar } from './sidebar-state';

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type EventNavProps = {
  events: SidebarEvent[];
  defaultEventId: string | null;
  canEditEvents: boolean;
};

/**
 * One event's pages, always in reach. The picker shows the event in the address, or the one you were
 * last in, so leaving for Orders or Finance doesn't take its navigation away.
 */
export function EventNav({ events, defaultEventId, canEditEvents }: EventNavProps) {
  const t = useTranslations('nav');
  const features = useFeatures();
  const pathname = usePathname();
  const router = useProgressRouter();
  const { isCollapsed, onNavigate } = useSidebar();
  const inAddress = eventFromPath(pathname);
  const [remembered, setRemembered] = useState(defaultEventId);
  // The address names the event by its web address. The cookie remembers it by id, which never changes.
  const selected = shownSidebarEvent(events, {
    slug: inAddress?.slug,
    chosen: remembered,
    fallback: defaultEventId,
  });
  const eventSlug = inAddress?.slug ?? selected?.slug;
  const eventId = selected?.id;
  // An archived event stays reachable by its address, without crowding the list.
  const choices = events.filter(({ id, status }) => status !== 'ARCHIVED' || id === eventId);

  useEffect(() => {
    if (eventId) {
      document.cookie = `${SIDEBAR_EVENT_COOKIE}=${eventId}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
    }
  }, [eventId]);

  function choose(id: string) {
    const event = events.find((candidate) => candidate.id === id);

    if (!event) {
      return;
    }

    setRemembered(id);
    onNavigate?.();
    // Comparing tickets across events means staying on Tickets, not going back to the overview.
    const page = inAddress?.rest.split('/').slice(0, 2).join('/') ?? '';

    router.push(eventHref(event, page));
  }

  if (events.length === 0 && !inAddress) {
    return canEditEvents ? (
      <SidebarLink href="/events/new" icon={Plus} isCurrent={false} label={t('firstEvent')} />
    ) : null;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <EventPicker
        events={choices}
        isCollapsed={isCollapsed}
        selected={selected}
        onChoose={choose}
        {...(canEditEvents && {
          onCreate: () => {
            onNavigate?.();
            router.push('/events/new');
          },
        })}
      />
      {eventSlug && (
        <div className="flex flex-col gap-0.5">
          {eventNavItems(eventSlug, canEditEvents, features).map(({ href, label, icon }, index) => (
            <SidebarLink
              key={href}
              prefetchOnHover
              href={href}
              icon={icon}
              isCurrent={isActive(href, pathname, index === 0)}
              label={
                isCollapsed && selected
                  ? t('eventPage', { event: selected.name, page: t(label) })
                  : t(label)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
