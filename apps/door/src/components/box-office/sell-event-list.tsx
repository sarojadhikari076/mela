'use client';

import { ChevronRight } from '@gravity-ui/icons';
import { Button, Paragraph, Spinner } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { formatEventStart } from '@mela/i18n';
import { useLocale, useTranslations } from 'use-intl';

import type { SellableEvent } from '../../lib/use-box-office';

export type SellEventListProps = {
  events: SellableEvent[] | null;
  problem: 'noSignal' | null;
  onChoose: (event: SellableEvent) => void;
};

/** The events this person can sell at, and what they have left to sell at each. */
export function SellEventList({ events, problem, onChoose }: SellEventListProps) {
  const t = useTranslations('sell');
  const language = languageOf(useLocale());

  if (events === null) {
    return <Spinner aria-label={t('loading')} />;
  }

  return (
    <>
      {problem && (
        <Paragraph
          size="sm"
          className="rounded-lg bg-warning-soft p-3 text-warning-soft-foreground"
          role="status"
        >
          {t('noSignal')}
        </Paragraph>
      )}
      {events.length === 0 ? (
        <Paragraph className="text-muted">{t('empty')}</Paragraph>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((event) => (
            <li key={event.id}>
              <Button
                fullWidth
                className="h-auto min-h-20 justify-between gap-3 p-4 text-left whitespace-normal"
                size="lg"
                variant="secondary"
                onPress={() => {
                  onChoose(event);
                }}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-lg font-semibold">{event.name}</span>
                  <span className="text-sm text-muted">
                    {formatEventStart(event.startsAt, { timeZone: event.timezone, language })}
                  </span>
                  <span className="text-xs text-muted">
                    {t('toSell', {
                      count: event.tickets.reduce((sum, { available }) => sum + available, 0),
                    })}{' '}
                    · {event.organizationName}
                  </span>
                </span>
                <ChevronRight aria-hidden className="shrink-0" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
