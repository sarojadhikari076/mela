'use client';

import { ArrowDownToLine, ArrowLeft, Envelope, TrashBin } from '@gravity-ui/icons';
import { Button, Form, Heading, Paragraph, Spinner, Tabs } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, buyerDataControllerRequest } from '@mela/api-client';
import {
  type BuyerDataPurpose,
  type RequestBuyerData,
  type RequestBuyerDataInput,
  requestBuyerDataSchema,
} from '@mela/contracts';
import { FormTextField, Problem } from '@mela/ui';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';

import { UNREACHABLE } from './my-data-code';
import { DeleteStep } from './my-data-delete-step';
import { DownloadStep } from './my-data-download-step';

export type EmailStepProps = {
  purpose: BuyerDataPurpose;
  submitLabel: string;
  onSent: (email: string) => void;
};

function EmailStep({ purpose, submitLabel, onSent }: EmailStepProps) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<
    RequestBuyerDataInput,
    unknown,
    RequestBuyerData
  >({
    resolver: zodResolver(requestBuyerDataSchema),
    defaultValues: { email: '', purpose },
  });

  async function send(body: RequestBuyerData) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerRequest({ client: browserApi, body }),
      UNREACHABLE,
    );

    if (result.ok) {
      onSent(body.email);
    } else {
      setError(result.message);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      <FormTextField
        autoComplete="email"
        control={control}
        description="The address you bought with, or reported something from."
        label="Email address"
        name="email"
        type="email"
      />
      {error && <Problem message={error} />}
      <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <Envelope aria-hidden />}
            {submitLabel}
          </>
        )}
      </Button>
    </Form>
  );
}

export type FlowProps = {
  purpose: BuyerDataPurpose;
  submitLabel: string;
  children: ReactNode;
};

/** Both halves are the same two steps: prove the address, then spend the code on one thing. */
function Flow({ purpose, submitLabel, children }: FlowProps) {
  const [email, setEmail] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {children}
      {email === null ? (
        <EmailStep purpose={purpose} submitLabel={submitLabel} onSent={setEmail} />
      ) : (
        <>
          {purpose === 'access' ? <DownloadStep email={email} /> : <DeleteStep email={email} />}
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              setEmail(null);
            }}
          >
            <ArrowLeft aria-hidden />
            Use a different address
          </Button>
        </>
      )}
    </div>
  );
}

/**
 * Both buyer rights from doc 09, self-service. A buyer has no account, so the address is proved
 * with an emailed code, as finding their tickets is — and the two codes are different codes, so
 * one asked for to download a file can never be spent on the half that cannot be undone.
 *
 * The export file is built in the browser from what the API answers, so nothing is stored
 * anywhere to be forgotten about later.
 */
export function MyData() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading level={1} className="text-2xl font-semibold tracking-tight">
          Your data
        </Heading>
        <Paragraph size="sm" className="text-muted">
          Everything we hold about you: your orders, the answers you gave when you bought, your
          tickets and anything you’ve reported. Take a copy of it, or have it deleted.
        </Paragraph>
      </div>

      <Tabs className="w-full" defaultSelectedKey="access">
        <Tabs.ListContainer className="w-fit max-w-full">
          <Tabs.List aria-label="What would you like to do?">
            <Tabs.Tab className="gap-1.5 whitespace-nowrap" id="access">
              <ArrowDownToLine aria-hidden />
              Get a copy
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab className="gap-1.5 whitespace-nowrap" id="erasure">
              <TrashBin aria-hidden />
              Delete it
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel className="px-0 pt-4" id="access">
          <Flow purpose="access" submitLabel="Email me a code">
            <Paragraph size="sm" className="text-muted">
              It arrives as a file you can keep. We’ll email a code first, to check the address is
              yours.
            </Paragraph>
          </Flow>
        </Tabs.Panel>

        <Tabs.Panel className="px-0 pt-4" id="erasure">
          <Flow purpose="erasure" submitLabel="Email me a code">
            <div className="flex flex-col gap-2">
              <Paragraph size="sm" className="text-muted">
                We’ll delete your name, address, phone number, the answers you gave at checkout and
                the name on each of your tickets. This can’t be undone.
              </Paragraph>
              <Paragraph size="sm" className="text-muted">
                Your orders stay, with nobody attached to them: we have to keep what we were paid
                and when. Your tickets keep working, without a name on them.
              </Paragraph>
            </div>
          </Flow>
        </Tabs.Panel>
      </Tabs>
    </div>
  );
}
