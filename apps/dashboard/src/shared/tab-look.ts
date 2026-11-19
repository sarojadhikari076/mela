import { tabsVariants } from '@heroui/react';

/**
 * **Every set of tabs in the dashboard is one strip, stacked over what it opens** (decision 900):
 * HeroUI's secondary tabs, the current one marked by the accent's 2px line on a hairline, at every
 * width. HeroUI's `Tabs` take it through `variant="secondary"`, and `NavTabs`' links take the same
 * classes from `tabsVariants`, so a row of pages and a form's panels can't drift apart.
 *
 * Two things are ours. A tab has no side padding and the strip a 24px gap between tabs, so the
 * first tab's words start on the column's edge, under the page's title and over its cards; HeroUI
 * pads each tab 16px, which sets the whole strip in from everything around it. And a tab is 40px
 * tall, the height of a button on a phone, where HeroUI's is 32.
 */
const slots = tabsVariants({ variant: 'secondary', align: 'start' });

export const TAB_SLOTS = {
  root: slots.base(),
  container: slots.tabListContainer(),
  list: slots.tabList(),
  tab: slots.tab(),
  indicator: slots.tabIndicator(),
} as const;

/** What the strip adds to HeroUI's list and tab. */
export const TAB_STRIP = {
  list: 'gap-6',
  tab: 'h-10 w-auto shrink-0 gap-1.5 px-0 whitespace-nowrap',
} as const;

/**
 * A strip and what it switches: 24px from the hairline to the content, the gap between a page's
 * sections. HeroUI's root gap, panel margin and panel padding would add up to 40px.
 */
export const TABS_ROOT = 'w-full gap-6';
export const TAB_PANEL = 'mt-0 p-0';
