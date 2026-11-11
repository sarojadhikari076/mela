import { Link } from '@heroui/react';
import type { EventView } from '@mela/contracts';
import { formatEventWhen } from '@mela/i18n';
import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';

import { ActionLink } from '../../shared/action-link';
import { Fact } from '../../shared/fact';
import { Panel } from '../../shared/panel';

export type EventDetailsPanelProps = {
  event: EventView;
  base: string;
  canEdit: boolean;
  isEditable: boolean;
  timeZone: string;
  /** The storefront's address, which only the server knows. */
  webUrl: string;
};

export function EventDetailsPanel({
  event,
  base,
  canEdit,
  isEditable,
  timeZone,
  webUrl,
}: EventDetailsPanelProps) {
  const t = useTranslations('eventDetail.details');
  const labels = useTranslations('eventLabels');
  const language = useLocale();

  return (
    <Panel
      action={
        canEdit &&
        isEditable && <ActionLink href={`${base}/settings` as Route}>{t('edit')}</ActionLink>
      }
      title={t('title')}
    >
      <dl className="flex flex-col gap-3">
        <Fact label={t('starts')}>{formatEventWhen(event.startsAt, { timeZone, language })}</Fact>
        <Fact label={t('ends')}>{formatEventWhen(event.endsAt, { timeZone, language })}</Fact>
        <Fact label={t('type')}>{labels(`type.${event.eventType}`)}</Fact>
        <Fact label={t('venue')}>
          {event.venueName}
          <span className="block text-muted">
            {event.venueAddress}, {event.city}
          </span>
        </Fact>
        <Fact label={t('webAddress')}>
          {event.status === 'PUBLISHED' || event.status === 'CANCELLED' ? (
            <Link
              className="break-all text-link"
              href={`${webUrl}/e/${event.slug}`}
              rel="noreferrer"
              target="_blank"
            >
              /e/{event.slug}
            </Link>
          ) : (
            <span className="break-all">/e/{event.slug}</span>
          )}
        </Fact>
        <Fact label={t('age')}>
          {event.minimumAge === null ? t('allAges') : t('ageAndOver', { age: event.minimumAge })}
        </Fact>
        <Fact label={t('refundPolicy')}>
          {event.refundPolicy === null
            ? t('notChosen')
            : event.refundPolicy === 'CUSTOM'
              ? event.refundPolicyDetails
              : labels(`refundPolicy.${event.refundPolicy}`)}
        </Fact>
        <Fact label={t('melaFee')}>{labels(`feeMode.${event.feeMode}`)}</Fact>
        {event.summary && <Fact label={t('summary')}>{event.summary}</Fact>}
        {event.description && (
          <Fact label={t('about')}>
            <span className="line-clamp-6 whitespace-pre-line">{event.description}</span>
          </Fact>
        )}
      </dl>
    </Panel>
  );
}
