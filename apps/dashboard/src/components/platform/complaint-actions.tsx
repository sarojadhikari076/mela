'use client';

import { CircleCheck, PaperPlane, PersonPlus } from '@gravity-ui/icons';
import { Button, ButtonGroup, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  platformComplaintsControllerAssign,
  platformComplaintsControllerReply,
  platformComplaintsControllerResolve,
} from '@mela/api-client';
import { complaintReplySchema, type ComplaintReply } from '@mela/contracts';
import { FormTextField, Problem } from '@mela/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useResolver } from '../../lib/browser/use-resolver';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

const RESOLVER = zodResolver(complaintReplySchema);

export type ComplaintActionsProps = {
  id: string;
  reference: string;
  isMine: boolean;
  isResolved: boolean;
};

/** Take a complaint, or hand it back, and mark it resolved with a reason the log keeps (501). */
export function ComplaintActions({ id, reference, isMine, isResolved }: ComplaintActionsProps) {
  const done = useDone();
  const [isResolving, setIsResolving] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  if (isResolved) {
    return null;
  }

  async function assign() {
    setIsBusy(true);

    const failure = await run(() =>
      platformComplaintsControllerAssign({
        client: browserApi,
        path: { id },
        body: { isMine: !isMine },
      }),
    );

    setIsBusy(false);
    done(failure ?? (isMine ? `${reference} is back in the queue` : `${reference} is yours`));
  }

  return (
    <div className="flex flex-wrap gap-2">
      <ButtonGroup variant="secondary">
        <Button isPending={isBusy} onPress={() => void assign()}>
          <PersonPlus aria-hidden />
          {isMine ? 'Hand it back' : 'Take it'}
        </Button>
        <Button
          onPress={() => {
            setIsResolving(true);
          }}
        >
          <ButtonGroup.Separator />
          <CircleCheck aria-hidden />
          Resolve
        </Button>
      </ButtonGroup>
      {isResolving && (
        <ReasonDialog
          body="It leaves the open queue. The buyer isn’t emailed, so reply first if they should hear from us."
          confirm="Resolve"
          reasonHint="Such as “Refunded the second charge”."
          title={`Resolve ${reference}?`}
          tone="accent"
          onClose={() => {
            setIsResolving(false);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformComplaintsControllerResolve({
                client: browserApi,
                path: { id },
                body: { reason },
              }),
            );

            if (!failure) {
              done(`${reference} is resolved`);
            }

            return failure;
          }}
        />
      )}
    </div>
  );
}

export type ComplaintReplyFormProps = { id: string; languageName: string };

/** A reply, emailed to the buyer as written, so it is typed in their language. */
export function ComplaintReplyForm({ id, languageName }: ComplaintReplyFormProps) {
  const done = useDone();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<ComplaintReply>({
    resolver: useResolver(RESOLVER),
    defaultValues: { body: '' },
    mode: 'onTouched',
  });

  async function send(body: ComplaintReply) {
    setProblem(null);

    const failure = await run(() =>
      platformComplaintsControllerReply({ client: browserApi, path: { id }, body }),
    );

    if (failure) {
      setProblem(failure);
    } else {
      reset();
      done('Reply sent');
    }
  }

  return (
    <Form
      className="flex flex-col gap-3"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      {problem && <Problem message={problem} />}
      <FormTextField
        control={control}
        description={`Emailed to them as written. They wrote in ${languageName}.`}
        label="Reply"
        multiline
        name="body"
      />
      <Button className="self-start" isPending={formState.isSubmitting} type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <PaperPlane aria-hidden />}
            Send reply
          </>
        )}
      </Button>
    </Form>
  );
}
