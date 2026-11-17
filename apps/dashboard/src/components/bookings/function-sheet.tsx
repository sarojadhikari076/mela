import { Printer } from '@gravity-ui/icons';
import { buttonVariants, Chip, Paragraph } from '@heroui/react';
import { languageOf, type FunctionSheet, type Language } from '@mela/contracts';
import { formatMoney, inNepaliDigits } from '@mela/i18n';
import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDate } from '../../lib/booking-format';
import { timeOf } from '../../lib/venue-format';
import { Fact } from '../../shared/fact';
import { Panel } from '../../shared/panel';
import { TextLink } from '../../shared/text-link';

export type FunctionSheetViewProps = {
  organizationId: string;
  sheet: FunctionSheet;
  /** On a day's list, a link to the booking for those who can open it. */
  canOpenBooking?: boolean;
};

/**
 * One function as the kitchen, the decorators and the floor read it (doc 22, P1h; decision 680),
 * on a phone: where and when, how many plates, what is cooked and set up, and the notes. The
 * family's number and what they still owe show only when the API sends them, which it does by role.
 */
export function FunctionSheetView({
  organizationId,
  sheet,
  canOpenBooking = false,
}: FunctionSheetViewProps) {
  const t = useTranslations('venue.sheet');
  const words = useTranslations('bookings');
  const language = languageOf(useLocale());
  const time = (minute: number) =>
    language === 'ne' ? inNepaliDigits(timeOf(minute)) : timeOf(minute);
  const pdf = `/v1/organizations/${organizationId}/venue/bookings/${sheet.bookingId}/function-sheet.pdf?language=${language}`;

  return (
    <Panel
      action={
        sheet.status === 'HELD' ? (
          <Chip color="warning" variant="soft">
            {t('held')}
          </Chip>
        ) : undefined
      }
      description={`${bsDate(sheet.date, language)} (${adDay(sheet.date, language)}) · ${t(
        'times',
        {
          start: time(sheet.startMinute),
          end: time(sheet.endMinute),
        },
      )}`}
      title={`${sheet.hallName} · ${sheet.shiftName}`}
    >
      <Paragraph className="text-lg font-semibold">
        {sheet.familyName} · {words(`occasion.${sheet.occasion}`)}
      </Paragraph>
      <SheetFacts language={language} sheet={sheet} />
      <div className="flex flex-wrap items-center gap-3">
        <a className={buttonVariants({ variant: 'secondary' })} href={pdf}>
          <Printer aria-hidden />
          {t('print')}
        </a>
        {canOpenBooking && (
          <TextLink href={`/venue/bookings/${sheet.bookingId}` as Route}>{t('booking')}</TextLink>
        )}
      </div>
      <Paragraph className="text-muted" size="xs">
        {t('printHint')}
      </Paragraph>
    </Panel>
  );
}

type SheetFactsProps = { sheet: FunctionSheet; language: Language };

/** What is cooked and set up, the notes, and what the reader may see of the family. */
function SheetFacts({ sheet, language }: SheetFactsProps) {
  const t = useTranslations('venue.sheet');

  return (
    <dl className="flex flex-col gap-3">
      <Fact label={t('plates')}>
        <span className="text-2xl font-semibold tabular-nums">
          {sheet.plates === null
            ? t('platesUnknown')
            : language === 'ne'
              ? inNepaliDigits(sheet.plates)
              : String(sheet.plates)}
        </span>
      </Fact>
      <Fact label={t('menu')}>
        {sheet.package ? (
          <>
            <span className="font-medium">{sheet.package.name}</span>
            <ul className="list-disc ps-5">
              {sheet.package.menu.map((dish) => (
                <li key={dish}>{dish}</li>
              ))}
            </ul>
          </>
        ) : (
          t('hallOnly')
        )}
        <span className="block text-xs text-muted">
          {sheet.hallIncluded ? t('hallIncluded') : t('hallExtra')}
        </span>
      </Fact>
      <Fact label={t('addOns')}>
        {sheet.addOns.length === 0 ? (
          t('none_')
        ) : (
          <ul className="list-disc ps-5">
            {sheet.addOns.map(({ name, quantity }) => (
              <li key={name}>{t('addOn', { name, quantity })}</li>
            ))}
          </ul>
        )}
      </Fact>
      <Fact label={t('notes')}>
        <span className="whitespace-pre-line">{sheet.notes.trim() || t('none_')}</span>
      </Fact>
      {sheet.familyPhone && (
        <Fact label={t('contact')}>
          <a className="text-link" href={`tel:${sheet.familyPhone}`}>
            {sheet.familyPhone}
          </a>
        </Fact>
      )}
      {sheet.balanceDue && (
        <Fact label={t('balanceDue')}>
          <span className="font-medium tabular-nums">{formatMoney(sheet.balanceDue)}</span>
        </Fact>
      )}
    </dl>
  );
}
