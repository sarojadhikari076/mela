'use client';

import { ArrowRotateRight, Ban, LockOpen } from '@gravity-ui/icons';
import { Button, Label, TextArea, TextField, toast } from '@heroui/react';
import {
  attempt,
  platformControllerRetryQueue,
  platformOrganizationsControllerAddNote,
  platformOrganizationsControllerReinstate,
  platformOrganizationsControllerSuspend,
} from '@mela/api-client';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';

import { ReasonDialog } from './reason-dialog';
import { run, UNREACHABLE, useDone } from './use-staff-action';

export type OrganizationActionsProps = {
  id: string;
  name: string;
  isSuspended: boolean;
};

export function OrganizationActions({ id, name, isSuspended }: OrganizationActionsProps) {
  const done = useDone();
  const [isAsking, setIsAsking] = useState(false);
  const path = { id };

  return (
    <>
      {isSuspended ? (
        <Button
          variant="secondary"
          onPress={() => {
            setIsAsking(true);
          }}
        >
          <LockOpen aria-hidden />
          Reinstate
        </Button>
      ) : (
        <Button
          variant="danger"
          onPress={() => {
            setIsAsking(true);
          }}
        >
          <Ban aria-hidden />
          Suspend
        </Button>
      )}

      {isAsking && isSuspended && (
        <ConfirmDialog
          body={`${name} can sell again, and its team can make changes. Its events go back on their pages.`}
          cancel="Not now"
          confirm="Reinstate"
          status="accent"
          title={`Reinstate ${name}?`}
          onClose={() => {
            setIsAsking(false);
          }}
          onConfirm={async () => {
            const failure = await run(() =>
              platformOrganizationsControllerReinstate({ client: browserApi, path }),
            );

            if (!failure) {
              done(`${name} is reinstated`);
            }

            return failure;
          }}
        />
      )}
      {isAsking && !isSuspended && (
        <ReasonDialog
          body={`Its event pages and sales stop straight away. The team can still sign in, read, refund buyers and scan at the door. They see your reason.`}
          confirm="Suspend"
          reasonHint="Such as “Chargebacks above 3% while we check their ID”. The organiser sees this."
          title={`Suspend ${name}?`}
          onClose={() => {
            setIsAsking(false);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformOrganizationsControllerSuspend({
                client: browserApi,
                path,
                body: { reason },
              }),
            );

            if (!failure) {
              done(`${name} is suspended`);
            }

            return failure;
          }}
        />
      )}
    </>
  );
}

export type NoteFormProps = { organizationId: string };

export function NoteForm({ organizationId }: NoteFormProps) {
  const done = useDone();
  const [body, setBody] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  async function save() {
    if (!body.trim()) {
      return;
    }

    setIsBusy(true);

    const failure = await run(() =>
      platformOrganizationsControllerAddNote({
        client: browserApi,
        path: { id: organizationId },
        body: { body },
      }),
    );

    setIsBusy(false);

    if (failure) {
      toast.danger(failure);
      return;
    }

    setBody('');
    done('Note added');
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <TextField fullWidth value={body} onChange={setBody}>
        <Label>Add a note</Label>
        <TextArea placeholder="What happened, and what you told them" rows={2} />
      </TextField>
      <Button
        className="self-end"
        isDisabled={!body.trim()}
        isPending={isBusy}
        size="sm"
        type="submit"
      >
        Save note
      </Button>
    </form>
  );
}

export type RetryQueueButtonProps = { name: string; failed: number };

export function RetryQueueButton({ name, failed }: RetryQueueButtonProps) {
  const done = useDone();
  const [isBusy, setIsBusy] = useState(false);

  async function retry() {
    setIsBusy(true);

    const result = await attempt(
      () => platformControllerRetryQueue({ client: browserApi, path: { name } }),
      UNREACHABLE,
    );

    setIsBusy(false);

    if (!result.ok) {
      toast.danger(result.message);
      return;
    }

    done(`Retrying ${String(result.data?.retried ?? 0)} jobs in ${name}`);
  }

  return (
    <Button
      aria-label={`Retry ${String(failed)} failed jobs in ${name}`}
      isDisabled={failed === 0}
      isPending={isBusy}
      size="sm"
      variant="secondary"
      onPress={() => {
        void retry();
      }}
    >
      <ArrowRotateRight aria-hidden />
      Retry
    </Button>
  );
}
