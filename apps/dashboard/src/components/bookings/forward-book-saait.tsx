'use client';

import { Chip, Paragraph } from '@heroui/react';
import { languageOf, type SaaitMonth } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';
import { StatusChip } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';

import { bsMonthTitle } from '../../lib/booking-format';
import { Panel } from '../../shared/panel';

import type { Names } from './booking-rows';

/** Every slot of the month: those sold, held, taken by a shared hall, free and passed. */
export const slotsIn = ({ sold, held, taken, free, passed }: SaaitMonth['total']) =>
  sold + held + taken + free + passed;

export type SaaitPanelProps = {
  month: SaaitMonth;
  halls: readonly { id: string; name: string }[];
  shifts: readonly { id: string; name: string }[];
  names: Names;
  /** Months beside it with no saait days, said in a muted line each at its foot (decision 824). */
  empty?: readonly SaaitMonth[];
};

/**
 * A month's saait, as an owner pitches it (decision 679): "Mangsir has 72 saait slots and you've
 * sold 5", then each hall and shift's own sold, held and free, so the gaps are plain to see.
 */
export function SaaitPanel({ month, halls, shifts, names, empty = [] }: SaaitPanelProps) {
  const t = useTranslations('venue.home.saait');
  const language = languageOf(useLocale());
  const title = bsMonthTitle(month.year, month.month, language);
  const total = slotsIn(month.total);

  return (
    <Panel title={t('title', { month: title })}>
      <SaaitBody halls={halls} month={month} names={names} shifts={shifts} total={total} />
      {empty.map((other) => (
        <Paragraph
          key={`${String(other.year)}-${String(other.month)}`}
          className="text-muted"
          size="sm"
        >
          {t('none', { month: bsMonthTitle(other.year, other.month, language) })}
        </Paragraph>
      ))}
    </Panel>
  );
}

type SaaitBodyProps = SaaitPanelProps & { total: number };

/** The month's headline, its tallies and its grid, or why there are none. */
function SaaitBody({ month, halls, shifts, names, total }: SaaitBodyProps) {
  const t = useTranslations('venue.home.saait');
  const language = languageOf(useLocale());
  const title = bsMonthTitle(month.year, month.month, language);

  return (
    <>
      {!month.known ? (
        <Paragraph className="text-muted" size="sm">
          {t('unknown', {
            year: language === 'ne' ? inNepaliDigits(month.year) : String(month.year),
          })}
        </Paragraph>
      ) : month.days.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('none', { month: title })}
        </Paragraph>
      ) : (
        <div className="flex flex-col gap-3">
          <Paragraph className="font-medium">
            {t('headline', { month: title, total, sold: month.total.sold })}
          </Paragraph>
          <div className="flex flex-wrap gap-2">
            <StatusChip tone="attention">{t('held', { count: month.total.held })}</StatusChip>
            <StatusChip tone="live">{t('free', { count: month.total.free })}</StatusChip>
            <Chip size="sm" variant="soft">
              {t('taken', { count: month.total.taken })}
            </Chip>
            {month.total.passed > 0 && (
              <Chip size="sm" variant="soft">
                {t('passed', { count: month.total.passed })}
              </Chip>
            )}
          </div>
          <SaaitGrid halls={halls} month={month} names={names} shifts={shifts} />
        </div>
      )}
    </>
  );
}

/** Rows of halls, columns of shifts, each cell its sold and free, as the calendar lays them out. */
function SaaitGrid({ month, halls, shifts, names }: SaaitPanelProps) {
  const t = useTranslations('venue.home.saait');
  const language = languageOf(useLocale());
  const columns = {
    gridTemplateColumns: `minmax(4.5rem, 7rem) repeat(${String(shifts.length)}, minmax(0, 1fr))`,
  };
  const tallyOf = (hallId: string, shiftId: string) =>
    month.slots.find((slot) => slot.hallId === hallId && slot.shiftId === shiftId);

  return (
    <div
      aria-label={t('grid', { month: bsMonthTitle(month.year, month.month, language) })}
      className="grid gap-1 text-xs"
      role="table"
      style={columns}
    >
      <span role="row" className="contents">
        <span role="columnheader" />
        {shifts.map((shift) => (
          <span
            key={shift.id}
            role="columnheader"
            className="px-1 text-center leading-tight text-muted"
          >
            {shift.name}
          </span>
        ))}
      </span>
      {halls.map((hall) => (
        <span key={hall.id} role="row" className="contents">
          <span role="rowheader" className="self-center truncate pe-1 font-medium">
            {hall.name}
          </span>
          {shifts.map((shift) => {
            const tally = tallyOf(hall.id, shift.id);
            const values = {
              hall: names.halls[hall.id] ?? hall.name,
              shift: shift.name,
              sold: tally?.sold ?? 0,
              held: tally?.held ?? 0,
              free: tally?.free ?? 0,
            };

            return (
              <span
                key={shift.id}
                aria-label={t('cellLabel', values)}
                className="flex flex-col items-center rounded-lg bg-default/40 px-1 py-1.5"
                role="cell"
              >
                <span className="font-medium tabular-nums">{t('cellSold', values)}</span>
                <span className="text-muted tabular-nums">{t('cellFree', values)}</span>
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}
