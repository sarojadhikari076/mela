'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

type SaveBarProps = {
  isDirty: boolean;
  isPending: boolean;
  /** What went wrong with the last save, said in the bar beside the buttons. */
  problem?: string | null;
  onDiscard: () => void;
};

/**
 * One Save for a whole settings form, shown only once something has changed (decision 766), as
 * Shopify's contextual save bar does. It sits at the foot of the form while you scroll, and a
 * page left with changes unsaved asks first. It goes inside the form, so Save submits it.
 */
export function SaveBar({ isDirty, isPending, problem, onDiscard }: SaveBarProps) {
  const t = useTranslations('form.saveBar');

  useEffect(() => {
    if (!isDirty) {
      return undefined;
    }

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };

    window.addEventListener('beforeunload', warn);

    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [isDirty]);

  if (!isDirty && !problem) {
    return null;
  }

  return (
    <div
      className="sticky bottom-[calc(var(--bottom-nav-height,0px)+1rem)] rise-in z-10"
      role="region"
      aria-label={t('label')}
    >
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-overlay px-4 py-3 shadow-overlay">
        <Paragraph className="min-w-0 grow" size="sm">
          {problem ?? t('unsaved')}
        </Paragraph>
        <div className="flex shrink-0 items-center gap-2">
          <Button isDisabled={isPending} variant="secondary" onPress={onDiscard}>
            {t('discard')}
          </Button>
          <PendingButton icon={FloppyDisk} isPending={isPending} type="submit">
            {t('save')}
          </PendingButton>
        </div>
      </div>
    </div>
  );
}
