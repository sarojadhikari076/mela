import { CircleExclamation, Clock, Pause, Ticket } from '@gravity-ui/icons';
import type { AttentionItem, AttentionKind } from '@ticketpulse/contracts';

import type { NavIcon } from './navigation';

export const ATTENTION_ICONS: Record<AttentionKind, NavIcon> = {
  PUBLISH_FAILED: CircleExclamation,
  LOW_STOCK: CircleExclamation,
  SALES_ENDING: Clock,
  SOLD_OUT: Ticket,
  PAUSED: Pause,
};

export function describeAttention({ kind, available }: AttentionItem): string {
  switch (kind) {
    case 'PUBLISH_FAILED':
      return 'Didn’t publish as scheduled';
    case 'LOW_STOCK':
      return `Only ${available.toLocaleString('en-GB')} left`;
    case 'SALES_ENDING':
      return 'Sales end within a week';
    case 'SOLD_OUT':
      return 'Sold out';
    case 'PAUSED':
      return 'Sales are paused';
  }
}
