import { describe, expect, it, jest } from '@jest/globals';
import type { MyOrganization } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { MyOrganisationsScreen, type MyOrganisationsScreenProps } from './my-organisations-screen';

const RIVERSIDE: MyOrganization = {
  id: '0193a3c0-0000-7000-8000-00000000000a',
  name: 'Riverside Events',
  role: 'owner',
  isOnlyOwner: true,
};
const DHUN: MyOrganization = {
  id: '0193a3c0-0000-7000-8000-00000000000b',
  name: 'Dhun Live',
  role: 'admin',
  isOnlyOwner: false,
};
const UTSAV: MyOrganization = {
  id: '0193a3c0-0000-7000-8000-00000000000c',
  name: 'Utsav Party Palace',
  role: 'event_manager',
  isOnlyOwner: false,
};

async function openOrganisations(overrides: Partial<MyOrganisationsScreenProps> = {}) {
  const props: MyOrganisationsScreenProps = {
    organisations: [DHUN, RIVERSIDE, UTSAV],
    activeId: UTSAV.id,
    onSwitch: jest.fn(),
    onLeave: jest.fn(),
    onCreate: jest.fn(),
    ...overrides,
  };

  await renderScreen(<MyOrganisationsScreen {...props} />);

  return props;
}

describe('Settings › Organisations', () => {
  it('lists the one in use first, with each role', async () => {
    await openOrganisations();

    const names = screen
      .getAllByText(/^(Riverside Events|Dhun Live|Utsav Party Palace)$/)
      .map((each) => each.props.children as string);

    expect(names).toEqual(['Utsav Party Palace', 'Dhun Live', 'Riverside Events']);
    expect(screen.getByText('Owner')).toBeTruthy();
    expect(screen.getByText('Admin')).toBeTruthy();
  });

  it('opens another to switch to it, and the one in use only to leave it', async () => {
    const props = await openOrganisations();

    await fireEvent.press(screen.getByText('Dhun Live'));
    await fireEvent.press(screen.getByText('Utsav Party Palace'));

    expect(props.onSwitch).toHaveBeenCalledWith(DHUN);
    expect(props.onLeave).toHaveBeenCalledWith(UTSAV);
  });

  it('opens nothing for the one in use when they are its only owner', async () => {
    const props = await openOrganisations({ activeId: RIVERSIDE.id });

    await fireEvent.press(screen.getByText('Riverside Events'));

    expect(props.onLeave).not.toHaveBeenCalled();
    expect(props.onSwitch).not.toHaveBeenCalled();
  });

  it('makes a new one', async () => {
    const { onCreate } = await openOrganisations();

    await fireEvent.press(screen.getByText('Create organisation'));

    expect(onCreate).toHaveBeenCalled();
  });
});
