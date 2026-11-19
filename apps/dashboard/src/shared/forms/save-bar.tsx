'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { ConfirmSheet, PendingButton } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { useProgressRouter } from '../use-progress-router';

import { settleLeave, stayHere, useLeaveGuard } from './leave-guard';

/** Sticky to the window's foot, above a phone's bottom bar, while the column runs past it. */
const STICKY = 'sticky bottom-[calc(var(--bottom-nav-height,0px)+1rem)] z-10';

const SLOT_ID = 'save-bar-slot';

/**
 * Where a page's save bar goes, at the foot of its main column after everything else on the page
 * (decision 847). `SettingsLayout` puts one under every settings and account page; a page without
 * one keeps its bar at the foot of the form.
 */
export type SaveBarSlotProps = { className?: string };

export function SaveBarSlot({ className = '' }: SaveBarSlotProps) {
  return <div className={`${STICKY} empty:hidden ${className}`} id={SLOT_ID} />;
}

const noSubscription = () => () => undefined;

export type SaveBarProps = {
  /** The form has changes nobody has saved: react-hook-form's `formState.isDirty`. */
  isDirty: boolean;
  /** A save is on its way: `formState.isSubmitting`. */
  isPending: boolean;
  /** What went wrong with the last save, said in the bar beside the buttons. */
  problem?: string | null;
  /** Puts the form back as it was saved: usually `reset(savedValues)`. */
  onDiscard: () => void;
};

/**
 * One Save for a whole form, shown only once something has changed (decision 766), as Shopify's
 * contextual save bar does. It goes inside the `<Form>`; where the page has a `SaveBarSlot`, the
 * bar itself is drawn there, at the foot of the column, and Save submits the form it came from
 * (decision 847). Enter in a field still saves, through a submit button left in the form.
 *
 * **Leaving with changes asks first** (decision 840): closing or reloading the tab gets the
 * browser's own question, and a link inside the dashboard gets "Leave without saving?", through
 * the leave guard `AppLink` and the breadcrumbs consult. Any form can use it: nothing above it has
 * to be set up.
 */
export function SaveBar({ isDirty, isPending, problem, onDiscard }: SaveBarProps) {
  const t = useTranslations('form.saveBar');
  const router = useProgressRouter();
  const { leavingTo, release } = useLeaveGuard(isDirty);
  const marker = useRef<HTMLButtonElement>(null);
  // The element never changes once the layout has rendered, so there is nothing to subscribe to.
  const slot = useSyncExternalStore(
    noSubscription,
    () => document.getElementById(SLOT_ID),
    () => null,
  );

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

  const bar = (
    <div className={slot ? 'rise-in' : `${STICKY} rise-in`} role="region" aria-label={t('label')}>
      {/*
        One row once the bar has 22rem, the words then the two buttons; narrower, as in a card on
        a phone, the words sit above two buttons that share the width, rather than the buttons
        wrapping under the words and hanging off to one side.
      */}
      <div className="@container/save-bar rounded-2xl border border-border bg-overlay px-4 py-3 shadow-overlay">
        <div className="flex flex-col gap-3 @min-[22rem]/save-bar:flex-row @min-[22rem]/save-bar:items-center">
          <Paragraph className="min-w-0 grow" size="sm">
            {problem ?? t('unsaved')}
          </Paragraph>
          <div className="grid shrink-0 grid-cols-2 gap-2 @min-[22rem]/save-bar:flex @min-[22rem]/save-bar:items-center">
            <Button
              className="w-full @min-[22rem]/save-bar:w-auto"
              isDisabled={isPending}
              variant="secondary"
              onPress={onDiscard}
            >
              {t('discard')}
            </Button>
            <PendingButton
              className="w-full @min-[22rem]/save-bar:w-auto"
              icon={FloppyDisk}
              isPending={isPending}
              type={slot ? 'button' : 'submit'}
              onPress={
                slot
                  ? () => {
                      marker.current?.form?.requestSubmit();
                    }
                  : undefined
              }
            >
              {t('save')}
            </PendingButton>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* The form's own submit button, unseen, for Enter in a field and for Save to find it. */}
      {slot && <button ref={marker} aria-hidden className="sr-only" tabIndex={-1} type="submit" />}
      {slot ? createPortal(bar, slot) : bar}
      {leavingTo !== null && (
        <ConfirmSheet
          cancel={t('stay')}
          confirm={t('leave')}
          status="danger"
          title={t('leaveTitle')}
          onClose={stayHere}
          onConfirm={() => {
            const href = settleLeave();

            release();

            if (href) {
              router.push(href as Route);
            }
          }}
        >
          <Paragraph size="sm">{t('leaveBody')}</Paragraph>
        </ConfirmSheet>
      )}
    </>
  );
}
