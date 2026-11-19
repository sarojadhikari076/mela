'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { currentEventGroup, eventNavGroups } from '../../lib/navigation';
import { NavTabs } from '../nav-tabs';
import { useFeatures } from '../plan/plan-provider';

import { PageHeader } from './page-header';

export type EventSectionHeaderProps = {
  /** The slug, not the id: the address bar holds the slug, and the current page is read from it. */
  eventSlug: string;
  canEdit: boolean;
  /** Beside the section's title, for the page whose title it is, such as the board's Add category. */
  actions?: ReactNode;
  /** Right after the title's words, such as the board's note on fees. */
  titleAside?: ReactNode;
};

/**
 * A section of an event with several pages (Tickets, People, Event day): its name as the page's
 * `h1`, its pages as tabs 8px under it, and the page 24px under their hairline, as Settings and
 * Finance are (decisions 896 and 901). A sub-page adds an `h2` only where it has actions or words
 * of its own. A section of one page, and the overview, draw nothing here.
 */
export function EventSectionHeader({
  eventSlug,
  canEdit,
  actions,
  titleAside,
}: EventSectionHeaderProps) {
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
    <div className="flex shrink-0 flex-col gap-2">
      <PageHeader actions={actions} status={titleAside} title={t(group.label)} />
      <NavTabs
        label={t('sectionPages', { section: t(group.label) })}
        tabs={group.pages.map(({ href, label, icon }) => ({ href, label: t(label), icon }))}
      />
    </div>
  );
}
