import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { BookingMoney, BookingView, Headcount, Language } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import {
  MAGAR,
  MAGAR_AGREED,
  MAGAR_HELD,
  MAGAR_MONEY,
  MAGAR_PAYMENT,
  MAGAR_QUOTED,
  NO_MONEY,
  SETUP_NAMES,
  VISIT,
} from '../../../test/fixtures/booking';
import { renderScreen } from '../../../test/render';
import { namesOf } from '../../shared/slot-text';

import type { BookingActions } from './booking-actions';
import { BookingScreen, stepsFor } from './booking-screen';

function actions(): { [Key in keyof BookingActions]: jest.Mock<BookingActions[Key]> } {
  return {
    onCall: jest.fn(),
    onHold: jest.fn(),
    onRelease: jest.fn(),
    onCancel: jest.fn(),
    onEditDetails: jest.fn(),
    onAddAppointment: jest.fn(),
    onAppointment: jest.fn(),
    onLeaveWaitlist: jest.fn(),
    onMakeQuote: jest.fn(),
    onShareQuote: jest.fn(),
    onAcceptInPerson: jest.fn(),
    onChangePlates: jest.fn(),
    onSchedule: jest.fn(),
    onRecordPayment: jest.fn(),
    onOpenSheet: jest.fn(),
    onShareFamilyPage: jest.fn(),
    onMoneySeen: jest.fn(),
    onShareReceipt: jest.fn(),
    onVoidPayment: jest.fn(),
  };
}

type Setup = {
  canWrite?: boolean;
  canTake?: boolean;
  money?: BookingMoney | null;
  headcount?: Headcount;
  language?: Language;
};

async function renderBooking(
  booking: BookingView,
  { canWrite = true, canTake = true, money = NO_MONEY, headcount, language = 'en' }: Setup = {},
) {
  const steps = actions();

  await renderScreen(
    <BookingScreen
      {...steps}
      booking={booking}
      canTake={canTake}
      canWrite={canWrite}
      hasTerms
      headcount={headcount}
      money={money}
      names={namesOf(SETUP_NAMES)}
    />,
    language,
  );

  return steps;
}

describe("a booking's steps (doc 22, P1d)", () => {
  it('holds an enquiry; moves, releases or cancels a hold not agreed; nothing for a reader', () => {
    const now = new Date('2026-11-21T06:00:00.000Z');

    expect(stepsFor(MAGAR, true, now)).toEqual({
      canHold: true,
      canMove: false,
      canCancel: true,
      canEdit: true,
      canChangeAgreed: false,
    });
    expect(stepsFor(MAGAR_HELD, true, now)).toMatchObject({ canMove: true, canCancel: true });
    expect(stepsFor(MAGAR, false, now)).toEqual({
      canHold: false,
      canMove: false,
      canCancel: false,
      canEdit: false,
      canChangeAgreed: false,
    });
  });

  it('changes an agreed booking by its terms, until its hold has run out (P1g)', () => {
    const now = new Date('2026-11-21T06:00:00.000Z');
    const lapsed = new Date('2026-11-25T00:00:00.000Z');

    expect(stepsFor(MAGAR_AGREED, true, now)).toMatchObject({
      canMove: false,
      canCancel: false,
      canChangeAgreed: true,
    });
    expect(stepsFor(MAGAR_AGREED, true, lapsed).canChangeAgreed).toBe(false);
    expect(stepsFor({ ...MAGAR_AGREED, status: 'CONFIRMED' }, true, lapsed).canChangeAgreed).toBe(
      true,
    );
  });
});

