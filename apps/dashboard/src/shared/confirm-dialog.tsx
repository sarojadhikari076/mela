'use client';

import {
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContainer,
  AlertDialogDialog,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  Button,
  Paragraph,
} from '@heroui/react';
import { useState } from 'react';

import { FormError } from './forms/form-error';

export type ConfirmDialogProps = {
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
};

/** `onConfirm` resolves to what went wrong, or null when it worked. */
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
    <AlertDialogBackdrop
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <AlertDialogContainer>
        <AlertDialogDialog aria-label={title}>
          <AlertDialogHeader>
            <AlertDialogIcon status="danger" />
            <AlertDialogHeading>{title}</AlertDialogHeading>
          </AlertDialogHeader>
          <AlertDialogBody className="flex flex-col gap-3">
            <Paragraph size="sm">{body}</Paragraph>
            {problem && <FormError message={problem} />}
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button slot="close" variant="tertiary">
              Keep
            </Button>
            <Button
              isPending={isBusy}
              variant="danger"
              onPress={() => {
                void run();
              }}
            >
              {confirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogDialog>
      </AlertDialogContainer>
    </AlertDialogBackdrop>
  );
}
