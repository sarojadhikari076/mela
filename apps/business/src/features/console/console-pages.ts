import type { PlatformAttentionKind } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';
import type { Href } from 'expo-router';

/** The console's pages the app has, by the dashboard's `/platform` page each stands for. */
const PAGES = {
  events: { title: 'Events', icon: 'event', href: '/console-events' },
  discovery: { title: 'Discovery', icon: 'star', href: '/console-discovery' },
  payouts: { title: 'Payouts', icon: 'payout', href: '/console-payouts' },
  refunds: { title: 'Refunds to send', icon: 'refund', href: '/console-refunds' },
  checks: { title: 'Organiser checks', icon: 'shield', href: '/console-checks' },
  complaints: { title: 'Complaints', icon: 'message', href: '/console-complaints' },
  doorFees: { title: 'Door fees', icon: 'card', href: '/console-door-fees' },
  orders: { title: 'Orders', icon: 'orders', href: '/console-orders' },
  organisations: { title: 'Organisations', icon: 'organisations', href: '/console-organisations' },
  people: { title: 'People', icon: 'team', href: '/console-people' },
  notices: { title: 'Notices', icon: 'megaphone', href: '/console-notices' },
  saait: { title: 'Saait dates', icon: 'sparkles', href: '/console-saait' },
  settings: { title: 'Settings', icon: 'settings', href: '/console-settings' },
  log: { title: 'Platform log', icon: 'history', href: '/console-log' },
  system: { title: 'System', icon: 'server', href: '/console-system' },
} as const satisfies Record<string, { title: string; icon: IconName; href: Href }>;

export type ConsolePageId = keyof typeof PAGES;

export type ConsolePage = (typeof PAGES)[ConsolePageId] & { id: ConsolePageId };

/** The dashboard's sidebar, section by section, with the pages built so far (decision 1029). */
const GROUPS: readonly { title: string; pages: readonly string[] }[] = [
  { title: 'Review', pages: ['events', 'discovery', 'checks', 'complaints'] },
  { title: 'Money', pages: ['payouts', 'refunds', 'doorFees', 'orders'] },
  { title: 'Directory', pages: ['organisations', 'people'] },
  { title: 'Platform', pages: ['notices', 'saait', 'settings', 'log', 'system'] },
];

const isBuilt = (id: string): id is ConsolePageId => id in PAGES;

/** Each section with the pages the app has, leaving out a section with none yet. */
export function consoleGroups(): { title: string; pages: ConsolePage[] }[] {
  return GROUPS.map(({ title, pages }) => ({
    title,
    pages: pages.filter(isBuilt).map((id) => ({ ...PAGES[id], id })),
  })).filter(({ pages }) => pages.length > 0);
}

/** Where each thing that needs someone is dealt with, as the dashboard's overview links it. */
const ATTENTION_PAGES: Record<PlatformAttentionKind, string> = {
  DISCOVERY_PENDING: 'events',
  PAYOUTS_ACTION_NEEDED: 'organisations',
  URGENT_ISSUES: 'organisations',
  REFUNDS_FAILED: 'orders',
  OUTBOX_BACKLOG: 'system',
  WORKER_STOPPED: 'system',
};

/** The page an attention item opens, or null where the app hasn't it yet. */
export function attentionHref(kind: PlatformAttentionKind): Href | null {
  const id = ATTENTION_PAGES[kind];

  return isBuilt(id) ? PAGES[id].href : null;
}
