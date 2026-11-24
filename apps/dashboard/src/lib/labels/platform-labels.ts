import {
  ArrowUturnCcwLeft,
  Briefcase,
  Calendar,
  ClockArrowRotateLeft,
  CreditCard,
  Comments,
  Gear,
  House,
  Megaphone,
  Persons,
  Receipt,
  Server,
  Shapes4,
  ShieldCheck,
  Sparkles,
  Wallet,
  Star,
} from '@gravity-ui/icons';
import { PLATFORM_ATTENTION_KINDS, type PlatformAttentionKind } from '@mela/contracts';
import { ATTENTION_LABELS } from '@mela/i18n';
import type { Route } from 'next';

import type { NavIcon } from '../navigation';

type PlatformLink = { href: Route; label: string; icon: NavIcon; isExact?: boolean };

/** The console's sections in four groups, as HeroUI Pro's grouped sidebar does (decision 744). */
export const PLATFORM_NAV: { label: string | null; items: PlatformLink[] }[] = [
  { label: null, items: [{ href: '/platform', label: 'Overview', icon: House, isExact: true }] },
  {
    label: 'Review',
    items: [
      { href: '/platform/events', label: 'Events', icon: Calendar },
      { href: '/platform/discovery', label: 'Discovery', icon: Star },
      { href: '/platform/checks', label: 'Organiser checks', icon: ShieldCheck },
      { href: '/platform/complaints', label: 'Complaints', icon: Comments },
    ],
  },
  {
    label: 'Money',
    items: [
      { href: '/platform/payouts', label: 'Payouts', icon: Wallet },
      { href: '/platform/refunds', label: 'Refunds to send', icon: ArrowUturnCcwLeft },
      { href: '/platform/door-fees', label: 'Door fees', icon: CreditCard },
      { href: '/platform/orders', label: 'Orders', icon: Receipt },
    ],
  },
  {
    label: 'Directory',
    items: [
      { href: '/platform/organizations', label: 'Organisations', icon: Briefcase },
      { href: '/platform/users', label: 'People', icon: Persons },
      { href: '/platform/vendors', label: 'Vendor waitlist', icon: Shapes4 },
    ],
  },
  {
    label: 'Platform',
    items: [
      { href: '/platform/announcements', label: 'Notices', icon: Megaphone },
      { href: '/platform/saait', label: 'Saait dates', icon: Sparkles },
      { href: '/platform/settings', label: 'Settings', icon: Gear },
      { href: '/platform/audit-log', label: 'Platform log', icon: ClockArrowRotateLeft },
      { href: '/platform/system', label: 'System', icon: Server },
    ],
  },
];

/** The console's words live in `@mela/i18n`, shared with Mela Business (decision 1029). */
export {
  CHECK_DOCUMENT_LABELS,
  CHECK_STATUS_LABELS,
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_STATUS_LABELS,
  describeBytes,
  describeDuration,
  DISCOVERY_LABELS,
  PAYMENT_PROVIDER_LABELS,
  PAYOUT_LABELS,
  PAYOUT_STATUS_LABELS,
  PLATFORM_ACTION_LABELS,
  SAAIT_KIND_LABELS,
  VENDOR_AREA_LABELS,
  VENDOR_CATEGORY_LABELS,
} from '@mela/i18n';

/** Where each of the front page's attention lines goes; the words are shared (decision 1029). */
const ATTENTION_HREFS: Record<PlatformAttentionKind, Route> = {
  WORKER_STOPPED: '/platform/system',
  URGENT_ISSUES: '/platform/organizations',
  REFUNDS_FAILED: '/platform/orders?status=PARTIALLY_REFUNDED',
  OUTBOX_BACKLOG: '/platform/system',
  DISCOVERY_PENDING: '/platform/events?discovery=PENDING',
  PAYOUTS_ACTION_NEEDED: '/platform/organizations',
};

export const ATTENTION = Object.fromEntries(
  PLATFORM_ATTENTION_KINDS.map((kind) => [
    kind,
    { label: ATTENTION_LABELS[kind], href: ATTENTION_HREFS[kind] },
  ]),
) as Record<PlatformAttentionKind, { label: (count: number) => string; href: Route }>;
