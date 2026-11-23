import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import type { AccountOrder } from './ticket-groups';
import { TicketsScreen, type TicketsScreenProps } from './tickets-screen';

const NOW = new Date('2026-11-23T12:00:00Z').getTime();

const order = (eventName: string, startsAt: string, code = eventName): AccountOrder => ({
  code,
  status: 'PAID',
  eventName,
  startsAt,
  timezone: 'Asia/Kathmandu',
  venueName: 'Jhamsikhel Music Hall',
  city: 'Lalitpur',
  token: `token-${code}`,
});

function show(props: Partial<TicketsScreenProps>) {
  const handlers = {
    onRetry: jest.fn(),
    onOpen: jest.fn(),
    onSignIn: jest.fn(),
    onFind: jest.fn(),
    onAddContact: jest.fn(),
  };

  return {
    handlers,
    render: () =>
      renderScreen(
        <TicketsScreen
          isError={false}
          isSignedIn
          kept={[]}
          now={NOW}
          orders={undefined}
          {...handlers}
          {...props}
        />,
      ),
  };
}

describe('the Tickets tab (doc 23’s B2)', () => {
  it('offers signing in, and finding tickets without an account, to someone signed out', async () => {
    const { handlers, render } = show({ isSignedIn: false });

    await render();
    await fireEvent.press(screen.getByText('Sign in'));
    await fireEvent.press(screen.getByText('Find tickets without an account'));

    expect(handlers.onSignIn).toHaveBeenCalled();
    expect(handlers.onFind).toHaveBeenCalled();
  });

  it('shows the tickets kept on this phone to someone signed out, with the way to the rest', async () => {
    const kept = order('Dhun Nights: Kathmandu', '2026-11-23T13:00:00Z');
    const { handlers, render } = show({ isSignedIn: false, kept: [kept] });

    await render();
    await fireEvent.press(screen.getByText('Dhun Nights: Kathmandu'));
    await fireEvent.press(screen.getByText('Find more'));

    expect(handlers.onOpen).toHaveBeenCalledWith(kept);
    expect(handlers.onFind).toHaveBeenCalled();
    expect(screen.getByText('Kept on this phone')).toBeTruthy();
  });

  it('lists an order kept on this phone beside the account’s, once each', async () => {
    const shared = order('Riverside Festival 2027', '2027-07-02T15:00:00Z');
    const onlyHere = order('Teej Mela Melbourne', '2027-08-20T05:00:00Z');
    const { render } = show({ orders: [shared], kept: [{ ...shared }, onlyHere] });

    await render();

    expect(screen.getAllByText('Riverside Festival 2027')).toHaveLength(1);
    expect(screen.getByText('Teej Mela Melbourne')).toBeTruthy();
  });

  it('lists what’s coming up before what’s past, and opens an order', async () => {
    const tonight = order('Dhun Nights: Kathmandu', '2026-11-23T13:00:00Z');
    const { handlers, render } = show({
      orders: [order('Dhun Nights: Pokhara', '2026-10-17T13:00:00Z'), tonight],
    });

    await render();

    expect(screen.getByText('Coming up')).toBeTruthy();
    expect(screen.getByText('Past')).toBeTruthy();

    await fireEvent.press(screen.getByText('Dhun Nights: Kathmandu'));

    expect(handlers.onOpen).toHaveBeenCalledWith(tonight);
  });

  it('says how tickets get here when there are none, and offers another email or mobile', async () => {
    const { handlers, render } = show({ orders: [] });

    await render();
    await fireEvent.press(screen.getByText('Add another email or mobile'));

    expect(screen.getByText('No tickets yet')).toBeTruthy();
    expect(handlers.onAddContact).toHaveBeenCalled();
  });

  it('offers another go when the tickets couldn’t be read', async () => {
    const { handlers, render } = show({ isError: true });

    await render();
    await fireEvent.press(screen.getByText('Try again'));

    expect(handlers.onRetry).toHaveBeenCalled();
  });
});
