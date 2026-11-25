import { describe, expect, it, jest } from '@jest/globals';
import type { OccasionPlan, PlanTask } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { pick } from '../../../test/picker';
import { renderScreen } from '../../../test/render';

import { TaskForm, type TaskInput } from './task-form';

/** Two pickers and a sheet each: past Jest's five seconds when the machine is busy. */
const PICKS_MS = 20_000;

const PEOPLE: OccasionPlan['people'] = [
  { id: '0f3f6d1e-5b9c-4c41-9d0e-3b2f8e7a1c01', name: '', role: 'HOST' },
  { id: '0f3f6d1e-5b9c-4c41-9d0e-3b2f8e7a1c02', name: 'Ram Mama', role: 'COHOST' },
];

const pandit: PlanTask = {
  id: '0f3f6d1e-5b9c-4c41-9d0e-3b2f8e7a1c55',
  key: 'BOOK_PANDIT',
  title: '',
  due: '2026-12-20',
  daysBefore: 30,
  assignee: null,
  doneAt: null,
};

function show(task?: PlanTask) {
  const onSave = jest.fn<(input: TaskInput) => Promise<string | null>>(() => Promise.resolve(null));

  return {
    onSave,
    render: () => renderScreen(<TaskForm onSave={onSave} people={PEOPLE} task={task} />),
  };
}

describe('a task of the plan on the phone (decision 1117)', () => {
  it(
    'asks what to do, then adds it for whoever it is given to',
    async () => {
      const { onSave, render } = show();

      await render();
      await fireEvent.press(screen.getByText('Save'));

      expect(await screen.findByText('Say what to do.')).toBeTruthy();
      expect(onSave).not.toHaveBeenCalled();

      await fireEvent.changeText(screen.getByLabelText('Task'), 'Collect the dhaka topi');
      await pick('Who does it', 'Ram Mama');
      await fireEvent.press(screen.getByText('Save'));

      expect(onSave).toHaveBeenCalledWith({
        title: 'Collect the dhaka topi',
        dueOn: null,
        assigneeId: PEOPLE[1]?.id,
      });
    },
    PICKS_MS,
  );

  it(
    'changes only what changed, so a checklist task keeps its words and its moving day',
    async () => {
      const { onSave, render } = show(pandit);

      await render();
      await pick('Who does it', 'The host');
      await fireEvent.press(screen.getByText('Save'));

      expect(onSave).toHaveBeenCalledWith({ assigneeId: PEOPLE[0]?.id });
    },
    PICKS_MS,
  );
});
