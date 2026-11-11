'use client';

import { ArrowDownToLine, ArrowLeft, Envelope, TrashBin } from '@gravity-ui/icons';
import { Button, Form, Heading, Paragraph, Tabs } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, buyerDataControllerRequest } from '@mela/api-client';
import {
  languageOf,
  type BuyerDataPurpose,
  type RequestBuyerData,
  type RequestBuyerDataInput,
  requestBuyerDataSchema,
} from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';
import { inLanguage } from '../lib/field-messages';

import { DeleteStep } from './my-data-delete-step';
import { DownloadStep } from './my-data-download-step';

const RESOLVER = zodResolver(requestBuyerDataSchema);

export type EmailStepProps = {
  purpose: BuyerDataPurpose;
  onSent: (email: string) => void;
};

function EmailStep({ purpose, onSent }: EmailStepProps) {
  const t = useTranslations('myData');
  const language = useLocale();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<
    RequestBuyerDataInput,
    unknown,
    RequestBuyerData
  >({
    resolver: inLanguage(RESOLVER, language, () => t('errors.email')),
    defaultValues: { email: '', purpose, language: languageOf(language) },
  });

  async function send(body: RequestBuyerData) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerRequest({ client: browserApi, body }),
      t('unreachable'),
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
        description={t('emailHint')}
        label={t('email')}
        name="email"
        type="email"
      />
      {error && <Problem message={error} />}
      <PendingButton
        icon={Envelope}
        fullWidth
        isPending={formState.isSubmitting}
        size="lg"
        type="submit"
      >
        {t('sendCode')}
      </PendingButton>
    </Form>
  );
}

export type FlowProps = {
  purpose: BuyerDataPurpose;
  children: ReactNode;
};

/** Both halves are the same two steps: prove the address, then spend the code on one thing. */
function Flow({ purpose, children }: FlowProps) {
  const t = useTranslations('myData');
  const [email, setEmail] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {children}
      {email === null ? (
        <EmailStep purpose={purpose} onSent={setEmail} />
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
            {t('differentAddress')}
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
  const t = useTranslations('myData');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading level={1} className="text-2xl font-semibold tracking-tight">
          {t('heading')}
        </Heading>
        <Paragraph size="sm" className="text-muted">
          {t('intro')}
        </Paragraph>
      </div>

      <Tabs className="w-full" defaultSelectedKey="access">
        <Tabs.ListContainer className="w-fit max-w-full">
          <Tabs.List aria-label={t('tabsLabel')}>
            <Tabs.Tab className="gap-1.5 whitespace-nowrap" id="access">
              <ArrowDownToLine aria-hidden />
              {t('tabCopy')}
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab className="gap-1.5 whitespace-nowrap" id="erasure">
              <TrashBin aria-hidden />
              {t('tabDelete')}
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel className="px-0 pt-4" id="access">
          <Flow purpose="access">
            <Paragraph size="sm" className="text-muted">
              {t('copyIntro')}
            </Paragraph>
          </Flow>
        </Tabs.Panel>

        <Tabs.Panel className="px-0 pt-4" id="erasure">
          <Flow purpose="erasure">
            <div className="flex flex-col gap-2">
              <Paragraph size="sm" className="text-muted">
                {t('deleteIntro1')}
              </Paragraph>
              <Paragraph size="sm" className="text-muted">
                {t('deleteIntro2')}
              </Paragraph>
            </div>
          </Flow>
        </Tabs.Panel>
      </Tabs>
    </div>
  );
}
