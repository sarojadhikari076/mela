'use client';

import { Paragraph } from '@heroui/react';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ComponentProps } from 'react';

export type ConfirmDialogProps = {
  title: string;
  body: string;
  confirm: string;
  /** What declining is called. "Keep" suits taking something away, and little else. */
  cancel?: string;
  /** `danger` for anything that removes or stops; `accent` for putting something back. */
  status?: ComponentProps<typeof ConfirmSheet>['status'];
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
};

/**
 * The shared "are you sure, and here's what went wrong if it didn't work" question: the shape most
 * callers want, over `ConfirmSheet`, which is the sheet itself.
 *
 * `onConfirm` resolves to what went wrong, or null when it worked.
 *
 * **A confirmed action closes at once, without the exit animation.** Every other way out of the
 * sheet -- the cancel button, Escape, a swipe down, the backdrop -- hands over after React Aria
 * has finished scrolling the panel off its edge. Succeeding is different: the list behind this is
 * already reloading, and sliding a sheet out over content that is changing underneath reads as a
 * glitch rather than a flourish.
 */
export function ConfirmDialog({
  title,
  body,
  confirm,
  cancel,
  status = 'danger',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const t = useTranslations('common');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run() {
    setIsBusy(true);

    const failure = await onConfirm();

    setIsBusy(false);
    setProblem(failure);

    if (!failure) {
      onClose();
    }
  }

  return (
    <ConfirmSheet
      cancel={cancel ?? t('keep')}
      confirm={confirm}
      isPending={isBusy}
      status={status}
      title={title}
      onClose={onClose}
      onConfirm={() => {
        void run();
      }}
    >
      <Paragraph size="sm">{body}</Paragraph>
      {problem && <Problem message={problem} />}
    </ConfirmSheet>
  );
}
