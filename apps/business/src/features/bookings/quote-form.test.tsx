import { describe, expect, it, jest } from '@jest/globals';
import type { QuoteValues, VenueSetup } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { MAGAR_HELD } from '../../../test/fixtures/booking';
import { renderScreen } from '../../../test/render';

import { QuoteForm } from './quote-form';

const STANDARD = '019a0000-0000-7000-8000-000000000051';
const STAGE = '019a0000-0000-7000-8000-000000000061';

/** The parts of a venue's setup a quote chooses from. */
const SETUP = {
  currency: 'NPR',
  packages: [{ id: STANDARD, name: 'Standard', pricePerPlateMinor: 195_000 }],
  addOns: [{ id: STAGE, name: 'Stage decoration', priceMinor: 3_500_000, per: 'BOOKING' }],
} as unknown as VenueSetup;

describe('a quote from the price card (decision 998)', () => {
  it('chooses a package, plates, add-ons and a discount, and the server prices them', async () => {
    const onSend = jest.fn<(values: QuoteValues) => Promise<string | null>>(() =>
      Promise.resolve(null),
    );

    await renderScreen(
      <QuoteForm booking={{ ...MAGAR_HELD, guests: 300 }} onSend={onSend} setup={SETUP} />,
    );

    expect(screen.getByDisplayValue('300')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Add-ons, None'));
    await fireEvent.press(await screen.findByText('Stage decoration · Rs 35,000 once'));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent.changeText(screen.getByLabelText('Discount (Rs)'), '5000');
    await fireEvent.press(screen.getByText('Make a quote'));

    expect(onSend).toHaveBeenCalledWith({
      packageId: STANDARD,
      plates: '300',
      addOnIds: [STAGE],
      discount: '5000',
    });
  });

  it('refuses plates that aren’t a number, and says why the API refused', async () => {
    const onSend = jest.fn<(values: QuoteValues) => Promise<string | null>>(() =>
      Promise.resolve('Save the venue’s booking terms first, so a hold knows how long it lasts'),
    );

    await renderScreen(<QuoteForm booking={MAGAR_HELD} onSend={onSend} setup={SETUP} />);
    await fireEvent.changeText(screen.getByLabelText('Plates'), 'lots');
    await fireEvent.press(screen.getByText('Make a quote'));

    expect(await screen.findByText('Enter a number of plates')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Plates'), '250');
    await fireEvent.press(screen.getByText('Make a quote'));

    expect(
      await screen.findByText(
        'Save the venue’s booking terms first, so a hold knows how long it lasts',
      ),
    ).toBeTruthy();
  });
});
