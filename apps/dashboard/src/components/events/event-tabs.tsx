'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { currentHref, eventNavGroups, isItemActive } from '../../lib/navigation';
import { NavTabs } from '../../shared/nav-tabs';
import { useFeatures } from '../../shared/plan/plan-provider';

export type EventTabsProps = {
  /** The slug, not the id: the address bar holds the slug, and the current tab is read from it. */
  eventSlug: string;
  canEdit: boolean;
};

/**
 * An event's pages as six tabs under its header, and the current tab's pages as a second row
 * when it has more than one (decision 743). The same at every width.
 */
export function EventTabs({ eventSlug, canEdit }: EventTabsProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const groups = eventNavGroups({ slug: eventSlug, canEdit, features: useFeatures() });
  // The overview matches only itself, so Preview, which has no tab, marks none.
  const page = currentHref(
    groups.flatMap(({ pages }) =>
      pages.filter((item) => isItemActive(item, pathname)).map(({ href }) => href),
    ),
    pathname,
  );
  const group = groups.find(({ pages }) => pages.some(({ href }) => href === page));

  return (
    <div className="flex flex-col gap-4">
      <NavTabs
        label={t('eventPages')}
        tabs={groups.map(({ label, href }) => ({
          href,
          label: t(label),
          isCurrent: group?.href === href,
        }))}
      />
      {group && group.pages.length > 1 && (
        <NavTabs
          label={t('sectionPages', { section: t(group.label) })}
          tabs={group.pages.map(({ href, label, icon }) => ({ href, label: t(label), icon }))}
          variant="track"
        />
      )}
    </div>
  );
}
