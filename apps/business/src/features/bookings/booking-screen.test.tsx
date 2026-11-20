import { describe, expect, it, jest } from '@jest/globals';
import type { BookingView, Language } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { MAGAR, MAGAR_HELD, SETUP_NAMES, VISIT } from '../../../test/fixtures/booking';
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
    onOpenDashboard: jest.fn(),
  };
}

async function renderBooking(booking: BookingView, canWrite = true, language: Language = 'en') {
  const steps = actions();

  await renderScreen(
    <BookingScreen
      {...steps}
      booking={booking}
      canWrite={canWrite}
      isRefreshing={false}
      names={namesOf(SETUP_NAMES)}
      onRefresh={jest.fn()}
    />,
    language,
  );

  return steps;
}

describe("a booking's steps (doc 22, P1d)", () => {
  it('holds an enquiry; moves, releases or cancels a hold not agreed; nothing for a reader', () => {
    expect(stepsFor(MAGAR, true)).toEqual({
      canHold: true,
      canMove: false,
      canCancel: true,
      canEdit: true,
    });
    expect(stepsFor(MAGAR_HELD, true)).toEqual({
      canHold: false,
      canMove: true,
      canCancel: true,
      canEdit: true,
    });
    // Agreed with an advance: its changes come with the quote.
    expect(stepsFor({ ...MAGAR_HELD, advanceMinor: 5_000_000 }, true)).toMatchObject({
      canMove: false,
      canCancel: false,
    });
    expect(stepsFor(MAGAR, false)).toEqual({
      canHold: false,
      canMove: false,
      canCancel: false,
      canEdit: false,
    });
  });
});

describe("one family's booking (decision 997)", () => {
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
    expect(screen.getAllByText('Shubha Hall · Morning · 17 Mangsir 2083 (Thu 3 Dec)')).toHaveLength(
      1,
    );
    expect(screen.getByText(/^Held until 8 Mangsir 2083, 18:00/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Release the hold'));
    await fireEvent.press(screen.getByText('Move the hold'));

    expect(steps.onRelease).toHaveBeenCalled();
    expect(steps.onHold).toHaveBeenCalled();
  });

  it('lists the slots they wait on, free ones to call about, and their visits', async () => {
    const steps = await renderBooking(MAGAR);

    expect(screen.getByText('Free now: call them')).toBeTruthy();
    expect(screen.getByText('Visit · 6 Mangsir 2083, 11:00')).toBeTruthy();

    await fireEvent.press(screen.getByText('Visit · 6 Mangsir 2083, 11:00'));
    await fireEvent.press(screen.getByText('Add visit or tasting'));

    expect(steps.onAppointment).toHaveBeenCalledWith(VISIT);
    expect(steps.onAddAppointment).toHaveBeenCalled();
  });

  it('only reads, for someone who may not change bookings', async () => {
    await renderBooking(MAGAR, false);

    expect(screen.queryByText('Hold a date')).toBeNull();
    expect(screen.queryByText('Change details')).toBeNull();
    expect(screen.queryByText('Cancel enquiry')).toBeNull();
  });

  it('reads in Nepali', async () => {
    await renderBooking(MAGAR, true, 'ne');

    expect(screen.getByText('मिति होल्ड गर्नुहोस्')).toBeTruthy();
    expect(screen.getByText('अहिले खाली: फोन गर्नुहोस्')).toBeTruthy();
  });
});
