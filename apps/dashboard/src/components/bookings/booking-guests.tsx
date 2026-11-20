import { Paragraph } from '@heroui/react';
import { languageOf, type Headcount } from '@mela/contracts';
import { getLocale, getTranslations } from 'next-intl/server';

import { bsDate } from '../../lib/booking-format';
import { Panel } from '../../shared/panel';

export type BookingGuestsProps = { headcount: Headcount };

/**
 * The family's expected headcount, as the venue may read it (doc 22, P2b; rule 4): the people the
 * households said are coming, those yet to answer, and when the final count is due. Counts only:
 * the guest list is the family's, and never reaches the venue.
 */
export async function BookingGuests({ headcount }: BookingGuestsProps) {
  const [t, language] = await Promise.all([
    getTranslations('bookings.booking'),
    getLocale().then(languageOf),
  ]);
  const { households, coming, invited, awaiting, awaitingInvited, guaranteeBy, isOpen } = headcount;

  return (
    <Panel description={t('guestsDescription')} title={t('guests')}>
      {households === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('guestsNone')}
        </Paragraph>
      ) : (
        <div className="flex flex-col gap-1">
          <Paragraph>
            <span className="text-2xl font-semibold tabular-nums">
              {t('guestsComing', { coming })}
            </span>
            <span className="ms-2 text-muted">{t('guestsOf', { invited })}</span>
          </Paragraph>
          <Paragraph className="text-muted" size="sm">
            {t('guestsAwaiting', { awaiting, people: awaitingInvited })}
          </Paragraph>
          {guaranteeBy && (
            <Paragraph size="sm">
              {t(isOpen ? 'guestsDue' : 'guestsClosed', { day: bsDate(guaranteeBy, language) })}
            </Paragraph>
          )}
        </div>
      )}
    </Panel>
  );
}
