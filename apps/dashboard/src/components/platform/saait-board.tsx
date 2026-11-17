'use client';

import { Plus, Xmark } from '@gravity-ui/icons';
import { Button, Chip, Paragraph } from '@heroui/react';
import { platformSaaitControllerRemove } from '@mela/api-client';
import { SAAIT_KINDS, type SaaitDate } from '@mela/contracts';
import { bikramSambatMonth, formatCount } from '@mela/i18n';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { SAAIT_KIND_COLORS, SAAIT_KIND_LABELS } from '../../lib/labels/platform-labels';

import { ReasonDialog } from './reason-dialog';
import { SaaitForm } from './saait-form';
import { run, useDone } from './use-staff-action';

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** A saait date's AD day, "Wed 25 Nov". The date has no time, so it is read in UTC. */
const AD_DAY = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const adDay = (date: string) => AD_DAY.format(new Date(`${date}T00:00:00Z`)).replace(',', '');

const nameOf = ({ day, month, year }: SaaitDate) =>
  `${String(day)} ${bikramSambatMonth(month)} ${String(year)}`;

type SaaitDayProps = { date: SaaitDate; isAdmin: boolean; onRemove: (date: SaaitDate) => void };

function SaaitDay({ date, isAdmin, onRemove }: SaaitDayProps) {
  return (
    <li className="flex items-center gap-2 rounded-full border border-separator py-1 pr-1 pl-3 text-sm">
      <span className="font-medium tabular-nums">{date.day}</span>
      <span className="text-muted">{adDay(date.date)}</span>
      <Chip color={SAAIT_KIND_COLORS[date.kind]} size="sm" variant="soft">
        {SAAIT_KIND_LABELS[date.kind]}
      </Chip>
      {isAdmin && (
        <Button
          isIconOnly
          aria-label={`Take off ${nameOf(date)}, ${SAAIT_KIND_LABELS[date.kind].toLowerCase()}`}
          size="sm"
          variant="ghost"
          onPress={() => {
            onRemove(date);
          }}
        >
          <Xmark aria-hidden />
        </Button>
      )}
    </li>
  );
}

export type SaaitBoardProps = { year: number; dates: SaaitDate[]; isAdmin: boolean };

/**
 * A Bikram Sambat year's saait dates, month by month, so a month with none shows as plainly as one
 * with eight (decision 676). Admins add a month's days at once and take one off with a reason.
 */
export function SaaitBoard({ year, dates, isAdmin }: SaaitBoardProps) {
  const done = useDone();
  const [isAdding, setIsAdding] = useState(false);
  const [removing, setRemoving] = useState<SaaitDate | null>(null);
  const counts = SAAIT_KINDS.map(
    (kind) =>
      `${formatCount(dates.filter((date) => date.kind === kind).length)} ${SAAIT_KIND_LABELS[kind].toLowerCase()}`,
  ).join(' · ');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Paragraph size="sm" className="text-muted">
          {counts}
        </Paragraph>
        {isAdmin && (
          <Button
            className="ml-auto"
            onPress={() => {
              setIsAdding(true);
            }}
          >
            <Plus aria-hidden />
            Add dates
          </Button>
        )}
      </div>
      <ul
        aria-label={`Saait dates in BS ${String(year)}`}
        className="flex flex-col divide-y divide-separator"
      >
        {MONTHS.map((month) => {
          const inMonth = dates.filter((date) => date.month === month);

          return (
            <li
              key={month}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4"
            >
              <span className="w-40 shrink-0 text-sm">
                <span className="font-medium">{bikramSambatMonth(month)}</span>{' '}
                <span className="text-muted">{bikramSambatMonth(month, 'ne')}</span>
              </span>
              {inMonth.length === 0 ? (
                <span className="text-sm text-muted">None</span>
              ) : (
                <ul
                  aria-label={`${bikramSambatMonth(month)} ${String(year)}`}
                  className="flex flex-wrap gap-2"
                >
                  {inMonth.map((date) => (
                    <SaaitDay key={date.id} date={date} isAdmin={isAdmin} onRemove={setRemoving} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {isAdding && (
        <SaaitForm
          year={year}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      )}
      {removing && (
        <ReasonDialog
          body="Venues stop treating it as a saait day, on their calendars and in their prices."
          confirm="Take it off"
          title={`Take off ${nameOf(removing)}?`}
          onClose={() => {
            setRemoving(null);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformSaaitControllerRemove({
                client: browserApi,
                path: { id: removing.id },
                body: { reason },
              }),
            );

            if (!failure) {
              done(`${nameOf(removing)} is off the list`);
            }

            return failure;
          }}
        />
      )}
    </div>
  );
}
