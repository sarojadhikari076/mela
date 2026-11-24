import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { TaxForm, type TaxFormProps } from './tax-form';

const saved = (settings: Parameters<TaxFormProps['onSave']>[0]) =>
  Promise.resolve({ saved: settings });

describe('Settings › Organisation › Tax', () => {
  it('registers for UK VAT at a rate, the number checked by HMRC’s rule', async () => {
    const onSave = jest.fn<TaxFormProps['onSave']>(saved);

    await renderScreen(
      <TaxForm
        canEdit
        currency="GBP"
        onSave={onSave}
        settings={{ vatNumber: null, vatRateBp: 0 }}
      />,
    );
    await fireEvent(screen.getByRole('switch'), 'press');
    await fireEvent.changeText(screen.getByLabelText('VAT number'), 'not a number');
    await fireEvent.press(screen.getByText('Save tax details'));

    expect(onSave).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('VAT number'), 'GB 123 4567 89');
    await pick('VAT rate', 'Reduced, 5%');
    await fireEvent.press(screen.getByText('Save tax details'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ vatNumber: 'GB123456789', vatRateBp: 500 });
    });
  });

  it('takes a Nepali PAN alone, with no VAT', async () => {
    const onSave = jest.fn<TaxFormProps['onSave']>(saved);

    await renderScreen(
      <TaxForm
        canEdit
        currency="NPR"
        onSave={onSave}
        settings={{ vatNumber: null, vatRateBp: 0 }}
      />,
    );
    await fireEvent(screen.getByRole('switch'), 'press');
    await fireEvent.changeText(screen.getByLabelText('PAN'), '123456789');
    await pick('VAT', 'PAN only, no VAT');
    await fireEvent.press(screen.getByText('Save tax details'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ vatNumber: '123456789', vatRateBp: 0 });
    });
  });

  it('says where it stands to a role that can’t change it', async () => {
    await renderScreen(
      <TaxForm
        canEdit={false}
        currency="GBP"
        onSave={jest.fn<TaxFormProps['onSave']>(saved)}
        settings={{ vatNumber: 'GB123456789', vatRateBp: 2000 }}
      />,
    );

    expect(screen.getByText('VAT registered as GB123456789, at 20%.')).toBeTruthy();
    expect(screen.queryByText('Save tax details')).toBeNull();
  });
});
