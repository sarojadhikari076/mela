import { confirm } from '@mela/native/action-menu';
import { usePreventRemove } from 'expo-router';
import { useEffect, useRef } from 'react';
import type { FieldValues, FormState } from 'react-hook-form';
import { useTranslations } from 'use-intl';

/** Changes nobody has saved, and no save on its way: what keeps a form's screen from going. */
export function holdsScreen({
  isDirty,
  isSubmitting,
}: Pick<FormState<FieldValues>, 'isDirty' | 'isSubmitting'>): boolean {
  return isDirty && !isSubmitting;
}

/**
 * A form that asks before its changes are lost (decision 1070): Back, a swipe from the edge, or a
 * page sheet swiped down, while it holds changes it hasn't saved, asks "Discard your changes?",
 * as the dashboard's editors ask. Not while it is saving, so a form that goes back after its own
 * save isn't stopped by itself.
 */
export function useDiscardGuard<Values extends FieldValues>(formState: FormState<Values>): void {
  const t = useTranslations('discard');
  const release = useRef<() => void>(() => undefined);
  const letGo = usePreventRemove(holdsScreen(formState), ({ repeat }) => {
    confirm({
      title: t('title'),
      message: t('body'),
      yes: t('discard'),
      no: t('keep'),
      onYes: () => {
        release.current();
        repeat();
      },
    });
  });

  useEffect(() => {
    release.current = letGo;
  }, [letGo]);
}
