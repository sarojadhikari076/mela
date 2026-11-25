import { describe, expect, it, jest } from '@jest/globals';
import type {
  Headcount,
  Occasion,
  OccasionPlan,
  OccasionVendorList,
  PlanTask,
} from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { OccasionScreen } from './occasion-screen';

const task = (id: string, change: Partial<PlanTask> = {}): PlanTask => ({
  id,
  key: null,
  title: id,
  due: null,
  daysBefore: null,
  assignee: null,
  doneAt: null,
  ...change,
});

const pasni = (access: Occasion['access']): Occasion => ({
  id: '0f3f6d1e-5b9c-4c41-9d0e-3b2f8e7a1c55',
  kind: 'PASNI',
  title: '',
  status: 'PLANNING',
  date: null,
  setting: 'HOME',
  place: { localLevelId: 316, ward: 4 },
  guestEstimate: 120,
  budgetMinor: null,
  currency: 'NPR',
  venueBooked: false,
  access,
  ceremonies: [],
  createdAt: '2026-11-24T00:00:00.000Z',
});

const plan = (tasks: PlanTask[]): OccasionPlan => ({ tasks, people: [] });

type ShowArgs = { vendors?: OccasionVendorList | null; headcount?: Headcount | null };

function show(
  occasion: Occasion,
  tasks: PlanTask[],
  { vendors = null, headcount = null }: ShowArgs = {},
) {
  const onTick = jest.fn();
  const onOpenGuests = jest.fn();

  return {
    onTick,
    onOpenGuests,
    render: (onAdd = jest.fn()) =>
      renderScreen(
        <OccasionScreen
          headcount={headcount}
          isRefreshing={false}
          occasion={occasion}
          plan={plan(tasks)}
          vendors={vendors}
          onAdd={onAdd}
          onChange={jest.fn()}
          onInvite={jest.fn()}
          onOpenGuests={onOpenGuests}
          onRefresh={jest.fn()}
          onRemove={jest.fn()}
          onTick={onTick}
        />,
      ),
  };
}

describe('a function planned on Mela, on the phone (decision 1114)', () => {
  it('lets the host tick off any task, and counts what is done', async () => {
    const { onTick, render } = show(
      pasni({ memberId: 'host', role: 'HOST', name: '', permissions: [] }),
      [task('Book the pandit'), task('Buy the plate', { doneAt: '2026-11-24T10:00:00.000Z' })],
    );

    await render();

    expect(screen.getByText('Pasni')).toBeTruthy();
    expect(screen.getByText('Day not fixed yet')).toBeTruthy();
    expect(screen.getByText('120 guests')).toBeTruthy();
    expect(screen.queryByText('Buy the plate')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Mark Book the pandit done'));

    expect(onTick).toHaveBeenCalledWith(expect.objectContaining({ id: 'Book the pandit' }), true);
  });

  it('lets a co-host tick off only the task given to them, and says who they are', async () => {
    const { onTick, render } = show(
      pasni({ memberId: 'mama', role: 'COHOST', name: 'Ram Mama', permissions: [] }),
      [
        task('Collect the topi', { assignee: { id: 'mama', name: 'Ram Mama', role: 'COHOST' } }),
        task('Book the pandit'),
      ],
    );

    await render();

    expect(screen.getByText('You’re here as Ram Mama, added by the host.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Mark Book the pandit done'));
    expect(onTick).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Mark Collect the topi done'));
    expect(onTick).toHaveBeenCalledWith(expect.objectContaining({ id: 'Collect the topi' }), true);
  });

  it('lets a planner add a task, and tick a done one back on from under the list', async () => {
    const onAdd = jest.fn();
    const { onTick, render } = show(
      pasni({ memberId: 'host', role: 'HOST', name: '', permissions: [] }),
      [task('Buy the plate', { doneAt: '2026-11-24T10:00:00.000Z' })],
    );

    await render(onAdd);
    await fireEvent.press(screen.getByText('Add'));
    expect(onAdd).toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Show the done ones (1)'));
    await fireEvent.press(screen.getByLabelText('Mark Buy the plate not done'));

    expect(onTick).toHaveBeenCalledWith(expect.objectContaining({ id: 'Buy the plate' }), false);
  });
});

describe('a function’s guests on the phone (decision 1121)', () => {
  const headcount: Headcount = {
    households: 3,
    invited: 14,
    answered: 2,
    coming: 4,
    awaiting: 1,
    awaitingInvited: 6,
    guaranteeBy: null,
    isOpen: true,
    arrived: null,
  };

  it('shows whoever invites the headcount, and opens the households from it', async () => {
    const { onOpenGuests, render } = show(
      pasni({ memberId: 'host', role: 'HOST', name: '', permissions: [] }),
      [],
      { headcount },
    );

    await render();

    expect(screen.getByText('4 coming')).toBeTruthy();
    await fireEvent.press(screen.getByText('Households'));
    expect(onOpenGuests).toHaveBeenCalled();
  });

  it('shows no guests to a co-host without GUESTS', async () => {
    const { render } = show(
      pasni({ memberId: 'cohost', role: 'COHOST', name: 'Ram Mama', permissions: ['PLAN'] }),
      [],
    );

    await render();

    expect(screen.queryByText('Households')).toBeNull();
  });
});
