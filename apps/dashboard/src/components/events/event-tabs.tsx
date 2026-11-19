'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { currentEventGroup, eventNavGroups } from '../../lib/navigation';
import { NavTabs } from '../../shared/nav-tabs';
import { useFeatures } from '../../shared/plan/plan-provider';

export type EventSectionTabsProps = {
  /** The slug, not the id: the address bar holds the slug, and the current page is read from it. */
  eventSlug: string;
  canEdit: boolean;
  className?: string;
};

/**
 * The pages of the event's section the page is in, as a track at the top of its column, where it
 * stays put while the page under it changes (decision 890). The sidebar holds the sections, so a
 * section of one page, and the overview, show nothing here.
 */
export function EventSectionTabs({ eventSlug, canEdit, className }: EventSectionTabsProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const group = currentEventGroup(
    eventNavGroups({ slug: eventSlug, canEdit, features: useFeatures() }),
    pathname,
  );

  if (!group || group.pages.length < 2) {
    return null;
  }

  return (
    <NavTabs
      className={className}
      label={t('sectionPages', { section: t(group.label) })}
      tabs={group.pages.map(({ href, label, icon }) => ({ href, label: t(label), icon }))}
      variant="track"
    />
  );
}
