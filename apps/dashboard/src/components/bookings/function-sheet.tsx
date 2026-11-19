import { PaperPlane, Printer } from '@gravity-ui/icons';
import { buttonVariants, Paragraph } from '@heroui/react';
import { languageOf, type FunctionSheet, type Language } from '@mela/contracts';
import { formatMoney, inNepaliDigits } from '@mela/i18n';
import { StatusChip } from '@mela/ui';
import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDate } from '../../lib/booking-format';
import { timeOf } from '../../lib/venue-format';
import { Fact } from '../../shared/fact';
import { Panel } from '../../shared/panel';
import { PageHeader } from '../../shared/shell/page-header';
import { TextLink } from '../../shared/text-link';

export type FunctionSheetViewProps = {
  organizationId: string;
  sheet: FunctionSheet;
  /** A link to the booking, for those who can open it. */
  canOpenBooking?: boolean;
};

const digitsIn = (value: string, language: Language) =>
  language === 'ne' ? inNepaliDigits(value) : value;

/**
 * One function as the kitchen, the decorators and the floor read it (doc 22, P1h; decision 680;
 * laid out in 826): the family and the occasion as the title, where and when under it, Print (the
 * A4 kitchen copy, which never carries money) and a WhatsApp share for the kitchen. The plates
 * lead, beside the menu from 840px and above it on a phone. The family's number and what they
 * still owe show only when the API sends them, which it does by role.
 */
export function FunctionSheetView({
  organizationId,
  sheet,
  canOpenBooking = false,
}: FunctionSheetViewProps) {
  const t = useTranslations('venue.sheet');
  const words = useTranslations('bookings');
  const language = languageOf(useLocale());
  const time = (minute: number) => digitsIn(timeOf(minute), language);
  const when = `${bsDate(sheet.date, language)} (${adDay(sheet.date, language)})`;
  const times = t('times', { start: time(sheet.startMinute), end: time(sheet.endMinute) });
  const title = `${sheet.familyName} · ${words(`occasion.${sheet.occasion}`)}`;
  const pdf = `/v1/organizations/${organizationId}/venue/bookings/${sheet.bookingId}/function-sheet.pdf?language=${language}`;
  const share = t('shareText', {
    title,
    place: `${sheet.hallName} · ${sheet.shiftName}`,
    when: `${when} · ${times}`,
    plates: sheet.plates === null ? t('platesUnknown') : digitsIn(String(sheet.plates), language),
    menu: sheet.package ? sheet.package.menu.join(', ') : t('hallOnly'),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        actions={
          <>
            <a
              className={buttonVariants({ variant: 'primary' })}
              href={pdf}
              rel="noreferrer"
              target="_blank"
            >
              <Printer aria-hidden />
              {t('printShort')}
            </a>
            <a
              className={buttonVariants({ variant: 'secondary' })}
              href={`https://wa.me/?text=${encodeURIComponent(share)}`}
              rel="noreferrer"
              target="_blank"
            >
              <PaperPlane aria-hidden />
              {t('share')}
            </a>
          </>
        }
        description={`${sheet.hallName} · ${sheet.shiftName} · ${when} · ${times}`}
        status={
          sheet.status === 'HELD' ? (
            <StatusChip tone="attention">{t('held')}</StatusChip>
          ) : undefined
        }
        title={title}
      />
      <div className="grid items-start gap-6 @expanded/page:grid-cols-[minmax(0,1fr)_22.5rem]">
        <div className="@expanded/page:col-start-2 @expanded/page:row-start-1">
          <SheetFacts canOpenBooking={canOpenBooking} language={language} sheet={sheet} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 @expanded/page:col-start-1 @expanded/page:row-start-1">
          <SheetMenu sheet={sheet} />
        </div>
      </div>
      <Paragraph className="text-muted" size="xs">
        {t('printHint')}
      </Paragraph>
    </div>
  );
}

type SheetFactsProps = { sheet: FunctionSheet; language: Language; canOpenBooking: boolean };

/** The plates, large, then the notes and what the reader may see of the family. */
function SheetFacts({ sheet, language, canOpenBooking }: SheetFactsProps) {
  const t = useTranslations('venue.sheet');

  return (
    <Panel title={t('plates')}>
      <span className="font-display text-4xl font-semibold tabular-nums">
        {sheet.plates === null ? t('platesUnknown') : digitsIn(String(sheet.plates), language)}
      </span>
      <dl className="flex flex-col gap-3">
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
      {canOpenBooking && (
        <TextLink href={`/venue/bookings/${sheet.bookingId}` as Route}>{t('booking')}</TextLink>
      )}
    </Panel>
  );
}

type SheetMenuProps = { sheet: FunctionSheet };

/** What is cooked, from which package, and what is set up beside it. */
function SheetMenu({ sheet }: SheetMenuProps) {
  const t = useTranslations('venue.sheet');

  return (
    <>
      <Panel
        description={sheet.hallIncluded ? t('hallIncluded') : t('hallExtra')}
        title={t('menu')}
      >
        {sheet.package ? (
          <div className="flex flex-col gap-2">
            <span className="font-medium">{sheet.package.name}</span>
            <ul className="list-disc ps-5">
              {sheet.package.menu.map((dish) => (
                <li key={dish}>{dish}</li>
              ))}
            </ul>
          </div>
        ) : (
          <Paragraph className="text-muted">{t('hallOnly')}</Paragraph>
        )}
      </Panel>
      <Panel title={t('addOns')}>
        {sheet.addOns.length === 0 ? (
          <Paragraph className="text-muted">{t('none_')}</Paragraph>
        ) : (
          <ul className="list-disc ps-5">
            {sheet.addOns.map(({ name, quantity }) => (
              <li key={name}>{t('addOn', { name, quantity })}</li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
