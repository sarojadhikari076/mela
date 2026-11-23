import { describe, expect, it, jest } from '@jest/globals';
import type { AddSaaitDates, CreateAnnouncement } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { moved } from './featured-order';
import { NoticeForm } from './notice-form';
import { SaaitForm } from './saait-form';
import { SettingForm } from './setting-form';

describe('the console’s Platform section (decision 1032)', () => {
  it('changes a hold by the setting’s own rule, with a reason', async () => {
    const onSave = jest.fn((_value: unknown, _reason: string) => Promise.resolve(null));

    await renderScreen(<SettingForm onSave={onSave} settingKey="payouts.holdDaysNew" value={7} />);

    await fireEvent.changeText(screen.getByDisplayValue('7'), '120');
    await fireEvent.changeText(screen.getByLabelText('Why'), 'Longer holds while we check');
    await fireEvent.press(screen.getByText('Save'));
    expect(onSave).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByDisplayValue('120'), '10');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(10, 'Longer holds while we check');
    });
  });

  it('switches a feature off for everyone', async () => {
    const onSave = jest.fn((_value: unknown, _reason: string) => Promise.resolve(null));

    await renderScreen(<SettingForm onSave={onSave} settingKey="features" value={{}} />);

    await fireEvent(screen.getByLabelText('Tickets by SMS'), 'selectedChange', false);
    await fireEvent.changeText(screen.getByLabelText('Why'), 'Sparrow is down this week');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ sms: false }),
        'Sparrow is down this week',
      );
    });
  });

  it('adds a month’s saait days as a pandit lists them', async () => {
    const onAdd = jest.fn((_input: AddSaaitDates) => Promise.resolve(null));

    await renderScreen(<SaaitForm onAdd={onAdd} year={2083} />);

    await fireEvent.changeText(screen.getByLabelText('Days'), '3, 4 12');
    await fireEvent.press(screen.getByText('Add dates'));
    await waitFor(() => {
      expect(onAdd).toHaveBeenCalledWith({
        kind: 'MARRIAGE',
        year: 2083,
        month: 1,
        days: [3, 4, 12],
      });
    });
  });

  it('won’t publish a notice without its words in both languages', async () => {
    const onPublish = jest.fn((_input: CreateAnnouncement) => Promise.resolve(null));

    await renderScreen(<NoticeForm onPublish={onPublish} />);
    await fireEvent.changeText(screen.getByLabelText('Title in English'), 'Payouts a day late');
    await fireEvent.press(screen.getByText('Publish notice'));

    // Both messages are empty, so both say so.
    expect(await screen.findAllByText('Write the message')).toHaveLength(2);
    expect(onPublish).not.toHaveBeenCalled();
  });

  it('moves a featured event a place, and leaves the ends where they are', () => {
    expect(moved(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moved(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c']);
  });
});
