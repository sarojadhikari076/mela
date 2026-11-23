import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { NotificationsScreen, type NotificationsScreenProps } from './notifications-screen';
import type { PushSettingsProps } from './push-settings';

/** Someone sent no pushes and no emails, as each test then adds what it needs. */
const NO_PUSHES: PushSettingsProps = {
  permission: 'granted',
  canTakePushes: true,
  kinds: [],
  pushes: undefined,
  onAsk: jest.fn(),
  onOpenPhoneSettings: jest.fn(),
  onChange: jest.fn(),
};

async function openNotifications(overrides: Partial<NotificationsScreenProps> = {}) {
  const props: NotificationsScreenProps = {
    pushes: NO_PUSHES,
    emails: { kinds: [], emails: undefined, onChange: jest.fn() },
    ...overrides,
  };

  await renderScreen(<NotificationsScreen {...props} />);

  return props;
}

describe('Settings › Notifications', () => {
  const EVERY_PUSH_ON = {
    NEW_ENQUIRY: true,
    PAYMENT_DUE: true,
    MORNING_FUNCTIONS: true,
    FIRST_SALE: true,
    SOLD_OUT: true,
    NEW_ISSUE: true,
  };

  it('lists the pushes your roles are sent, and switches one off for the account', async () => {
    const onChange = jest.fn();

    await openNotifications({
      pushes: {
        ...NO_PUSHES,
        kinds: ['NEW_ENQUIRY', 'MORNING_FUNCTIONS'],
        pushes: EVERY_PUSH_ON,
        onChange,
      },
    });

    await fireEvent(screen.getByLabelText('New enquiries'), 'press');

    expect(screen.getByText('When someone else on the team logs one.')).toBeTruthy();
    expect(screen.queryByText('Payments due tomorrow')).toBeNull();
    expect(onChange).toHaveBeenCalledWith('NEW_ENQUIRY', false);
  });

  it('asks the phone, which only its own Settings can answer again once refused', async () => {
    const asked = { ...NO_PUSHES, kinds: ['NEW_ENQUIRY' as const] };
    const { pushes } = await openNotifications({
      pushes: { ...asked, permission: 'undetermined' },
    });

    await fireEvent.press(screen.getByText('Turn on'));

    expect(screen.getByText('Notifications are off on this phone')).toBeTruthy();
    expect(pushes.onAsk).toHaveBeenCalled();
  });

  it('sends you to the phone’s Settings once pushes were refused there', async () => {
    const asked = { ...NO_PUSHES, kinds: ['NEW_ENQUIRY' as const], onOpenPhoneSettings: jest.fn() };
    const { pushes } = await openNotifications({ pushes: { ...asked, permission: 'denied' } });

    await fireEvent.press(screen.getByText('Open Settings'));

    expect(pushes.onOpenPhoneSettings).toHaveBeenCalled();
    expect(screen.getByLabelText('New enquiries').props).toMatchObject({
      accessibilityState: expect.objectContaining({ disabled: true }) as unknown,
    });
  });

  it('says when this build of the app can’t receive pushes', async () => {
    await openNotifications({ pushes: { ...NO_PUSHES, canTakePushes: false } });

    expect(
      screen.getByText(
        'This build of the app can’t receive pushes. The App Store and Play Store builds can.',
      ),
    ).toBeTruthy();
  });
});

describe('Settings › Notifications › Emails (decision 846)', () => {
  it('lists the emails your roles are sent, and switches one off for the account', async () => {
    const onChange = jest.fn();

    await openNotifications({
      emails: {
        kinds: ['URGENT_ISSUE', 'PAYOUT_SENT'],
        emails: { URGENT_ISSUE: true, PUBLISH_FAILED: true, REFUNDS_OWED: true, PAYOUT_SENT: true },
        onChange,
      },
    });

    expect(screen.getByText('Urgent report')).toBeTruthy();
    expect(screen.queryByText('Refunds owed')).toBeNull();

    await fireEvent(screen.getByLabelText('Payout sent'), 'selectedChange', false);

    expect(onChange).toHaveBeenCalledWith('PAYOUT_SENT', false);
  });
});
