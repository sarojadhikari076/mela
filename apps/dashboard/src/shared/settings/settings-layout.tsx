import type { ReactNode } from 'react';

import { SaveBarSlot } from '../forms/save-bar';
import { PageHeader } from '../shell/page-header';

import { SettingsNav, type SettingsNavItem } from './settings-nav';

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
 * title, its pages down the side at 840px of room and as scrolling tabs below it, then the page.
 * A form page keeps to `max-w-3xl`; a list such as Team takes the width, and the height through
 * `PageFill`, as it would on its own.
 */
export function SettingsLayout({ title, label, items, banner, children }: SettingsLayoutProps) {
  return (
    <div className="@container/settings flex flex-col gap-6 has-data-page-fill:h-full">
      <PageHeader title={title} />
      {banner}
      <div className="flex min-h-0 flex-col gap-6 has-data-page-fill:flex-1 @min-[52.5rem]/settings:flex-row @min-[52.5rem]/settings:gap-10">
        <SettingsNav items={items} label={label} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-6">
          {children}
          {/* A page's save bar, after everything on it (decision 847). */}
          <SaveBarSlot className="max-w-3xl" />
        </div>
      </div>
    </div>
  );
}
