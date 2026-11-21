import { describe, expect, it, jest } from '@jest/globals';
import type { OrderDetail } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { BuyerForm, HolderForm, type BuyerFormProps, type HolderFormProps } from './order-forms';

const TICKET = {
  id: '019a0000-0000-7000-8000-000000000001',
  orderItemId: '019a0000-0000-7000-8000-000000000002',
  name: 'Front of stage',
  manualCode: 'HXEQACKT',
  status: 'VALID',
  isRefunding: false,
  holderName: 'Grace Patel',
  attendeeName: '',
  attendeeEmail: '',
  attendeeEmailedAt: null,
  admittedAt: null,
} as OrderDetail['tickets'][number];

const ORDER = {
  email: 'grace@example.com',
  phone: '',
  nameFields: { firstName: 'Grace', lastName: 'Patel' },
  addressFields: { addressLine1: '', addressLine2: '', city: '', postcode: '', country: '' },
} as unknown as OrderDetail;

describe('changing an order in Mela Business (M5)', () => {
  it('names who a ticket is for, and sends it once there is an email to send it to', async () => {
    const onSave = jest.fn<HolderFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<HolderForm onSave={onSave} ticket={TICKET} />);

    expect(screen.getByText('Save and email ticket')).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Asha Patel');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'asha@example.com');
    await fireEvent.press(screen.getByText('Save and email ticket'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ name: 'Asha Patel', email: 'asha@example.com' }, true);
    });
  });

  it('refuses an email that isn’t one, and saves the buyer’s details as checkout asks', async () => {
    const onSave = jest.fn<BuyerFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<BuyerForm onSave={onSave} order={ORDER} />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'not an email');
    await fireEvent.press(screen.getByText('Save details'));

    await waitFor(() => {
      expect(
        screen.getByText('Enter an email address like you@example.com, or leave it out'),
      ).toBeTruthy();
    });
    expect(onSave).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Email'), 'grace.patel@example.com');
    await fireEvent.changeText(screen.getByLabelText('Country'), 'np');
    await fireEvent.press(screen.getByText('Save details'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Grace',
          lastName: 'Patel',
          email: 'grace.patel@example.com',
          country: 'NP',
        }),
      );
    });
  });
});
