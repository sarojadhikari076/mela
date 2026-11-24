import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import {
  CreateOrganisationForm,
  type CreateOrganisationFormProps,
} from './create-organisation-form';

const NAME_NEEDED = 'Enter your organisation name';

async function openForm(overrides: Partial<CreateOrganisationFormProps> = {}) {
  const props: CreateOrganisationFormProps = {
    pageHost: 'melatickets.com',
    timeZone: 'Asia/Kathmandu',
    onCreate: jest.fn(() => Promise.resolve(null)),
    onOpenTerms: jest.fn(),
    ...overrides,
  };

  await renderScreen(<CreateOrganisationForm {...props} />);

  return props;
}

describe('creating an organisation', () => {
  it('follows the name with the page address, and makes it in Nepal selling tickets', async () => {
    const { onCreate } = await openForm();

    await fireEvent.changeText(screen.getByLabelText('Organisation name'), 'Himal Sounds & Co');

    expect(screen.getByText('melatickets.com/o/himal-sounds-co')).toBeTruthy();
    expect(screen.getByText(/Online rupee payments: coming soon\./)).toBeTruthy();

    await fireEvent.press(screen.getByText('Create organisation'));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        name: 'Himal Sounds & Co',
        slug: 'himal-sounds-co',
        offers: 'TICKETS',
        country: 'NP',
      });
    });
  });

  it('starts in the country of the phone’s zone, and takes a venue and another country', async () => {
    const { onCreate } = await openForm({ timeZone: 'Europe/London' });

    await fireEvent.changeText(screen.getByLabelText('Organisation name'), 'Thames Hall');
    await fireEvent.press(screen.getByLabelText('A venue'));
    await pick('Country', 'Australia');
    await fireEvent.press(screen.getByText('Create organisation'));

    expect(screen.getByText(/Take hall bookings/)).toBeTruthy();
    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({ offers: 'VENUE', country: 'AU' }),
      );
    });
  });

  it('keeps an address typed by hand, whatever the name becomes', async () => {
    const { onCreate } = await openForm();

    await fireEvent.press(screen.getByLabelText('Change the page address'));
    await fireEvent.changeText(screen.getByLabelText('Page address'), 'himal');
    await fireEvent.changeText(screen.getByLabelText('Organisation name'), 'Himal Sounds');
    await fireEvent.press(screen.getByText('Create organisation'));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ slug: 'himal' }));
    });
  });

  it('says the address is taken on its own field', async () => {
    await openForm({ onCreate: jest.fn(() => Promise.resolve({ slugTaken: true } as const)) });

    await fireEvent.changeText(screen.getByLabelText('Organisation name'), 'Riverside Events');
    await fireEvent.press(screen.getByText('Create organisation'));

    expect(await screen.findByText('That page address is taken. Try another.')).toBeTruthy();
    expect(screen.getByLabelText('Page address')).toBeTruthy();
  });

  it('asks for a name, and opens the terms', async () => {
    const { onCreate, onOpenTerms } = await openForm();

    await fireEvent.press(screen.getByText('Create organisation'));
    await fireEvent.press(screen.getByText('Organiser terms'));

    expect(await screen.findByText(NAME_NEEDED)).toBeTruthy();
    expect(onCreate).not.toHaveBeenCalled();
    expect(onOpenTerms).toHaveBeenCalledWith('organiser-terms');
  });
});
