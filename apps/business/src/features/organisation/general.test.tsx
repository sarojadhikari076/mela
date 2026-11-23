import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { RIVERSIDE } from '../../../test/fixtures/membership';
import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { GeneralScreen, type GeneralScreenProps } from './general-screen';

async function openGeneral(overrides: Partial<GeneralScreenProps> = {}) {
  const props: GeneralScreenProps = {
    organisation: RIVERSIDE,
    canEdit: true,
    isTicketsLocked: false,
    pageHost: 'melatickets.com',
    onSave: jest.fn<GeneralScreenProps['onSave']>(() => Promise.resolve(null)),
    ...overrides,
  };

  await renderScreen(<GeneralScreen {...props} />);

  return props;
}

describe('Settings › Organisation › General', () => {
  it('sends only what changed, and saves nothing until something has', async () => {
    const { onSave } = await openGeneral();

    await fireEvent.press(screen.getByText('Save changes'));

    expect(onSave).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Organisation name'), 'Riverside Live');
    await pick('Currency', 'Euros (EUR)');
    await fireEvent.press(screen.getByText('Save changes'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ name: 'Riverside Live', currency: 'EUR' });
    });
  });

  it('holds back a venue alone while an event is still to come, saying why', async () => {
    await openGeneral({ isTicketsLocked: true });

    expect(screen.queryByLabelText('A venue')).toBeNull();
    expect(
      screen.getByText(
        'An event is still to come, so tickets stay on. Changing it deletes nothing.',
      ),
    ).toBeTruthy();
  });

  it('says on what it runs when the API refuses for tickets still selling', async () => {
    await openGeneral({
      onSave: jest.fn<GeneralScreenProps['onSave']>(() =>
        Promise.resolve({ ticketsStillSelling: true } as const),
      ),
    });

    await fireEvent.press(screen.getByLabelText('A venue'));
    await fireEvent.press(screen.getByText('Save changes'));

    expect(await screen.findByText('An event is still to come, so tickets stay on.')).toBeTruthy();
  });

  it('shows the facts to a role that can’t change them, and the page address to all', async () => {
    await openGeneral({ canEdit: false });

    expect(screen.queryByText('Save changes')).toBeNull();
    expect(screen.getByText('Pounds sterling (GBP)')).toBeTruthy();
    expect(screen.getByText('Only an owner or an admin changes these.')).toBeTruthy();
    expect(screen.getByText('melatickets.com/o/riverside-events')).toBeTruthy();
  });

  it('never holds tickets on for a venue that sells none', async () => {
    await openGeneral({ organisation: { ...RIVERSIDE, offers: 'VENUE' }, isTicketsLocked: true });

    expect(screen.getByLabelText('A venue')).toBeTruthy();
    expect(screen.queryByText(/An event is still to come/)).toBeNull();
  });
});
