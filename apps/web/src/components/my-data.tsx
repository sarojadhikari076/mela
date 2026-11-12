'use client';

import { ArrowDownToLine, ArrowLeft, Envelope, TrashBin } from '@gravity-ui/icons';
import { Button, Form, Heading, Paragraph, Tabs } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, buyerDataControllerRequest } from '@mela/api-client';
import { languageOf, type BuyerDataPurpose, type LookupContactInput } from '@mela/contracts';
import { Problem, PendingButton, FieldsetUntilHydrated } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';
import { inLanguage } from '../lib/field-messages';

import {
  LookupContactFields,
  lookupContactFormSchema,
  newContactForm,
  toContactInput,
  type LookupContactForm,
} from './lookup-contact';
import { DeleteStep } from './my-data-delete-step';
import { DownloadStep } from './my-data-download-step';

const RESOLVER = zodResolver(lookupContactFormSchema);

export type ContactStepProps = {
  purpose: BuyerDataPurpose;
  onSent: (contact: LookupContactInput) => void;
};

/** An email or a mobile, which gets the code for this half (decision 455). */
function ContactStep({ purpose, onSent }: ContactStepProps) {
  const t = useTranslations('myData');
  const language = useLocale();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, clearErrors } = useForm<LookupContactForm>({
    resolver: inLanguage(RESOLVER, language, ({ field }) =>
      field === 'phone' ? t('errors.phone') : t('errors.email'),
    ),
    defaultValues: newContactForm(language),
  });
  const isByPhone = useWatch({ control, name: 'kind' }) === 'phone';

  async function send(values: LookupContactForm) {
    setError(null);

    const contact = toContactInput(values);
    const result = await attempt(
      () =>
        buyerDataControllerRequest({
          client: browserApi,
          body: { ...contact, purpose, language: languageOf(language) },
        }),
      t('unreachable'),
    );

    if (result.ok) {
      onSent(contact);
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
      <FieldsetUntilHydrated>
        <LookupContactFields
          control={control}
          labels={{
            switch: t('how'),
            byEmail: t('byEmail'),
            byPhone: t('byPhone'),
            email: t('email'),
            emailHint: t('emailHint'),
            phone: t('phone'),
            phoneHint: t('phoneHint'),
            country: t('country'),
          }}
          onKindChange={() => {
            clearErrors();
            setError(null);
          }}
        />
        {error && <Problem message={error} />}
        <PendingButton
          icon={Envelope}
          fullWidth
          isPending={formState.isSubmitting}
          size="lg"
          type="submit"
        >
          {isByPhone ? t('sendCodeSms') : t('sendCode')}
        </PendingButton>
      </FieldsetUntilHydrated>
    </Form>
  );
}

export type FlowProps = {
  purpose: BuyerDataPurpose;
  children: ReactNode;
};

/** Both halves are the same two steps: prove the contact, then spend the code on one thing. */
function Flow({ purpose, children }: FlowProps) {
  const t = useTranslations('myData');
  const [contact, setContact] = useState<LookupContactInput | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {children}
      {contact === null ? (
        <ContactStep purpose={purpose} onSent={setContact} />
      ) : (
        <>
          {purpose === 'access' ? (
            <DownloadStep contact={contact} />
          ) : (
            <DeleteStep contact={contact} />
          )}
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              setContact(null);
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
 * Both buyer rights from doc 09, self-service. A buyer has no account, so the email or the mobile
 * is proved with a code, as finding their tickets is (decision 455) — and the two codes are
 * different codes, so one asked for to download a file can never be spent on the half that cannot
 * be undone.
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
