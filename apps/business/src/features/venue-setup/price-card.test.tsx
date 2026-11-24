import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { AddOnForm, type AddOnFormProps } from './add-on-form';
import { PackageForm, type PackageFormProps } from './package-form';
import { PeakForm, type PeakFormProps } from './peak-form';
import { TermsForm, type TermsFormProps } from './terms-form';

describe('the price card', () => {
  it('starts the first package as Standard over 250 plates, and drops empty menu lines', async () => {
    const onSave = jest.fn<PackageFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<PackageForm currency="NPR" isFirst item={undefined} onSave={onSave} />);
    await fireEvent.changeText(screen.getByLabelText('Price a plate'), '1950');
    await fireEvent.press(screen.getByText('Add a dish'));
    await fireEvent.changeText(screen.getByLabelText('Dish 1'), ' Jeera rice ');
    await fireEvent.press(screen.getByText('Add a dish'));
    await fireEvent.press(screen.getByText('Add package'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        name: 'Standard',
        pricePerPlateMinor: 195_000,
        minimumPlates: 250,
        includesHall: true,
        menu: ['Jeera rice'],
      });
    });
  });

  it('asks for a price a plate', async () => {
    const onSave = jest.fn<PackageFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(
      <PackageForm currency="NPR" isFirst={false} item={undefined} onSave={onSave} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Deluxe');
    await fireEvent.changeText(screen.getByLabelText('At least (plates)'), '300');
    await fireEvent.press(screen.getByText('Add package'));

    expect(await screen.findByText('Enter a price a plate, like 1950')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('prices an add-on for every plate', async () => {
    const onSave = jest.fn<AddOnFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<AddOnForm currency="NPR" item={undefined} onSave={onSave} />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Mocktails');
    await fireEvent.changeText(screen.getByLabelText('Price'), '150');
    await fireEvent.press(screen.getByText('For every plate'));
    await fireEvent.press(screen.getByText('Add an add-on'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ name: 'Mocktails', priceMinor: 15_000, per: 'PLATE' });
    });
  });

  it('raises prices across the months ticked, in the year’s order, and needs one', async () => {
    const onSave = jest.fn<PeakFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<PeakForm item={undefined} onSave={onSave} />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Wedding season');
    await fireEvent.press(screen.getByText('In these months'));
    await fireEvent.changeText(screen.getByLabelText('More by (%)'), '25');
    await fireEvent.press(screen.getByText('Add peak price'));

    expect(await screen.findByText('Choose at least one month')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Months, None'));
    await fireEvent.press(await screen.findByText('Magh'));
    await fireEvent.press(screen.getByText('Mangsir'));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent.press(screen.getByText('Add peak price'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        name: 'Wedding season',
        appliesTo: 'MONTHS',
        months: [8, 10],
        upliftBp: 2500,
        minimumPlates: null,
      });
    });
  });
});

describe('the booking terms', () => {
  it('start from suggestions, saying so, and save them as basis points and days', async () => {
    const onSave = jest.fn<TermsFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<TermsForm onSave={onSave} terms={null} />);
    await fireEvent.press(screen.getByText('Save terms'));

    expect(
      screen.getByText(
        'These are suggested terms to start from, not yet saved. Change them to yours and save.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        advanceBp: 3000,
        balanceDueDays: 7,
        holdDays: 3,
        guaranteeDays: 3,
        cancellation: [
          { daysBefore: 30, keepBp: 1000 },
          { daysBefore: 7, keepBp: 5000 },
        ],
        notes: '',
      });
    });
  });

  it('won’t keep less the closer a cancellation is to the date', async () => {
    const onSave = jest.fn<TermsFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<TermsForm onSave={onSave} terms={null} />);
    const [, closer] = screen.getAllByLabelText('You keep (%)');

    if (closer === undefined) {
      throw new Error('The suggested terms have a second rule');
    }

    await fireEvent.changeText(closer, '5');
    await fireEvent.press(screen.getByText('Save terms'));

    expect(
      await screen.findByText('Keep more, not less, the closer a cancellation is to the date'),
    ).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});
