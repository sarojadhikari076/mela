import { describe, expect, it, jest } from '@jest/globals';
import type { ScheduleInput } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { ScheduleForm } from './schedule-form';

async function renderSchedule(quotedTotalMinor: number | null = 76_640_000) {
  const onSend = jest.fn<(body: ScheduleInput) => Promise<string | null>>(() =>
    Promise.resolve(null),
  );

  await renderScreen(
    <ScheduleForm
      familyName="Magar family"
      onSend={onSend}
      payers={[]}
      quotedTotalMinor={quotedTotalMinor}
      terms={{ advanceBp: 3_000, balanceDueDays: 7 }}
      totalMinor={null}
    />,
  );

  return onSend;
}

describe('a payment schedule (decision 722)', () => {
  it("keeps the accepted quote's total, and says what the terms decide", async () => {
    await renderSchedule();

    expect(screen.getByDisplayValue('766400.00')).toBeTruthy();
    expect(screen.getByText('The accepted quote’s total, VAT included')).toBeTruthy();
    expect(
      screen.getByText(
        'From your booking terms: the advance (30%) is due today, and the balance 7 days before the function.',
      ),
    ).toBeTruthy();
  });

  it('splits it between the family’s payers, as shares that make the whole', async () => {
    const onSend = await renderSchedule();

    await fireEvent.changeText(screen.getByDisplayValue('Magar family'), 'Ram Magar');
    await fireEvent.changeText(screen.getByDisplayValue('100'), '60');
    await fireEvent.press(screen.getByText('Add a payer'));
    await fireEvent.changeText(screen.getAllByLabelText('Name')[1] as never, 'Sita Magar');
    await fireEvent.changeText(screen.getAllByLabelText('Share (%)')[1] as never, '30');
    await fireEvent.press(screen.getByText('Save the schedule'));

    expect(await screen.findByText('The shares must add up to 100%')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByDisplayValue('30'), '40');
    await fireEvent.press(screen.getByText('Save the schedule'));

    expect(onSend).toHaveBeenCalledWith({
      totalMinor: 76_640_000,
      between: [],
      payers: [
        { name: 'Ram Magar', shareBp: 6_000 },
        { name: 'Sita Magar', shareBp: 4_000 },
      ],
    });
  });
});
