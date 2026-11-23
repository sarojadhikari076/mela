import { describe, expect, it, jest } from '@jest/globals';
import type { ReporterIssue } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { RefreshControl } from 'react-native';

import { renderScreen } from '../../../test/render';

import { ProblemScreen, type ProblemScreenProps } from './problem-screen';
import { ReportForm, type ReportFormProps } from './report-form';

const FIELDS = {
  kind: null,
  happened: '',
  name: 'Grace Hopper',
  email: 'grace@example.com',
  phone: '',
};

const sends = () => jest.fn<ReportFormProps['onSend']>(() => Promise.resolve(null));
const replies = () => jest.fn<ProblemScreenProps['onReply']>(() => Promise.resolve(null));

function showForm(onSend = sends()) {
  return renderScreen(
    <ReportForm
      emergencyNumber="999"
      initial={FIELDS}
      isSignedIn
      onSend={onSend}
      organiserName="Riverside Festival"
    />,
  );
}

const ISSUE: ReporterIssue = {
  reference: 'IR-7KQ2M9',
  kind: 'LOST_ITEM',
  status: 'OPEN',
  summary: 'Lost a blue rucksack',
  details: 'Lost a blue rucksack\nBy the main stage bar, around 9pm.',
  item: '',
  location: '',
  eventName: 'Riverside Festival',
  eventSlug: 'riverside-festival',
  organiserName: 'Riverside Live',
  createdAt: '2026-11-23T18:00:00.000Z',
  canReply: true,
  messages: [
    {
      id: '019a0000-0000-7000-8000-000000000001',
      authorType: 'STAFF',
      authorName: 'Mani',
      body: 'We have it at the information tent.',
      createdAt: '2026-11-23T18:30:00.000Z',
    },
  ],
};

describe('reporting a problem from an order (doc 23’s B6)', () => {
  it('asks what it’s about and what happened before it sends anything', async () => {
    const onSend = sends();

    await showForm(onSend);
    await fireEvent.press(screen.getByText('Send report'));

    expect(await screen.findByText('Choose what it’s about')).toBeTruthy();
    expect(screen.getByText('Say in a few words what happened')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('sends the kind, the words and how to reach the buyer, with the emergency line above', async () => {
    const onSend = sends();

    await showForm(onSend);

    expect(screen.getByText(/Call 999 now/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Lost something'));
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'Lost a blue rucksack');
    await fireEvent.press(screen.getByText('Send report'));

    await waitFor(() => {
      expect(onSend).toHaveBeenCalledWith({
        ...FIELDS,
        kind: 'LOST_ITEM',
        happened: 'Lost a blue rucksack',
      });
    });
  });
});

describe('a problem’s thread', () => {
  it('shows the buyer’s own words on their side and the organiser’s reply on theirs', async () => {
    await renderScreen(
      <ProblemScreen
        issue={ISSUE}
        onReply={replies()}
        refreshControl={<RefreshControl refreshing={false} />}
      />,
    );

    expect(screen.getByText(/By the main stage bar/)).toBeTruthy();
    expect(screen.getByText('We have it at the information tent.')).toBeTruthy();
    expect(screen.getByText(/^Mani · /)).toBeTruthy();
    expect(screen.getByText(/^You · /)).toBeTruthy();
  });

  it('sends the buyer’s answer, and takes none once the report is closed', async () => {
    const onReply = replies();
    const refresh = <RefreshControl refreshing={false} />;
    const view = await renderScreen(
      <ProblemScreen issue={ISSUE} onReply={onReply} refreshControl={refresh} />,
    );

    await fireEvent.changeText(screen.getByLabelText('Your reply'), ' Thank you, coming now ');
    await fireEvent.press(screen.getByText('Send reply'));

    await waitFor(() => {
      expect(onReply).toHaveBeenCalledWith('Thank you, coming now');
    });

    await view.rerender(
      <ProblemScreen
        issue={{ ...ISSUE, status: 'CLOSED', canReply: false }}
        onReply={onReply}
        refreshControl={refresh}
      />,
    );

    expect(screen.queryByText('Send reply')).toBeNull();
    expect(screen.getByText(/This report is closed/)).toBeTruthy();
  });
});
