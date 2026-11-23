'use client';

import { Button, Heading, Paragraph } from '@heroui/react';
import {
  accountControllerRequestContact,
  accountControllerVerifyContact,
  attempt,
} from '@mela/api-client';
import { languageOf, lookupCodeSchema, type LookupContactInput } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { CodeForm, ContactForm } from '../contact-code';

import { useSignInLabels } from './sign-in-steps';

/** Asks for a code to the contact: what went wrong, or null once it's on its way. */
function useAccountCodes() {
  const t = useTranslations('account.signIn');
  const language = languageOf(useLocale());
  const problemText = useProblemText();

  return {
    request: async (contact: LookupContactInput): Promise<string | null> => {
      const result = await attempt(
        () =>
          accountControllerRequestContact({ client: browserApi, body: { ...contact, language } }),
        t('errors.unreachable'),
      );

      return result.ok ? null : problemText(result);
    },
    verify: async (contact: LookupContactInput, typed: string): Promise<string | null> => {
      const parsed = lookupCodeSchema.safeParse(typed);

      if (!parsed.success) {
        return t('codeError');
      }

      const result = await attempt(
        () =>
          accountControllerVerifyContact({
            client: browserApi,
            body: { ...contact, code: parsed.data },
          }),
        t('errors.unreachable'),
      );

      return result.ok ? null : problemText(result);
    },
  };
}

export type AddContactProps = { onAdded: () => void; onCancel: () => void };

/**
 * Another email or mobile, proved with a code sent to it, so only the person holding it can add it
 * and its tickets (decisions 455 and 1033). The code is Find my tickets' own, letters and all.
 */
export function AddContact({ onAdded, onCancel }: AddContactProps) {
  const t = useTranslations('account');
  const codes = useAccountCodes();
  const labels = useSignInLabels();
  const [contact, setContact] = useState<LookupContactInput | null>(null);

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-col gap-1">
        <Heading className="font-semibold" level={3}>
          {t('page.addTitle')}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('page.addLead')}
        </Paragraph>
      </div>
      {contact === null ? (
        <ContactForm
          labels={{ ...labels.contact, switch: t('page.addContact') }}
          requestCode={codes.request}
          onSent={setContact}
        >
          <Button className="self-start" size="sm" variant="tertiary" onPress={onCancel}>
            {t('page.cancel')}
          </Button>
        </ContactForm>
      ) : (
        <CodeForm
          contact={contact}
          isTexted={'phone' in contact}
          labels={{ ...labels.code(contact), submit: t('page.add') }}
          requestCode={codes.request}
          verify={async (typed) => {
            const problem = await codes.verify(contact, typed);

            if (problem === null) {
              onAdded();
            }

            return problem;
          }}
          onBack={() => {
            setContact(null);
          }}
        />
      )}
    </div>
  );
}