describe("one family's booking (decision 997)", () => {
  // The screen reads the clock, and the fixtures' hold runs to 18:00 on 24 November in Nepal: a
  // morning before it, so the hold stands whatever day the suite runs (it read the real clock and
  // began failing once that hold lapsed).
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-11-21T06:00:00.000Z'), advanceTimers: true });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('leads with holding a date for an enquiry, and calls the family', async () => {
    const steps = await renderBooking(MAGAR);

    expect(screen.getByText('Wedding · 350 guests · No date yet')).toBeTruthy();

    await fireEvent.press(screen.getByText('Hold a date'));
    await fireEvent.press(screen.getByLabelText('Call the Magar family'));

    expect(steps.onHold).toHaveBeenCalled();
    expect(steps.onCall).toHaveBeenCalledWith('+9779851000077');
  });

  it('says where a hold stands and offers to move or release it', async () => {
    const steps = await renderBooking(MAGAR_HELD);

    expect(screen.queryByText('Hold a date')).toBeNull();
    expect(screen.getByText('Shubha Hall · Morning')).toBeTruthy();
    expect(screen.getByText('17 Mangsir 2083 · Thu 3 Dec')).toBeTruthy();
    expect(screen.getByText(/^Held until 8 Mangsir 2083, 18:00/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Release the hold'));
    await fireEvent.press(screen.getByText('Move the hold'));

    expect(steps.onRelease).toHaveBeenCalled();
    expect(steps.onHold).toHaveBeenCalled();
  });

  it('lists the slots they wait on, free ones to call about, and their visits', async () => {
    const steps = await renderBooking(MAGAR);

    expect(screen.getByText('Free now: call them')).toBeTruthy();
    expect(screen.getByText(/^Visit · 6 Mangsir( 2083)?, 11:00$/)).toBeTruthy();

    await fireEvent.press(screen.getByText(/^Visit · 6 Mangsir( 2083)?, 11:00$/));
    await fireEvent.press(screen.getByText('Add visit or tasting'));

    expect(steps.onAppointment).toHaveBeenCalledWith(VISIT);
    expect(steps.onAddAppointment).toHaveBeenCalled();
  });

  it('only reads, for someone who may not change bookings', async () => {
    await renderBooking(MAGAR, { canWrite: false });

    expect(screen.queryByText('Hold a date')).toBeNull();
    expect(screen.queryByText('Change details')).toBeNull();
    expect(screen.queryByText('Cancel enquiry')).toBeNull();
  });

  it('reads in Nepali', async () => {
    await renderBooking(MAGAR, { language: 'ne' });

    expect(screen.getByText('मिति होल्ड गर्नुहोस्')).toBeTruthy();
    expect(screen.getByText('अहिले खाली: फोन गर्नुहोस्')).toBeTruthy();
  });

  it('shares an open quote, texted or from the phone, or records it agreed in person', async () => {
    const steps = await renderBooking(MAGAR_QUOTED);

    expect(screen.getByText('Rs 7,66,400')).toBeTruthy();
    expect(screen.getByText('Advance to confirm: Rs 2,29,920')).toBeTruthy();
    expect(
      screen.getByText(/^VAT Rs 88,170 \(13%\) is inside this total\. Priced for Saait dates\./),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Text the link'));
    await fireEvent.press(screen.getByText('WhatsApp'));
    await fireEvent.press(screen.getByText('Agreed in person'));
    await fireEvent.press(screen.getByText('New quote'));

    expect(steps.onShareQuote.mock.calls).toEqual([['sms'], ['whatsapp']]);
    expect(steps.onAcceptInPerson).toHaveBeenCalled();
    expect(steps.onMakeQuote).toHaveBeenCalled();
  });

  it('can’t text a family with no number, but can still share by hand', async () => {
    await renderBooking({ ...MAGAR_QUOTED, phone: null });

    expect(screen.getByText('Text the link')).toBeDisabled();
    expect(screen.getByText('Viber')).toBeEnabled();
  });

  it('says an agreed quote was accepted, and offers the agreed changes instead of sharing', async () => {
    const steps = await renderBooking(MAGAR_AGREED, { money: MAGAR_MONEY });

    expect(screen.getByText('Accepted in person, 5 Mangsir 2083, 05:55')).toBeTruthy();
    expect(screen.queryByText('Text the link')).toBeNull();
    expect(screen.queryByText('New quote')).toBeNull();

    await fireEvent.press(screen.getByText('Change plates'));
    await fireEvent.press(screen.getByText('Move the date'));
    await fireEvent.press(screen.getByText('Cancel by the terms'));

    expect(steps.onChangePlates).toHaveBeenCalled();
    expect(steps.onHold).toHaveBeenCalled();
    expect(steps.onCancel).toHaveBeenCalled();
  });
});

describe("a booking's money (decision 999)", () => {
  it('lays out the money: what is due, each instalment and every payment', async () => {
    const steps = await renderBooking(MAGAR_AGREED, { money: MAGAR_MONEY });

    expect(screen.getByText('Advance not yet paid')).toBeTruthy();
    expect(screen.getByText('Advance · Sita Magar')).toBeTruthy();
    expect(screen.getByText(/^Overdue since /)).toBeTruthy();
    expect(screen.getAllByText(/^Paid · /).length).toBeGreaterThan(0);
    expect(screen.getByText('Cash · Ram Magar')).toBeTruthy();
    // Received is how a payment usually stands, so its line is when, its note the receipt.
    expect(screen.getByText(/^Receipt 2083\/84-0007 · Taken by /)).toBeTruthy();

    await fireEvent.press(screen.getByText('Change schedule'));

    expect(steps.onSchedule).toHaveBeenCalled();
  });

  it('takes the family’s money from the top once they’ve agreed, and acts on each payment', async () => {
    const waiting = {
      ...MAGAR_PAYMENT,
      id: '019a0000-0000-7000-8000-000000000082',
      method: 'QR' as const,
      status: 'RECORDED' as const,
      receipt: null,
      confirmedAt: null,
      confirmedByName: null,
    };
    const steps = await renderBooking(MAGAR_AGREED, {
      money: { ...MAGAR_MONEY, payments: [MAGAR_PAYMENT, waiting] },
    });

    // Once at the top, where the booking's step is, not again on the money.
    expect(screen.getAllByText('Record a payment')).toHaveLength(1);

    await fireEvent.press(screen.getByText('Record a payment'));
    await fireEvent.press(screen.getByText('Money seen'));
    await fireEvent.press(screen.getByText('Share receipt'));
    await fireEvent.press(screen.getAllByText('Void')[1] as never);

    expect(steps.onRecordPayment).toHaveBeenCalled();
    expect(steps.onMoneySeen).toHaveBeenCalledWith(waiting);
    expect(steps.onShareReceipt).toHaveBeenCalledWith(MAGAR_PAYMENT);
    expect(steps.onVoidPayment).toHaveBeenCalledWith(waiting);
  });

  it('leaves taking money to those who may, but still shares a receipt', async () => {
    await renderBooking(MAGAR_AGREED, { money: MAGAR_MONEY, canTake: false });

    expect(screen.queryByText('Record a payment')).toBeNull();
    expect(screen.queryByText('Void')).toBeNull();
    expect(screen.getByText('Share receipt')).toBeTruthy();
  });

  it('strikes a voided payment out, with why', async () => {
    const voided = {
      ...MAGAR_PAYMENT,
      status: 'VOIDED' as const,
      voidedAt: '2026-11-21T02:00:00.000Z',
      voidReason: 'Entered twice',
      receipt: MAGAR_PAYMENT.receipt && { ...MAGAR_PAYMENT.receipt, voided: true },
    };

    await renderBooking(MAGAR_AGREED, { money: { ...MAGAR_MONEY, payments: [voided] } });

    expect(screen.getByText('Voided: Entered twice')).toBeTruthy();
    expect(screen.queryByText('Share receipt')).toBeNull();
    expect(screen.queryByText('Void')).toBeNull();
  });
});

describe("a booking's function and family (decision 1000)", () => {
  it('opens the function sheet once there is a function, and shares the family their page', async () => {
    const steps = await renderBooking(MAGAR_AGREED, { money: MAGAR_MONEY });

    await fireEvent.press(screen.getByText('Function sheet'));
    await fireEvent.press(screen.getByText('Share their page'));

    expect(steps.onOpenSheet).toHaveBeenCalled();
    expect(steps.onShareFamilyPage).toHaveBeenCalled();
  });

  it('has neither for an enquiry', async () => {
    await renderBooking(MAGAR);

    expect(screen.queryByText('Function sheet')).toBeNull();
    expect(screen.queryByText('Share their page')).toBeNull();
  });

  it('counts the guests, and those the door has let in, never who they are', async () => {
    await renderBooking(MAGAR_AGREED, {
      money: MAGAR_MONEY,
      headcount: {
        households: 42,
        invited: 380,
        answered: 36,
        coming: 340,
        awaiting: 6,
        awaitingInvited: 40,
        guaranteeBy: '2026-11-26',
        isOpen: true,
        arrived: 312,
      },
    });

    expect(screen.getByText('340 coming')).toBeTruthy();
    expect(screen.getByText('of 380 invited')).toBeTruthy();
    expect(screen.getByText('6 households yet to answer, up to 40 people')).toBeTruthy();
    expect(screen.getByText('Final count due 10 Mangsir 2083')).toBeTruthy();
    expect(screen.getByText('312 of 340 arrived')).toBeTruthy();
  });

  it('can’t share the page with a family that gave no number', async () => {
    await renderBooking({ ...MAGAR_AGREED, phone: null }, { money: MAGAR_MONEY });

    expect(screen.getByText('Share their page')).toBeDisabled();
    expect(screen.getByText(/Add their mobile to share it/)).toBeTruthy();
  });
});
