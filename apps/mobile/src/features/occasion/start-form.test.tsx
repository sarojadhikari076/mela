import { describe, expect, it, jest } from '@jest/globals';
import type { CreateOccasion } from '@mela/contracts';
import { bsDate, dateInNepal } from '@mela/i18n';
import { fireEvent, screen } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';
import type { PlaceOption } from '../../shared/place-words';

import { StartForm, type StartFormProps } from './start-form';

const PLACES: PlaceOption[] = [
  { value: '316', label: 'Budhanilkantha', description: 'Kathmandu', wards: 5 },
  { value: '318', label: 'Lalitpur', description: 'Lalitpur', wards: 5 },
];
const LAKH_MINOR = 100_000 * 100;
const DAY_MS = 86_400_000;

function show(props: Partial<StartFormProps> = {}) {
  const onStart = jest.fn<(input: CreateOccasion) => Promise<string | null>>(() =>
    Promise.resolve(null),
  );

  return {
    onStart,
    render: () =>
      renderScreen(
        <StartForm
          kind="PUJA"
          language="en"
          onKind={jest.fn()}
          onStart={onStart}
          places={PLACES}
          saait={[]}
          {...props}
        />,
      ),
  };
}

describe('starting a function on the phone (decision 1115)', () => {
  it('asks what is being planned before anything is sent', async () => {
    const { onStart, render } = show({ kind: null });

    await render();
    await fireEvent.press(screen.getByText('Start planning'));

    expect(await screen.findByText('Choose what you’re planning.')).toBeTruthy();
    expect(onStart).not.toHaveBeenCalled();
  });

  it('starts a puja at home with its ward, its size typed in Nepali digits too', async () => {
    const { onStart, render } = show();

    await render();
    await pick('Where', 'At home');
    await fireEvent.press(screen.getByText('Start planning'));
    expect(await screen.findByText('Choose the municipality for a function at home.')).toBeTruthy();

    await pick('Municipality', 'Budhanilkantha');
    await pick('Ward', '4');
    await fireEvent.changeText(screen.getByLabelText('Guests, roughly'), '२५०');
    await fireEvent.changeText(screen.getByLabelText('Budget, in lakh'), '8.5');
    await fireEvent.press(screen.getByText('Start planning'));

    expect(onStart).toHaveBeenCalledWith({
      kind: 'PUJA',
      title: '',
      date: null,
      setting: 'HOME',
      place: { localLevelId: 316, ward: 4 },
      guestEstimate: 250,
      budgetMinor: 8.5 * LAKH_MINOR,
    });
  });

  it('takes a saait day, said in Bikram Sambat, and refuses a budget that isn’t a sum', async () => {
    const saait = dateInNepal(new Date(Date.now() + 40 * DAY_MS));
    const { onStart, render } = show({ kind: 'WEDDING', saait: [saait] });

    await render();
    await pick('Day', bsDate(saait, 'en'));
    await fireEvent.changeText(screen.getByLabelText('Budget, in lakh'), 'lots');
    await fireEvent.press(screen.getByText('Start planning'));

    expect(await screen.findByText('Enter the budget in lakh, like 8 or 0.5.')).toBeTruthy();
    expect(onStart).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Budget, in lakh'), '35');
    await fireEvent.press(screen.getByText('Start planning'));

    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'WEDDING', date: saait, budgetMinor: 35 * LAKH_MINOR }),
    );
  });
});
