'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { ConfirmSheet, PendingButton } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { FieldValues, FormState } from 'react-hook-form';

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

/** What the bar reads from react-hook-form: changes, a save on its way, and the fields refused. */
export type SaveBarFormState = Pick<
  FormState<FieldValues>,
  'isDirty' | 'isSubmitting' | 'errors' | 'submitCount'
>;

export type SaveBarProps = {
  /** The form's `formState`, as `useForm` hands it over. */
  formState: SaveBarFormState;
  /** What went wrong with the last save as a whole, such as a dropped connection. */
  problem?: string | null;
  /** Puts the form back as it was saved: usually `reset(savedValues)`. */
  onDiscard: () => void;
};

const FOCUSABLE =
  'input:not([disabled]), textarea, select, button, [tabindex]:not([tabindex="-1"])';
const INVALID = '[aria-invalid="true"], [data-invalid="true"]';

/**
 * The first field marked in red, in the order a person reads the form, and what in it takes
 * focus: the field itself, or inside a group such as radio cards, the chosen one or the first.
 */
function firstInvalidControl(form: HTMLFormElement): HTMLElement | null {
  const field = form.querySelector<HTMLElement>(INVALID);

  if (!field || field.matches(FOCUSABLE)) {
    return field;
  }

  return (
    field.querySelector<HTMLElement>('input:checked:not([disabled])') ??
    field.querySelector<HTMLElement>(FOCUSABLE)
  );
}

/** The browser's own question on closing or reloading the tab while the form has changes. */
function useWarnOnUnload(isDirty: boolean) {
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
}

/**
 * A refusal takes the person to the first field it names, whichever check made it, unless they are
 * already in one of the fields it names (decision 902).
 */
function useFocusRefusal(anchor: RefObject<HTMLElement | null>, isRefused: boolean) {
  useEffect(() => {
    const form = anchor.current?.closest('form');
    const isInRefusedField = (document.activeElement?.closest(INVALID) ?? null) !== null;

    if (isRefused && form && !isInRefusedField) {
      firstInvalidControl(form)?.focus();
    }
  }, [anchor, isRefused]);
}

type SaveBarCardProps = {
  words: string;
  isPending: boolean;
  isInSlot: boolean;
  onDiscard: () => void;
  onSave: () => void;
};

function SaveBarCard({ words, isPending, isInSlot, onDiscard, onSave }: SaveBarCardProps) {
  const t = useTranslations('form.saveBar');

  return (
    <div
      className={isInSlot ? 'rise-in' : `${STICKY} rise-in`}
      role="region"
      aria-label={t('label')}
    >
      {/*
        One row once the bar has 22rem, the words then the two buttons; narrower, as in a card on
        a phone, the words sit above two buttons that share the width, rather than the buttons
        wrapping under the words and hanging off to one side.
      */}
      <div className="@container/save-bar rounded-2xl border border-border bg-overlay px-4 py-3 shadow-overlay">
        <div className="flex flex-col gap-3 @min-[22rem]/save-bar:flex-row @min-[22rem]/save-bar:items-center">
          <Paragraph className="min-w-0 grow" size="sm">
            {words}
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
              type={isInSlot ? 'button' : 'submit'}
              onPress={isInSlot ? onSave : undefined}
            >
              {t('save')}
            </PendingButton>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * One Save for a whole form, shown only once something has changed (decision 766), as Shopify's
 * contextual save bar does. It goes inside the `<Form>`; where the page has a `SaveBarSlot`, the
 * bar itself is drawn there, at the foot of the column, and Save submits the form it came from
 * (decision 847). Enter in a field still saves, through a submit button left in the form.
 *
 * **A refused save says where to look** (decision 902): once a save is tried and a field is marked
 * in red, by the form's own check or by the API, the bar reads "Couldn't save. Check the fields
 * marked in red." and focus goes to the first of them. What is wrong stays under the field.
 *
 * **Leaving with changes asks first** (decision 840): closing or reloading the tab gets the
 * browser's own question, and a link inside the dashboard gets "Leave without saving?", through
 * the leave guard `AppLink` and the breadcrumbs consult. Any form can use it: nothing above it has
 * to be set up.
 */
export function SaveBar({ formState, problem = null, onDiscard }: SaveBarProps) {
  const t = useTranslations('form.saveBar');
  const router = useProgressRouter();
  const { isDirty, isSubmitting } = formState;
  const isRefused = formState.submitCount > 0 && Object.keys(formState.errors).length > 0;
  const { leavingTo, release } = useLeaveGuard(isDirty);
  const anchor = useRef<HTMLSpanElement>(null);
  // The element never changes once the layout has rendered, so there is nothing to subscribe to.
  const slot = useSyncExternalStore(
    noSubscription,
    () => document.getElementById(SLOT_ID),
    () => null,
  );

  useWarnOnUnload(isDirty);
  useFocusRefusal(anchor, isRefused);

  const isShown = isDirty || isRefused || problem !== null;
  const bar = (
    <SaveBarCard
      isInSlot={slot !== null}
      isPending={isSubmitting}
      words={isRefused ? t('checkFields') : (problem ?? t('unsaved'))}
      onDiscard={onDiscard}
      onSave={() => {
        anchor.current?.closest('form')?.requestSubmit();
      }}
    />
  );

  return (
    <>
      {/* Where the bar finds its form, wherever the bar itself is drawn. */}
      <span ref={anchor} hidden />
      {/* The form's own submit button, unseen, for Enter in a field. */}
      {isShown && slot && <button aria-hidden className="sr-only" tabIndex={-1} type="submit" />}
      {isShown && (slot ? createPortal(bar, slot) : bar)}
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
