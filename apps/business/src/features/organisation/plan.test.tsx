import { describe, expect, it, jest } from '@jest/globals';
import type { OrganizationPlan } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { PlanScreen } from './plan-screen';

const PLAN: OrganizationPlan = {
  trustLevel: 'NEW',
  fees: [{ currency: 'GBP', percentBp: 150, fixedMinor: 35, capMinor: 500, source: 'DEFAULT' }],
  limits: [
    { key: 'eventsLive', limit: 3, used: 3 },
    { key: 'teamMembers', limit: 10, used: 9 },
    { key: 'smsPerDay', limit: 200, used: 12 },
    { key: 'ticketTypesPerEvent', limit: 150, used: null },
  ],
};

describe('Settings › Organisation › Plan and limits', () => {
  it('says the standing, the fee in its currency, and each limit with what is used', async () => {
    await renderScreen(
      <PlanScreen currency="GBP" failed={false} onRetry={jest.fn()} plan={PLAN} />,
    );

    expect(screen.getByText('New: lower limits while you get started')).toBeTruthy();
    expect(screen.getByText('1.5% + £0.35, at most £5.00 a ticket')).toBeTruthy();
    expect(screen.getByText('At the limit')).toBeTruthy();
    expect(screen.getByText('9 of 10')).toBeTruthy();
    expect(screen.getByText('Resets at midnight UTC')).toBeTruthy();
    expect(screen.getByText('Up to 150 on each event')).toBeTruthy();
  });

  it('offers to read it again when it couldn’t load', async () => {
    const onRetry = jest.fn();

    await renderScreen(<PlanScreen currency="GBP" failed onRetry={onRetry} plan={undefined} />);
    await fireEvent.press(screen.getByText('Try again'));

    expect(onRetry).toHaveBeenCalled();
  });
});
