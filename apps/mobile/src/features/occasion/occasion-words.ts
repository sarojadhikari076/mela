import type { Occasion, PlanTask } from '@mela/contracts';
import { dateInNepal, formatLakh } from '@mela/i18n';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

const DAYS_IN_MONTH = 30;
const DAYS_IN_WEEK = 7;
const MONTHS_FROM = 60;
const WEEKS_FROM = 14;

/** When a task is due, said the way the storefront says it (decision 1110). */
export type TaskWhen = { text: string; tone: 'danger' | null };

/** A function's words on the phone: its name, a task's, by when, and its sums in lakh. */
export function useOccasionWords() {
  const t = useTranslations('occasion');
  const words = useFunctionWords();
  const today = dateInNepal(new Date());

  return {
    ...words,
    name: ({ title, kind }: Pick<Occasion, 'title' | 'kind'>) => title || t(`kind.${kind}`),
    task: ({ title, key }: Pick<PlanTask, 'title' | 'key'>) =>
      title || (key ? t(`taskKey.${key}`) : ''),
    lakh: (amountMinor: number) => formatLakh(amountMinor, words.language),
    when: (task: PlanTask, startedOn: string): TaskWhen | null => {
      if (task.due !== null) {
        if (task.doneAt === null && task.due < today) {
          return task.due < startedOn
            ? { text: t('soon'), tone: null }
            : { text: t('overdue', { day: words.bs(task.due) }), tone: 'danger' };
        }

        return { text: t('dueBy', { day: words.bs(task.due) }), tone: null };
      }

      const days = task.daysBefore;

      if (days === null) {
        return null;
      }

      const [key, count] =
        days >= MONTHS_FROM
          ? (['monthsBefore', Math.round(days / DAYS_IN_MONTH)] as const)
          : days >= WEEKS_FROM
            ? (['weeksBefore', Math.round(days / DAYS_IN_WEEK)] as const)
            : (['before', days] as const);

      return {
        text: t(key, { count }).replace(String(count), words.digits(String(count))),
        tone: null,
      };
    },
  };
}
