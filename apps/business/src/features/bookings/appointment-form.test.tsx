import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { AppointmentForm, tomorrowAtEleven, type AppointmentValues } from './appointment-form';

/** 21 November 2026, late evening in London: already the 22nd in Nepal. */
const NOW = new Date('2026-11-21T22:30:00.000Z');

describe('a visit or tasting (decision 997)', () => {
  it("starts tomorrow at eleven by Nepal's clock, whatever the phone's", () => {
    expect(tomorrowAtEleven(NOW).toISOString()).toBe('2026-11-23T05:15:00.000Z');
  });

  it('books a tasting with its note, and says why the API refused one', async () => {
    const onSend = jest.fn<(values: AppointmentValues) => Promise<string | null>>(() =>
      Promise.resolve('You don’t have permission to do that'),
    );

    await renderScreen(<AppointmentForm now={NOW} onSend={onSend} />);
    await fireEvent.press(screen.getByText('Tasting'));
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Bring the menu card');
    await fireEvent.press(screen.getByText('Add visit or tasting'));

    expect(onSend).toHaveBeenCalledWith({
      kind: 'TASTING',
      at: new Date('2026-11-23T05:15:00.000Z'),
      note: 'Bring the menu card',
    });
    expect(await screen.findByText('You don’t have permission to do that')).toBeTruthy();
  });
});
