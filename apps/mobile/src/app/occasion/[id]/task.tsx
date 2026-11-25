import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { TaskForm, type TaskInput } from '../../../features/occasion/task-form';
import { type OccasionSheetArgs, OccasionSheet } from '../../../shared/family/occasion-sheet';
import {
  addTask,
  changeTask,
  occasionKeys,
  occasionPlanQuery,
} from '../../../shared/family/occasions-api';
import { useProblemWords } from '../../../shared/problem-words';

type TaskProps = OccasionSheetArgs & { taskId?: string };

/** The form, once the plan it changes is known. */
function Task({ proof, occasionId, taskId }: TaskProps) {
  const t = useTranslations('occasion.task');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const plan = useQuery(occasionPlanQuery(proof, occasionId));
  const task = plan.data?.tasks.find(({ id }) => id === taskId);

  if (plan.data === undefined || (taskId !== undefined && task === undefined)) {
    return null;
  }

  const save = async (input: TaskInput) => {
    // Nothing changed: nothing to send.
    if (task !== undefined && Object.keys(input).length === 0) {
      router.back();

      return null;
    }

    const result =
      task === undefined
        ? await addTask(proof, occasionId, { title: input.title ?? '', ...input })
        : await changeTask(proof, occasionId, task.id, input);

    if (!result.ok) {
      return problemWords(result);
    }

    await queryClient.invalidateQueries({ queryKey: occasionKeys.plan(proof.phone, occasionId) });
    toast.show({ variant: 'success', label: task === undefined ? t('added') : t('saved') });
    router.back();

    return null;
  };

  return <TaskForm onSave={save} people={plan.data.people} task={task} />;
}

/**
 * Adding a task to a function's plan, or changing one, as a fitted sheet over the function
 * (decision 1117): what to do, who has it, and by when.
 */
export default function TaskRoute() {
  const t = useTranslations('occasion.task');
  const { taskId } = useLocalSearchParams<{ taskId?: string }>();

  return (
    <OccasionSheet title={taskId === undefined ? t('addTitle') : t('changeTitle')}>
      {(args) => <Task {...args} taskId={taskId} />}
    </OccasionSheet>
  );
}
