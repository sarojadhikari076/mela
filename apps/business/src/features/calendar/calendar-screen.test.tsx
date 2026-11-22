import { describe, expect, it, jest } from '@jest/globals';
import type { Calendar, CalendarSlot, Language } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { MANGSIR, MORNING, SAAIT_DAY, SHUBHA } from '../../../test/fixtures/calendar';
import { renderScreen } from '../../../test/render';

import { CalendarScreen, type CalendarChoice } from './calendar-screen';

type Setup = {
  /** Null for a month still being read. */
  calendar?: Calendar | null;
  choice?: Partial<CalendarChoice>;
  canWrite?: boolean;
  failed?: boolean;
  language?: Language;
};

async function renderCalendar({
  calendar = MANGSIR,
  choice = {},
  canWrite = true,
  failed = false,
  language = 'en',
}: Setup = {}) {
  const onChoose = jest.fn<(next: Partial<CalendarChoice>) => void>();
  const onOpenSlot = jest.fn<(date: string, slot: CalendarSlot) => void>();
  const onRetry = jest.fn();

  await renderScreen(
    <CalendarScreen
      calendar={calendar ?? undefined}
      canWrite={canWrite}
      choice={{ selected: SAAIT_DAY, hall: null, view: 'month', saaitOnly: false, ...choice }}
      failed={failed}
      header={<Text>Header</Text>}
      isRefreshing={false}
      monthTitle="Mangsir 2083"
      onChoose={onChoose}
      onOpenSlot={onOpenSlot}
      onRefresh={jest.fn()}
      onRetry={onRetry}
      onStep={jest.fn()}
      onToday={jest.fn()}
    />,
    language,
  );

  return { onChoose, onOpenSlot, onRetry };
}

describe("a venue's calendar (decision 996)", () => {
  it("shows the chosen day's halls: free with Hold, a family's with whose it is", async () => {
    const { onOpenSlot } = await renderCalendar();

    expect(screen.getByText('10 Mangsir 2083 · Thu 26 Nov')).toBeTruthy();
    expect(screen.getByText('Wedding saait')).toBeTruthy();
    expect(screen.getByText('Held · Lama family · 1 waiting')).toBeTruthy();
    expect(screen.getByLabelText('Waitlist a family for Shubha Hall, Evening')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Hold Shubha Hall, Morning'));

    expect(onOpenSlot).toHaveBeenCalledWith(
      SAAIT_DAY,
      expect.objectContaining({ hallId: SHUBHA, shiftId: MORNING, state: 'FREE' }),
    );
  });

  it('chooses a day from the month, and says what each day holds', async () => {
    const { onChoose } = await renderCalendar();

    expect(
      screen.getByLabelText('Thu 10 Mangsir 2083, Thu 26 Nov, saait day, 1 of 4 taken'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByLabelText(/^Sat 5 Mangsir 2083/));

    expect(onChoose).toHaveBeenCalledWith({ selected: '2026-11-21' });
  });

  it('with saait days only, leaves only those to choose', async () => {
    await renderCalendar({ choice: { saaitOnly: true } });

    expect(screen.getByLabelText(/^Sat 5 Mangsir 2083/)).toBeDisabled();
    expect(screen.getByLabelText(/^Thu 10 Mangsir 2083/)).toBeEnabled();
  });

  it('offers nothing to hold to someone who can only read bookings', async () => {
    await renderCalendar({ canWrite: false });

    expect(
      screen.getByLabelText('Shubha Hall, Evening: Held, Lama family · 1 waiting'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Hold Shubha Hall, Morning')).toBeNull();
  });

  it('lays every hall against every day, each slot opening its own', async () => {
    const { onOpenSlot } = await renderCalendar({ choice: { view: 'halls' } });

    await fireEvent.press(
      screen.getByLabelText('Shubha Hall, Evening, 10 Mangsir 2083: Held, Lama family'),
    );

    expect(onOpenSlot).toHaveBeenCalledWith(
      SAAIT_DAY,
      expect.objectContaining({ familyName: 'Lama family', state: 'HELD' }),
    );
  });

  it("says when the month couldn't be read, and reads it again", async () => {
    const { onRetry } = await renderCalendar({ calendar: null, failed: true });

    await fireEvent.press(screen.getByText('Try again'));

    expect(screen.getByText('The calendar couldn’t load.')).toBeTruthy();
    expect(onRetry).toHaveBeenCalled();
  });

  it('reads in Nepali', async () => {
    await renderCalendar({ language: 'ne' });

    expect(screen.getByText('विवाहको साइत')).toBeTruthy();
    expect(screen.getByText('१० मंसिर २०८३ · बिही २६ नोभेम्बर')).toBeTruthy();
    expect(screen.getByLabelText('Shubha Hall, Morning होल्ड गर्नुहोस्')).toBeTruthy();
  });
});
