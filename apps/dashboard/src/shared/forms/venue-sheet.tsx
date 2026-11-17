'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import { Form, toast } from '@heroui/react';
import { attempt } from '@mela/api-client';
import { FormSheet, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useCallback, useState, type ReactNode } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { useProblem } from '../../lib/browser/use-problem';

type Request = Parameters<typeof attempt<unknown>>[0];

/**
 * Sends one change to the venue and reloads the page behind it. Resolves to what went wrong, in
 * the account's language, or null once it is saved: the shape `ConfirmDialog` and the sheets keep
 * themselves open on.
 */
export function useVenueCall(): (request: Request) => Promise<string | null> {
  const router = useRouter();
  const sayProblem = useProblem();

  return useCallback(
    async (request: Request) => {
      const result = await attempt(request);

      if (!result.ok) {
        return sayProblem(result);
      }

      router.refresh();

      return null;
    },
    [router, sayProblem],
  );
}

/** The words every item's sheet has, in its own namespace: `venue.hall`, `venue.shift` and so on. */
export type SheetWord = 'addTitle' | 'editTitle' | 'add' | 'save' | 'added' | 'saved';

export type VenueSheetProps<Values extends FieldValues> = {
  /** The item's own words, from `useTranslations` on its namespace. */
  words: (key: SheetWord) => string;
  /** New gets a plus and "Add", a change a disk and "Save", as every form in the dashboard. */
  isNew: boolean;
  form: UseFormReturn<Values>;
  /** Resolves to what went wrong, or null once it is saved. */
  send: (values: Values) => Promise<string | null>;
  onClose: () => void;
  children: ReactNode;
};

/** A hall, shift, package, add-on or peak price, in the sheet every short form uses. */
export function VenueSheet<Values extends FieldValues>({
  words,
  isNew,
  form,
  send,
  onClose,
  children,
}: VenueSheetProps<Values>) {
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(values: Values) {
    setProblem(null);

    const failure = await send(values);

    if (failure) {
      setProblem(failure);
      return;
    }

    toast.success(words(isNew ? 'added' : 'saved'));
    onClose();
  }

  return (
    <FormSheet title={words(isNew ? 'addTitle' : 'editTitle')} onClose={onClose}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void form.handleSubmit(submit)(event)}
      >
        {problem && <Problem message={problem} />}
        {children}
        <PendingButton
          fullWidth
          icon={isNew ? Plus : FloppyDisk}
          isPending={form.formState.isSubmitting}
          type="submit"
        >
          {words(isNew ? 'add' : 'save')}
        </PendingButton>
      </Form>
    </FormSheet>
  );
}
