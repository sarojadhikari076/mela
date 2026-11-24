import { describe, expect, it, jest } from '@jest/globals';
import type { InvitationView, Member } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { InviteForm, type InviteFormProps } from './invite-form';
import { RoleForm, type RoleFormProps } from './role-form';
import { TeamScreen, type TeamScreenProps } from './team-screen';

const ASHA: Member = {
  id: '0193a3c0-0000-7000-8000-0000000000a1',
  userId: '0193a3c0-0000-7000-8000-0000000000b1',
  name: 'Asha Admin',
  email: 'admin@mela.com',
  role: 'owner',
  joinedAt: '2026-01-01T00:00:00.000Z',
};
const EVE: Member = {
  id: '0193a3c0-0000-7000-8000-0000000000a2',
  userId: '0193a3c0-0000-7000-8000-0000000000b2',
  name: 'Eve Manager',
  email: 'manager@mela.com',
  role: 'event_manager',
  joinedAt: '2026-01-02T00:00:00.000Z',
};
const OLA: Member = {
  id: '0193a3c0-0000-7000-8000-0000000000a3',
  userId: '0193a3c0-0000-7000-8000-0000000000b3',
  name: 'Ola Owner',
  email: 'ola@mela.com',
  role: 'owner',
  joinedAt: '2026-01-03T00:00:00.000Z',
};
const STEWARD: InvitationView = {
  id: '0193a3c0-0000-7000-8000-0000000000c1',
  email: 'new.steward@example.com',
  role: 'door_staff',
  invitedBy: 'Asha Admin',
  state: 'PENDING',
  expiresAt: '2026-11-26T09:00:00.000Z',
};

async function openTeam(overrides: Partial<TeamScreenProps> = {}) {
  const props: TeamScreenProps = {
    actorRole: 'owner',
    actorUserId: ASHA.userId,
    timeZone: 'Europe/London',
    search: '',
    onSearch: jest.fn(),
    role: null,
    onRole: jest.fn(),
    members: [ASHA, EVE, OLA],
    invitations: [STEWARD],
    failed: false,
    onRetry: jest.fn(),
    hasMore: false,
    onMore: jest.fn(),
    isRefreshing: false,
    onRefresh: jest.fn(),
    onInvite: jest.fn(),
    onMember: jest.fn(),
    onInvitation: jest.fn(),
    ...overrides,
  };

  await renderScreen(<TeamScreen {...props} />);

  return props;
}

