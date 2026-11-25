import { describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { NotificationsScreen, type NotificationsScreenProps } from './notifications-screen';

const show = (props: Partial<NotificationsScreenProps>) =>
  renderScreen(
    <NotificationsScreen
      canTakePushes
      hasFunctions={false}
      onAsk={jest.fn()}
      onChange={jest.fn()}
      onOpenPhoneSettings={jest.fn()}
      permission="granted"
      pushes={undefined}
      {...props}
    />,
  );

describe('Account › Notifications in Mela (decision 1050)', () => {
  it('offers a family’s pushes only to an account that hosts a function', async () => {
    await show({});

    expect(screen.getByText('Tickets ready')).toBeTruthy();
    expect(screen.getByText('Replies to your reports')).toBeTruthy();
    expect(screen.queryByText('Guests’ answers')).toBeNull();
  });

  it('lists a household’s answers, blessings and the plan for someone with a function', async () => {
    await show({ hasFunctions: true });

    expect(screen.getByText('Guests’ answers')).toBeTruthy();
    expect(screen.getByText('Blessings from abroad')).toBeTruthy();
    expect(screen.getByText('Your function’s plan')).toBeTruthy();
  });

  it('says so when this build can’t take pushes', async () => {
    await show({ canTakePushes: false });

    expect(screen.getByText('This build of Mela can’t receive notifications.')).toBeTruthy();
  });

  it('sends a phone that refused pushes to its own Settings', async () => {
    await show({ permission: 'denied' });

    expect(screen.getByText('Notifications are off on this phone')).toBeTruthy();
    expect(screen.getByText('Open Settings')).toBeTruthy();
  });
});
