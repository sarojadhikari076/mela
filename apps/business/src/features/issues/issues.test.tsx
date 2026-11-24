import { describe, expect, it, jest } from '@jest/globals';
import type { EventView, IssueDetail, IssueSummary } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { IssueScreen, type IssueScreenProps } from './issue-screen';
import { IssuesScreen, type IssuesScreenProps } from './issues-screen';
import { LogForm, type LogFormProps } from './log-form';

const id = (n: number) => `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`;

const SUMMARY: IssueSummary = {
  id: id(1),
  reference: 'IR-7KQ2M9',
  eventId: id(10),
  eventName: 'Riverside Festival 2027',
  kind: 'LOST_ITEM',
  status: 'OPEN',
  priority: 'URGENT',
  source: 'BUYER',
  summary: 'Lost a blue rucksack by the main stage',
  item: 'Blue rucksack',
  reporterName: 'Priya Patel',
  assigneeId: null,
  assigneeName: '',
  needsReply: true,
  lastActivityAt: '2026-11-21T06:00:00.000Z',
  createdAt: '2026-11-21T05:00:00.000Z',
};

const DETAIL: IssueDetail = {
  ...SUMMARY,
  details: 'Left it by the bar at about nine.',
  location: 'Main stage bar',
  when: 'Saturday night',
  reporterEmail: 'priya@example.com',
  reporterPhone: '',
  orderId: null,
  orderCode: 'ML-B2TZAC',
  related: null,
  resolvedAt: null,
  messages: [
    {
      id: id(20),
      authorType: 'REPORTER',
      authorName: 'Priya Patel',
      body: 'It has my keys in it.',
      isInternal: false,
      createdAt: '2026-11-21T05:00:00.000Z',
    },
  ],
  version: 3,
};

async function openInbox(change: Partial<IssuesScreenProps> = {}) {
  const props: IssuesScreenProps = {
    header: null,
    search: '',
    onSearch: jest.fn(),
    status: 'ACTIVE',
    onStatus: jest.fn(),
    issues: [SUMMARY],
    failed: false,
    onRetry: jest.fn(),
    hasMore: false,
    onMore: jest.fn(),
    isRefreshing: false,
    onRefresh: jest.fn(),
    timeZone: 'Europe/London',
    onOpen: jest.fn(),
    ...change,
  };

  await renderScreen(<IssuesScreen {...props} />);

  return props;
}

async function openIssue(change: Partial<IssueScreenProps> = {}) {
  const props: IssueScreenProps = {
    issue: DETAIL,
    assignees: [{ userId: id(30), name: 'Dee Door' }],
    canWrite: true,
    timeZone: 'Europe/London',
    isBusy: false,
    onStatus: jest.fn(),
    onUrgent: jest.fn(),
    onAssign: jest.fn(),
    onSend: jest.fn<IssueScreenProps['onSend']>(() => Promise.resolve(null)),
    ...change,
  };

  await renderScreen(<IssueScreen {...props} />);

  return props;
}

describe('the Issues tab in Mela Business (M5)', () => {
  it('lists what’s still to do, urgent and waiting for a reply, and narrows by status', async () => {
    const { onOpen, onStatus } = await openInbox();

    expect(screen.getByText('Lost a blue rucksack by the main stage')).toBeTruthy();
    // How each stands leads its second line, in words as well as its tile's colour.
    expect(screen.getByText(/IR-7KQ2M9 · Lost something$/)).toBeTruthy();
    expect(screen.getByText(/^Urgent · /)).toBeTruthy();
    expect(screen.getByText(/Waiting for a reply · /)).toBeTruthy();

    await fireEvent.press(screen.getByText('Lost a blue rucksack by the main stage'));
    await fireEvent.press(screen.getByText('Everything'));

    expect(onOpen).toHaveBeenCalledWith(id(1));
    expect(onStatus).toHaveBeenCalledWith('ALL');
  });

  it('counts the list, and moves an issue on or flags it from its line', async () => {
    const onChange = jest.fn();

    await openInbox({ total: 1, onChange, isTab: true });

    expect(screen.getByText('1 issue')).toBeTruthy();

    const row = screen.getByRole('button', { name: /Lost a blue rucksack/ });
    const names = (row.props.accessibilityActions as { name: string }[]).map(({ name }) => name);

    expect(names).toEqual(['Open issue', 'Start', 'Resolve', 'Close', 'Not urgent']);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'Resolve' } });
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'Not urgent' } });

    expect(onChange).toHaveBeenCalledWith(SUMMARY, { status: 'RESOLVED' });
    expect(onChange).toHaveBeenCalledWith(SUMMARY, { priority: 'NORMAL' });
  });

  it('says there’s nothing to deal with when the inbox is clear', async () => {
    await openInbox({ issues: [] });

    expect(screen.getByText('Nothing to deal with')).toBeTruthy();
  });
});

describe('an issue in Mela Business (M5)', () => {
  it('shows the report and its thread, and moves it on, unmarks it and gives it to someone', async () => {
    const props = await openIssue();

    expect(screen.getByText('Main stage bar')).toBeTruthy();
    expect(screen.getByText('It has my keys in it.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Resolve'));
    await fireEvent(screen.getByLabelText('Urgent'), 'selectedChange', false);
    await pick('Assigned to', 'Dee Door');

    expect(props.onStatus).toHaveBeenCalledWith('RESOLVED');
    expect(props.onUrgent).toHaveBeenCalledWith(false);
    expect(props.onAssign).toHaveBeenCalledWith(id(30));
  });

  it('replies to the reporter, or leaves a note only the team sees', async () => {
    const props = await openIssue();

    await fireEvent.changeText(screen.getByLabelText('Reply'), 'We have it at the info tent.');
    await fireEvent.press(screen.getByText('Send reply'));

    await waitFor(() => {
      expect(props.onSend).toHaveBeenCalledWith('We have it at the info tent.', false);
    });

    await fireEvent.press(screen.getByText('Note'));
    await fireEvent.changeText(screen.getByLabelText('Note for the team'), 'Bar staff checked.');
    await fireEvent.press(screen.getByText('Add note'));

    await waitFor(() => {
      expect(props.onSend).toHaveBeenLastCalledWith('Bar staff checked.', true);
    });
  });

  it('only reads for a role that doesn’t work issues', async () => {
    await openIssue({ canWrite: false });

    expect(screen.queryByText('Resolve')).toBeNull();
    expect(screen.queryByText('Send reply')).toBeNull();
  });
});

describe('logging something in Mela Business (M5)', () => {
  it('logs an item handed in at the event chosen, and asks for a summary first', async () => {
    const onLog = jest.fn<LogFormProps['onLog']>(() => Promise.resolve(null));
    const events = [
      { id: id(10), name: 'Riverside Festival 2027' },
      { id: id(11), name: 'Riverside Lates' },
    ] as EventView[];

    await renderScreen(<LogForm events={events} onLog={onLog} />);
    await fireEvent.press(screen.getByText('Log it'));

    await waitFor(() => {
      expect(screen.getByText('Say in a few words what happened')).toBeTruthy();
    });

    await pick('Event', 'Riverside Lates');
    await fireEvent.changeText(screen.getByLabelText('Summary'), 'Blue rucksack handed in');
    await fireEvent.changeText(screen.getByLabelText('Where'), 'Main bar');
    await fireEvent.press(screen.getByText('Log it'));

    await waitFor(() => {
      expect(onLog).toHaveBeenCalledWith(
        id(11),
        expect.objectContaining({
          kind: 'FOUND_ITEM',
          summary: 'Blue rucksack handed in',
          location: 'Main bar',
        }),
      );
    });
  });
});
