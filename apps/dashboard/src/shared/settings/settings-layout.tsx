import type { Route } from 'next';
import type { ReactNode } from 'react';

import { SaveBarSlot } from '../forms/save-bar';
import { NavTabs } from '../nav-tabs';
import { PageHeader } from '../shell/page-header';

export type SettingsNavItem = { href: Route; label: string };

export type SettingsLayoutProps = {
  /** The area's name: "Settings" or "Account settings". Each page names itself under it. */
  title: string;
  /** The sub-navigation's accessible name. */
  label: string;
  items: readonly SettingsNavItem[];
  /** Something the whole area must say first, such as new organiser terms to accept. */
  banner?: ReactNode;
  children: ReactNode;
};

/**
 * One layout for organisation settings and the person's own account (decision 841): the area's
 * title, its pages as the dashboard's one strip of tabs, then the page under it, the same at every
 * width (decision 900). A form page keeps to `max-w-3xl`; a list such as Team takes the width, and
 * the height through `PageFill`, as it would on its own.
 *
 * **One spacing for the header** (decision 901): 8px from the title to the tabs, whose own 40px
 * height already holds 10px over the words, because the two name one place; then 24px from the
 * tabs' hairline to the page, the gap between a page's sections.
 */
export function SettingsLayout({ title, label, items, banner, children }: SettingsLayoutProps) {
  return (
    <div className="flex flex-col gap-2 has-data-page-fill:h-full">
      <PageHeader title={title} />
      <div className="py-2 empty:hidden">{banner}</div>
      <NavTabs label={label} tabs={items} />
      <div className="mt-4 flex min-h-0 min-w-0 flex-col gap-6 has-data-page-fill:flex-1">
        {children}
        {/* A page's save bar, after everything on it (decision 847). */}
        <SaveBarSlot className="max-w-3xl" />
      </div>
    </div>
  );
}
