import { describe, expect, it, jest } from '@jest/globals';
import type { FamilyBookingSummary, OccasionSummary } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { FunctionsScreen, type FunctionsScreenProps } from './functions-screen';

const TODAY = '2026-11-23';

const fn = (familyName: string, date: string): FamilyBookingSummary => ({
  id: familyName,
  venueName: 'Utsav Party Palace',
  familyName,
  occasion: 'WEDDING',
  status: 'CONFIRMED',
  date,
  hallName: 'Grand Hall',
  shiftName: 'Evening',
  startMinute: 1_020,
  endMinute: 1_320,
  access: { role: 'HOST', name: null, permissions: [] },
});

const plan = (title: string, status: OccasionSummary['status'], date: string | null) =>
  ({
    id: `${title}-${status}`,
    kind: 'BRATABANDHA',
    title,
    status,
    date,
    setting: 'HOME',
    place: { localLevelId: 316, ward: 4 },
    guestEstimate: 250,
    budgetMinor: null,
    currency: 'NPR',
    venueBooked: false,
    access: { memberId: 'host', role: 'HOST', name: '', permissions: [] },
  }) satisfies OccasionSummary;

function show(props: Partial<FunctionsScreenProps>) {
  const handlers = {
    onOpen: jest.fn(),
    onOpenPlan: jest.fn(),
    onPlan: jest.fn(),
    onSignIn: jest.fn(),
    onAddMobile: jest.fn(),
    onContacts: jest.fn(),
    onRetry: jest.fn(),
  };

  return {
    handlers,
    render: () =>
      renderScreen(
        <FunctionsScreen
          functions={[]}
          isReading={false}
          isSignedIn={false}
          isUnreachable={false}
          plans={[]}
          today={TODAY}
          {...handlers}
          {...props}
        />,
      ),
  };
}

describe('the Functions tab (doc 23’s B5)', () => {
  it('asks a phone with nobody signed in to sign in, and offers planning (1127)', async () => {
    const { handlers, render } = show({});

    await render();
    await fireEvent.press(screen.getByText('Sign in'));
    await fireEvent.press(screen.getByText('Plan a function'));

    expect(handlers.onSignIn).toHaveBeenCalled();
    expect(handlers.onPlan).toHaveBeenCalled();
    expect(screen.queryByText('Open with my mobile')).toBeNull();
  });

  it('lists what the account reaches, coming up before past, each a tap from its page', async () => {
    const { handlers, render } = show({
      isSignedIn: true,
      functions: [fn('Karki family', '2026-10-01'), fn('Shrestha family', '2026-11-30')],
    });

    await render();

    expect(screen.getByText('Coming up')).toBeTruthy();
    expect(screen.getByText('Past')).toBeTruthy();

    await fireEvent.press(screen.getByText('Shrestha family'));

    expect(handlers.onOpen).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'Shrestha family' }),
    );
    expect(screen.getByText('Add a mobile')).toBeTruthy();
  });

  it('lists the family’s own plans with the palace’s, a plan coming up until it is over (1114)', async () => {
    const { handlers, render } = show({
      isSignedIn: true,
      functions: [fn('Shrestha family', '2026-11-30')],
      plans: [plan('', 'PLANNING', null), plan('Aarav’s bratabandha', 'CANCELLED', '2026-12-20')],
    });

    await render();

    expect(screen.getByText('Bratabandha')).toBeTruthy();
    expect(screen.getByText('Day not fixed yet · At home')).toBeTruthy();
    expect(screen.getByText('Bratabandha · At home')).toBeTruthy();
    expect(screen.getByText('Cancelled')).toBeTruthy();
    expect(screen.queryByText('Planning')).toBeNull();

    await fireEvent.press(screen.getByText('Aarav’s bratabandha'));

    expect(handlers.onOpenPlan).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Aarav’s bratabandha' }),
    );
  });

  it('asks a signed-in account with no functions to add the venue’s number', async () => {
    const { handlers, render } = show({ isSignedIn: true });

    await render();
    await fireEvent.press(screen.getByText('Add a mobile'));

    expect(handlers.onAddMobile).toHaveBeenCalled();
  });
});
