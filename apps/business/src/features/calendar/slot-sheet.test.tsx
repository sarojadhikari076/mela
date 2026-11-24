import { describe, expect, it, jest } from '@jest/globals';
import type { CalendarSlot, EnquiryValues } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { LAMA_BOOKING, LAMA_HOLD, SAAIT_DAY } from '../../../test/fixtures/calendar';
import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { SlotSheet } from './slot-sheet';

const FREE: CalendarSlot = {
  ...LAMA_HOLD,
  state: 'FREE',
  bookingId: null,
  familyName: null,
  heldUntil: null,
  waiting: 0,
};

type Setup = { slot?: CalendarSlot; canAct?: boolean; answer?: string | null };

async function renderSlot({ slot = FREE, canAct = true, answer = null }: Setup = {}) {
  const onSend = jest.fn<(values: EnquiryValues) => Promise<string | null>>(() =>
    Promise.resolve(answer),
  );
  const onOpenBooking = jest.fn<(bookingId: string) => void>();

  await renderScreen(
    <SlotSheet
      canAct={canAct}
      date={SAAIT_DAY}
      onOpenBooking={onOpenBooking}
      onSend={onSend}
      slot={slot}
    />,
  );

  return { onSend, onOpenBooking };
}

describe('holding a slot from the calendar (decision 996)', () => {
  it("won't hold a slot for nobody", async () => {
    const { onSend } = await renderSlot();

    expect(screen.getByText('Free. Log the family to hold it for them.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Log and hold'));

    expect(await screen.findByText('Enter the family’s name')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('logs the family as taken down from the call, in one step', async () => {
    const { onSend } = await renderSlot();

    await fireEvent.changeText(screen.getByLabelText('Family name'), '  Gurung family ');
    await fireEvent.changeText(screen.getByLabelText('Mobile'), '9841000009');
    await pick('Occasion', 'Reception');
    await fireEvent.changeText(screen.getByLabelText('Guests, roughly'), '350');
    await pick('They reached you by', 'Walk-in');
    await fireEvent.press(screen.getByText('Log and hold'));

    expect(onSend).toHaveBeenCalledWith({
      familyName: 'Gurung family',
      phone: '9841000009',
      occasion: 'RECEPTION',
      source: 'WALK_IN',
      guests: '350',
      notes: '',
    });
  });

  it('says why the API refused, and keeps what was typed', async () => {
    await renderSlot({ answer: 'That hall is already taken for that shift' });

    await fireEvent.changeText(screen.getByLabelText('Family name'), 'Gurung family');
    await fireEvent.press(screen.getByText('Log and hold'));

    expect(await screen.findByText('That hall is already taken for that shift')).toBeTruthy();
    expect(screen.getByDisplayValue('Gurung family')).toBeTruthy();
  });

  it('says whose a held slot is, opens their booking, and waitlists another family', async () => {
    const { onOpenBooking } = await renderSlot({ slot: LAMA_HOLD });

    expect(screen.getByText(/^Held for Lama family until 12 Mangsir( 2083)?, 18:00$/)).toBeTruthy();
    expect(screen.getByText('1 family waiting')).toBeTruthy();
    expect(screen.getByText('Put a family on the waitlist')).toBeTruthy();
    expect(screen.getByText('Add to waitlist')).toBeTruthy();

    await fireEvent.press(screen.getByText('Open Lama family’s booking'));

    expect(onOpenBooking).toHaveBeenCalledWith(LAMA_BOOKING);
  });

  it('only says what happened on a day that has passed', async () => {
    await renderSlot({ slot: LAMA_HOLD, canAct: false });

    expect(screen.getByText(/^Held for Lama family/)).toBeTruthy();
    expect(screen.queryByText('Add to waitlist')).toBeNull();
    expect(screen.queryByLabelText('Family name')).toBeNull();
  });
});
