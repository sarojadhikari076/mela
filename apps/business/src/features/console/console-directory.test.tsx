import { describe, expect, it, jest } from '@jest/globals';
import type {
  PlatformOrganizationPolicy,
  PlatformUserDetail,
  UpdateOrganizationPolicy,
} from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { OrganisationTerms } from './organisation-terms';
import { PersonPage } from './person-page';
import { PolicyForm } from './policy-form';

const DESCRIBED = {
  policy: {
    trustLevel: 'STANDARD',
    limitOverrides: {},
    featureOverrides: {},
    payoutHoldDays: null,
    advanceLimits: {},
    updatedAt: null,
  },
  fees: [{ currency: 'NPR', percentBp: 500, fixedMinor: 0, capMinor: 100_000, source: 'DEFAULT' }],
  feeOverrides: [],
  payoutHoldDays: 2,
  features: { smsTickets: true, discovery: true },
  limits: [{ key: 'smsPerDay', limit: 2000, used: 12 }],
} as unknown as PlatformOrganizationPolicy;

const PERSON = {
  user: {
    id: '3a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
    name: 'Sam Support',
    email: 'support@mela.com',
    createdAt: '2026-11-19T09:00:00.000Z',
    platformRole: 'SUPPORT',
    disabledAt: null,
    disabledReason: null,
    twoFactorEnabled: true,
    signInMethods: ['password'],
    organizations: 0,
    lastSignInAt: null,
  },
  activeSessions: 0,
  memberships: [],
  history: [],
} satisfies PlatformUserDetail;

describe('the console’s organisations and people (decision 1031)', () => {
  it('reads an organisation’s terms, and opens what changes each for an admin', async () => {
    const onEdit = jest.fn();
    const terms = {
      currency: 'NPR' as const,
      described: DESCRIBED,
      onEdit,
      onOverride: jest.fn(),
      onAddOverride: jest.fn(),
    };

    await renderScreen(<OrganisationTerms {...terms} isAdmin={false} />);
    expect(screen.getByText('Standard')).toBeTruthy();
    expect(screen.getByText('5%, at most Rs 1,000 a ticket')).toBeTruthy();
    expect(screen.queryByText('Add fee override')).toBeNull();

    await renderScreen(<OrganisationTerms {...terms} isAdmin />);
    await fireEvent.press(screen.getByText('Texts a day'));
    expect(onEdit).toHaveBeenCalledWith('limit:smsPerDay');
  });

  it('raises a limit for one organisation with a reason, the rest of its terms untouched', async () => {
    const onSave = jest.fn((_change: UpdateOrganizationPolicy) => Promise.resolve(null));

    await renderScreen(
      <PolicyForm currency="NPR" described={DESCRIBED} field="limit:smsPerDay" onSave={onSave} />,
    );

    await fireEvent.changeText(screen.getByLabelText('Most texts a day'), '5000');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Say why, in at least 10 characters')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Why'), 'Wedding season, many guests');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        limitOverrides: { smsPerDay: 5000 },
        reason: 'Wedding season, many guests',
      });
    });
  });

  it('offers an admin a person’s access and actions, but never to disable themselves', async () => {
    const onAction = jest.fn();
    const person = {
      detail: PERSON,
      isAdmin: true,
      onOrganisation: jest.fn(),
      onAccess: jest.fn(),
      onAction,
    };

    await renderScreen(<PersonPage {...person} isSelf={false} />);
    expect(screen.getByText('Support')).toBeTruthy();
    await fireEvent.press(screen.getByText('Reset two-step'));
    expect(onAction).toHaveBeenCalledWith('userResetTwoStep');
    expect(screen.getByText('Disable account')).toBeTruthy();

    await renderScreen(<PersonPage {...person} isSelf />);
    expect(screen.queryByText('Disable account')).toBeNull();
  });
});
