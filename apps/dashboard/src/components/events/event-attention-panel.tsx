import type { AttentionItem } from '@mela/contracts';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { ATTENTION_ICONS, describeAttention } from '../../lib/labels/attention-labels';
import { ActionLink } from '../../shared/action-link';
import { Panel } from '../../shared/panel';

export type EventAttentionPanelProps = { alerts: AttentionItem[]; base: string };

export function EventAttentionPanel({ alerts, base }: EventAttentionPanelProps) {
  const attention = useTranslations('attention');
  const t = useTranslations('eventDetail.attention');

  return (
    <Panel
      action={<ActionLink href={`${base}/tickets` as Route}>{t('review')}</ActionLink>}
      title={t('title')}
    >
      <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
        {alerts.map((item) => {
          const Icon = ATTENTION_ICONS[item.kind];

          return (
            <li key={`${item.kind}-${item.ticketTypeId}`} className="flex items-start gap-3">
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{item.ticketName}</span>
                <span className="text-xs text-muted">{describeAttention(item, attention)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
