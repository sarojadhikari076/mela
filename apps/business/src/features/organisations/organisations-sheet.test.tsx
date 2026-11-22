import { describe, expect, it, jest } from '@jest/globals';
import type { CurrentUser } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { OrganisationsSheet } from './organisations-sheet';

const membership = (id: number, name: string) =>
  ({
    id: `019a0000-0000-7000-8000-${String(id).padStart(12, '0')}`,
    name,
  }) as CurrentUser['memberships'][number];

const RIVERSIDE = membership(1, 'Riverside Events');
const UTSAV = membership(2, 'Utsav Party Palace');

describe("the account's organisations (decision 995)", () => {
  it('marks the one in use, and switches to another', async () => {
    const onSwitch = jest.fn<(id: string) => void>();

    await renderScreen(
      <OrganisationsSheet
        activeId={RIVERSIDE.id}
        memberships={[RIVERSIDE, UTSAV]}
        onSwitch={onSwitch}
        switchingTo={null}
      />,
    );

    const inUse = screen.getByRole('button', { name: 'Riverside Events' });

    expect(inUse).toBeSelected();
    await fireEvent.press(inUse);
    expect(onSwitch).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Switch to Utsav Party Palace' }));

    expect(onSwitch).toHaveBeenCalledWith(UTSAV.id);
  });

  it('takes no second switch while one is on its way', async () => {
    await renderScreen(
      <OrganisationsSheet
        activeId={RIVERSIDE.id}
        memberships={[RIVERSIDE, UTSAV]}
        onSwitch={jest.fn()}
        switchingTo={UTSAV.id}
      />,
    );

    expect(screen.getByRole('button', { name: 'Switch to Utsav Party Palace' })).toBeDisabled();
  });
});
