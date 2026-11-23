import { SAAIT_FIRST_YEAR, SAAIT_LAST_YEAR, type SaaitDate } from '@mela/contracts';
import {
  bikramSambatMonth,
  bikramSambatOfDate,
  dateInNepal,
  formatDate,
  SAAIT_KIND_LABELS,
} from '@mela/i18n';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { Button } from 'heroui-native';
import { useState } from 'react';

import { saaitQuery } from '../features/console/platform-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { Choice } from '../shared/choice';
import { useCurrentSession } from '../shared/session';

/** This Bikram Sambat year in Nepal, within the years Mela keeps saait dates for. */
function thisYear(): number {
  const year = bikramSambatOfDate(dateInNepal(new Date()))?.year ?? SAAIT_FIRST_YEAR;

  return Math.min(Math.max(year, SAAIT_FIRST_YEAR), SAAIT_LAST_YEAR);
}

/** "12 Baisakh 2082", as a pandit's list writes a date. */
const nameOf = ({ day, month, year }: SaaitDate) =>
  `${String(day)} ${bikramSambatMonth(month)} ${String(year)}`;

/** A year's dates, month by month, Baisakh first. */
function byMonth(dates: readonly SaaitDate[]) {
  const months = new Map<number, SaaitDate[]>();

  for (const date of dates) {
    months.set(date.month, [...(months.get(date.month) ?? []), date]);
  }

  return [...months.entries()].sort(([a], [b]) => a - b);
}

/**
 * Saait dates (decision 1032): the days palaces' calendars mark as auspicious, one Bikram Sambat
 * year at a time, month by month. An admin adds a month's days and removes one with a reason.
 */
export default function ConsoleSaaitRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const [year, setYear] = useState(thisYear);
  const saait = useQuery({ ...saaitQuery(year), placeholderData: keepPreviousData });
  const { start } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';
  const years = saait.data?.years ?? [year];

  return (
    <>
      <Stack.Screen options={{ title: 'Saait dates' }} />
      <SettingsPage>
        <Choice
          isOpenEnded
          label="Year"
          onChange={setYear}
          options={[...new Set([...years, year])].map((value) => ({
            value,
            label: String(value),
          }))}
          value={year}
        />
        {isAdmin && (
          <Button
            onPress={() => {
              router.push({ pathname: '/console-saait-add', params: { year: String(year) } });
            }}
            variant="secondary"
          >
            <Icon name="add" size={17} tone="accent-soft-foreground" />
            <Button.Label>Add dates</Button.Label>
          </Button>
        )}
        {saait.data === undefined ? (
          saait.isError ? (
            <ErrorState
              onRetry={() => {
                void saait.refetch();
              }}
              retry="Try again"
              title="The dates couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={6} />
          )
        ) : saait.data.dates.length === 0 ? (
          <EmptyState
            description="Palaces’ calendars mark these as the days families book first."
            icon="sparkles"
            title={`No saait dates for ${String(year)}`}
          />
        ) : (
          byMonth(saait.data.dates).map(([month, dates]) => (
            <Section key={month} title={bikramSambatMonth(month)}>
              <ListCard look="inset">
                {dates.map((date) => (
                  <ListRow
                    key={date.id}
                    onPress={
                      isAdmin
                        ? () => {
                            start('saaitRemove', { id: date.id, subject: nameOf(date) });
                          }
                        : undefined
                    }
                    pressOpens="action"
                    // The AD day, as the rest of the app writes a date; noon keeps any zone on it.
                    subtitle={formatDate(`${date.date}T12:00:00Z`)}
                    title={`${String(date.day)} ${bikramSambatMonth(month)}`}
                    value={SAAIT_KIND_LABELS[date.kind]}
                  />
                ))}
              </ListCard>
            </Section>
          ))
        )}
      </SettingsPage>
    </>
  );
}
