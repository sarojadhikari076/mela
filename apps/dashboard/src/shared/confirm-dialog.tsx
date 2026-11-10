'use client';

import { Paragraph } from '@heroui/react';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useState } from 'react';

export type ConfirmDialogProps = {
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
};

/**
 * The shared "are you sure, and here's what went wrong if it didn't work" question: the shape five
 * callers wanted, over `ConfirmSheet`, which is the sheet itself.
 *
 * `onConfirm` resolves to what went wrong, or null when it worked.
 *
 * **A confirmed action closes at once, without the exit animation.** Every other way out of the
 * sheet -- the cancel button, Escape, a swipe down, the backdrop -- hands over after React Aria
 * has finished scrolling the panel off its edge, which is the animation the drawers never had.
 * Succeeding is different: the list behind this is already reloading, and sliding a sheet out over
 * content that is changing underneath reads as a glitch rather than a flourish.
 */
export function ConfirmDialog({ title, body, confirm, onConfirm, onClose }: ConfirmDialogProps) {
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
      cancel="Keep"
      confirm={confirm}
      isPending={isBusy}
      status="danger"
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
