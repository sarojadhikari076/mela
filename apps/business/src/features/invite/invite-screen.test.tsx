import { describe, expect, it, jest } from '@jest/globals';
import type { InvitationPreview } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderScreen } from '../../../test/render';

import { InviteScreen, type InviteScreenProps } from './invite-screen';

const INVITATION: InvitationPreview = {
  organizationName: 'Utsav Party Palace',
  inviterName: 'Ada Admin',
  email: 'door@mela.com',
  role: 'door_staff',
  state: 'PENDING',
};

async function openInvitation(props: Partial<InviteScreenProps> = {}) {
  const actions = {
    onJoin: jest.fn(),
    onSwitchToInvitee: jest.fn(),
    onAddInvitee: jest.fn(),
    onSignInAsInvitee: jest.fn(),
    onCreateAccount: jest.fn(),
    onRetry: jest.fn(),
    onLeave: jest.fn(),
  };

  await renderScreen(
    <InviteScreen
      isInviteeOnPhone={false}
      isJoining={false}
      look={{ state: 'found', invitation: INVITATION }}
      problem={null}
      signedInEmail="door@mela.com"
      {...actions}
      {...props}
    />,
  );

  return actions;
}

describe('an invitation from its link', () => {
  it('says who invited which address to do what, and joins as that address', async () => {
    const actions = await openInvitation();

    expect(screen.getByText('Ada Admin invited door@mela.com to join as Door staff.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Join Utsav Party Palace' }));

    expect(actions.onJoin).toHaveBeenCalled();
  });

  it('shows the first-password step in place of Join, for an account made by a code', async () => {
    await openInvitation({ firstPassword: <Text>Set a password first</Text> });

    expect(screen.getByText('Set a password first')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join Utsav Party Palace' })).toBeNull();
  });

  it('offers to switch to the invited account when the phone already holds it', async () => {
    const actions = await openInvitation({
      signedInEmail: 'admin@mela.com',
      isInviteeOnPhone: true,
    });

    expect(
      screen.getByText("You're signed in as admin@mela.com. This invitation is for door@mela.com."),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Switch to door@mela.com'));

    expect(actions.onSwitchToInvitee).toHaveBeenCalled();
  });

  it('offers to add the invited account to the phone when it holds another', async () => {
    const actions = await openInvitation({ signedInEmail: 'admin@mela.com' });

    await fireEvent.press(screen.getByText('Add door@mela.com to this phone'));

    expect(actions.onAddInvitee).toHaveBeenCalled();
  });

  it('signs in as the invited address, or makes the account on the web, when signed out', async () => {
    const actions = await openInvitation({ signedInEmail: null });

    await fireEvent.press(screen.getByText('Sign in as door@mela.com'));
    await fireEvent.press(screen.getByText('Create an account on the web'));

    expect(actions.onSignInAsInvitee).toHaveBeenCalled();
    expect(actions.onCreateAccount).toHaveBeenCalled();
  });

  it('says when the invitation has closed, or the link finds none', async () => {
    await openInvitation({
      look: { state: 'found', invitation: { ...INVITATION, state: 'EXPIRED' } },
    });

    expect(screen.getByText('This invitation has closed')).toBeTruthy();

    await openInvitation({ look: { state: 'missing' } });

    expect(screen.getByText("We can't find that invitation")).toBeTruthy();
  });

  it('reads in Nepali', async () => {
    await renderScreen(
      <InviteScreen
        isInviteeOnPhone={false}
        isJoining={false}
        look={{ state: 'found', invitation: INVITATION }}
        onAddInvitee={jest.fn()}
        onCreateAccount={jest.fn()}
        onJoin={jest.fn()}
        onLeave={jest.fn()}
        onRetry={jest.fn()}
        onSignInAsInvitee={jest.fn()}
        onSwitchToInvitee={jest.fn()}
        problem={null}
        signedInEmail="door@mela.com"
      />,
      'ne',
    );

    expect(
      screen.getByRole('header', { name: 'Utsav Party Palace मा सामेल हुनुहोस्' }),
    ).toBeTruthy();
  });
});
