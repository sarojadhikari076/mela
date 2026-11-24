import { Briefcase, Calendar, House, Smartphone, Tag, Ticket, Wallet } from '@gravity-ui/icons';
import type { ComponentType, SVGProps } from 'react';

import type { OrganiserPageKey } from '../lib/site-links';

/** One icon per organiser page, for the header's menu and the phone's. */
export const ORGANISER_ICONS: Readonly<
  Record<OrganiserPageKey, ComponentType<SVGProps<SVGSVGElement>>>
> = {
  overview: House,
  payments: Wallet,
  boxOffice: Ticket,
  doorApp: Smartphone,
  pricing: Tag,
  palaces: Calendar,
  vendors: Briefcase,
};
