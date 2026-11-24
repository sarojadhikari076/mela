'use client';

import { Paragraph } from '@heroui/react';
import { ConfirmSheet } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { settleLeave, stayHere, useLeaveGuard } from './leave-guard';

export type UnsavedGuard = {
  /** For `SheetPanel`'s `shouldClose`: false, and the question, while there are changes. */
  shouldClose: () => boolean;
  /** The question, rendered beside the panel while it is asked. */
  dialog: ReactNode;
};

/**
 * An editor in a sheet that asks before its changes are lost (decision 1069). Closing it by its
 * button, Escape, the backdrop or a swipe, or following a link while it holds changes, asks
 * "Discard your changes?", as a page's `SaveBar` asks before a link leaves it. Discarding closes
 * the editor at once, and goes where the link was going.
 */
export function useUnsavedGuard(isDirty: boolean, onClose: () => void): UnsavedGuard {
  const t = useTranslations('form.saveBar');
  const router = useRouter();
  const { leavingTo, release } = useLeaveGuard(isDirty);
  const [isClosing, setIsClosing] = useState(false);

  const shouldClose = () => {
    if (isDirty) {
      setIsClosing(true);
    }

    return !isDirty;
  };

  const dialog =
    isClosing || leavingTo !== null ? (
      <ConfirmSheet
        cancel={t('keepEditing')}
        confirm={t('discard')}
        status="danger"
        title={t('discardTitle')}
        onClose={() => {
          setIsClosing(false);
          stayHere();
        }}
        onConfirm={() => {
          const href = settleLeave();

          release();
          setIsClosing(false);
          onClose();

          if (href) {
            router.push(href as Route);
          }
        }}
      >
        <Paragraph size="sm">{t('discardBody')}</Paragraph>
      </ConfirmSheet>
    ) : null;

  return { shouldClose, dialog };
}