describe('Settings › Team', () => {
  it('lists open invitations, then the team, with each role and address', async () => {
    await openTeam();

    expect(screen.getByText('new.steward@example.com')).toBeTruthy();
    expect(screen.getByText('Door staff · Invited by Asha Admin · Expires 26 Nov')).toBeTruthy();
    expect(screen.getByText('Asha Admin (you)')).toBeTruthy();
    expect(screen.getByText('Event manager · manager@mela.com')).toBeTruthy();
  });

  it('says an invitation has lapsed, and opens its menu', async () => {
    const lapsed = { ...STEWARD, state: 'EXPIRED' } as const;
    const { onInvitation } = await openTeam({ invitations: [lapsed] });

    await fireEvent.press(screen.getByText('new.steward@example.com'));

    expect(screen.getByText('Expired · Door staff · Invited by Asha Admin')).toBeTruthy();
    expect(onInvitation).toHaveBeenCalledWith(lapsed);
  });

  it('opens a member it may manage, never themselves or another owner', async () => {
    const { onMember } = await openTeam();

    await fireEvent.press(screen.getByText('Asha Admin (you)'));
    await fireEvent.press(screen.getByText('Ola Owner'));
    await fireEvent.press(screen.getByText('Eve Manager'));

    expect(onMember).toHaveBeenCalledTimes(1);
    expect(onMember).toHaveBeenCalledWith(EVE);
  });

  it('counts the team, and changes a role or removes someone from their row, never an owner', async () => {
    const changeRole = jest.fn();
    const remove = jest.fn();
    const resend = jest.fn();
    const set = (onChange: () => void, onRemove: () => void) => ({
      menu: [
        { label: 'Change role', icon: 'key' as const, onPress: onChange },
        { label: 'Remove', icon: 'delete' as const, onPress: onRemove },
      ],
      swipes: [
        { label: 'Role', icon: 'key' as const, onPress: onChange },
        { label: 'Remove', icon: 'delete' as const, onPress: onRemove },
      ],
    });

    await openTeam({
      total: { total: 3 },
      memberActions: () => set(changeRole, remove),
      invitationActions: () => set(resend, resend),
    });

    expect(screen.getByText('3 members')).toBeTruthy();
    const eve = screen.getByRole('button', { name: /Eve Manager/ });
    const names = (row: typeof eve) =>
      (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);

    expect(names(eve)).toEqual(['Change role', 'Remove']);
    // Another owner has no row actions at all.
    expect(screen.queryByRole('button', { name: /Ola Owner/ })).toBeNull();
    await fireEvent(eve, 'accessibilityAction', { nativeEvent: { actionName: 'Remove' } });
    expect(remove).toHaveBeenCalled();
  });

  it('lets an admin manage those below them only', async () => {
    const admin = { ...EVE, role: 'admin' } as const;
    const { onMember } = await openTeam({ actorRole: 'admin', members: [admin, OLA] });

    await fireEvent.press(screen.getByText('Eve Manager'));

    expect(onMember).not.toHaveBeenCalled();
  });

  it('searches and narrows by role', async () => {
    const props = await openTeam();

    await fireEvent.changeText(screen.getByLabelText('Search names and emails'), 'eve');
    // Inviting is a symbol in the page's bar (decision 1080), which Jest doesn't draw.
    await pick('Filter by role', 'Finance');

    expect(props.onSearch).toHaveBeenCalledWith('eve');
    expect(props.onRole).toHaveBeenCalledWith('finance');
  });

  it('says when a search finds nobody', async () => {
    await openTeam({ members: [], search: 'zed' });

    expect(screen.getByText('Nobody matches that search')).toBeTruthy();
  });
});

const ROLES = [
  { value: 'admin', label: 'Admin', description: 'Everything, including the team' },
  { value: 'event_manager', label: 'Event manager', description: 'Creates and edits events' },
  { value: 'finance', label: 'Finance', description: 'Reads events, and will handle money' },
] as const;

describe('inviting someone', () => {
  it('sends their address and role, an event manager unless chosen', async () => {
    const onSend = jest.fn<InviteFormProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<InviteForm onSend={onSend} roles={ROLES} />);
    await fireEvent.changeText(screen.getByLabelText('Email'), ' new.steward@example.com ');
    await pick('Role', 'Finance');
    await fireEvent.press(screen.getByText('Send invitation'));

    await waitFor(() => {
      expect(onSend).toHaveBeenCalledWith({ email: 'new.steward@example.com', role: 'finance' });
    });
  });

  it('asks for an address that is one, and says why the API refused', async () => {
    const onSend = jest.fn<InviteFormProps['onSend']>(() =>
      Promise.resolve('They’re already on the team.'),
    );

    await renderScreen(<InviteForm onSend={onSend} roles={ROLES} />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'not an address');
    await fireEvent.press(screen.getByText('Send invitation'));

    expect(onSend).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Email'), 'eve@mela.com');
    await fireEvent.press(screen.getByText('Send invitation'));

    expect(await screen.findByText('They’re already on the team.')).toBeTruthy();
  });
});

describe('changing a role', () => {
  it('saves only a role that differs from theirs', async () => {
    const onSave = jest.fn<RoleFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<RoleForm onSave={onSave} role="event_manager" roles={ROLES} />);
    await fireEvent.press(screen.getByText('Save role'));

    expect(onSave).not.toHaveBeenCalled();

    await pick('Role', 'Admin');
    await fireEvent.press(screen.getByText('Save role'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('admin');
    });
  });
});
