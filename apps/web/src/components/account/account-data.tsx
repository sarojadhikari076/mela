'use client';

import { ArrowDownToLine, TrashBin } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import {
  accountDataControllerDelete,
  accountDataControllerExportFor,
  accountDataControllerRequestDeletion,
  attempt,
} from '@mela/api-client';
import {
  accountDeletionSchema,
  languageOf,
  lookupCodeSchema,
  type AccountContact,
  type AccountDeletion,
} from '@mela/contracts';
import { ConfirmSheet, Problem, saveBlob } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { CodeEntry, ResendCode } from '../code-entry';

const HAPPENS = ['goes', 'orders', 'families', 'final'] as const;

/** The account's own copy (decision 1048), as one JSON file named for the day it was made. */
function useDownload() {
  const t = useTranslations('account.data');
  const [isMaking, setIsMaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  return {
    isMaking,
    problem,
    download: async () => {
      setIsMaking(true);
      setProblem(null);

      const result = await attempt(
        () => accountDataControllerExportFor({ client: browserApi }),
        t('copyFailed'),
      );

      setIsMaking(false);

      if (result.ok) {
        const day = new Date().toISOString().slice(0, 10);

        saveBlob(
          `${t('fileName')}-${day}.json`,
          new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' }),
        );
      } else {
        setProblem(t('copyFailed'));
      }
    },
  };
}

type SheetProps = {
  signsInWith: AccountContact;
  onDeleted: (result: AccountDeletion) => void;
  onClose: () => void;
};

/**
 * Closing the account (decision 1048), asked over the page: what goes and what stays, then a code
 * of its own sent to what the account signs in with as the sheet opens, which is the confirm.
 */
function DeleteSheet({ signsInWith, onDeleted, onClose }: SheetProps) {
  const t = useTranslations('account.data');
  const language = languageOf(useLocale());
  const problemText = useProblemText();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const asked = useRef(false);
  // Set when the account can't be closed here at all, as a team's can't (decision 1048).
  const [refusal, setRefusal] = useState<string | null>(null);
  const requestCode = useCallback(async () => {
    const result = await attempt(() =>
      accountDataControllerRequestDeletion({ client: browserApi, body: { language } }),
    );

    if (!result.ok && result.code === 'ACCOUNT_ON_A_TEAM') {
      setRefusal(problemText(result));

      return null;
    }

    return result.ok ? null : problemText(result);
  }, [language, problemText]);

  // Once a sheet: a re-render must not send a second code.
  useEffect(() => {
    if (asked.current) {
      return;
    }

    asked.current = true;
    void requestCode().then(setError);
  }, [requestCode]);

  async function remove() {
    const parsed = lookupCodeSchema.safeParse(code);

    if (!parsed.success || isDeleting) {
      return;
    }

    setError(null);
    setIsDeleting(true);

    const result = await attempt(() =>
      accountDataControllerDelete({ client: browserApi, body: { code: parsed.data } }),
    );

    setIsDeleting(false);

    if (result.ok) {
      onDeleted(accountDeletionSchema.parse(result.data));
    } else {
      setCode('');
      setError(problemText(result));
    }
  }

  const strong = (chunks: ReactNode) => (
    <span className="font-medium text-foreground">{chunks}</span>
  );

  return (
    <ConfirmSheet
      cancel={t('keep')}
      confirm={
        <>
          <TrashBin aria-hidden />
          {t('deleteForGood')}
        </>
      }
      isConfirmDisabled={refusal !== null || !lookupCodeSchema.safeParse(code).success}
      isPending={isDeleting}
      status="danger"
      title={t('confirmTitle')}
      onClose={onClose}
      onConfirm={() => void remove()}
    >
      <ul className="flex list-disc flex-col gap-1.5 ps-5 text-sm text-muted">
        {HAPPENS.map((key) => (
          <li key={key}>{t(`happens.${key}`)}</li>
        ))}
      </ul>
      {refusal === null ? (
        <>
          <Paragraph className="text-muted" size="sm">
            {t.rich('codeGoesTo', { contact: signsInWith.value, strong })}
          </Paragraph>
          <CodeEntry
            error={error}
            isDisabled={isDeleting}
            isTexted={signsInWith.kind === 'PHONE'}
            label={t('code')}
            value={code}
            onChange={(typed) => {
              setCode(typed);
              setError(null);
            }}
            onComplete={() => undefined}
          />
          <ResendCode onResend={requestCode} />
        </>
      ) : (
        <Problem message={refusal} />
      )}
    </ConfirmSheet>
  );
}

export type YourDataProps = {
  /** What the account signs in with, which the deletion code goes to. */
  signsInWith: AccountContact;
  onDeleted: (result: AccountDeletion) => void;
};

/** The account's rights over its data (doc 09): a copy of all of it, and closing it. */
export function YourData({ signsInWith, onDeleted }: YourDataProps) {
  const t = useTranslations('account.data');
  const { isMaking, problem, download } = useDownload();
  const [isDeleting, setIsDeleting] = useState(false);

  return (
    <section aria-labelledby="account-data" className="flex flex-col gap-4">
      <Heading className="text-lg font-semibold" id="account-data" level={2}>
        {t('title')}
      </Heading>
      <div className="flex flex-col gap-2">
        <Paragraph className="text-muted" size="sm">
          {t('copyNote')}
        </Paragraph>
        {problem && <Problem message={problem} />}
        <Button
          className="self-start"
          isPending={isMaking}
          variant="secondary"
          onPress={() => void download()}
        >
          <ArrowDownToLine aria-hidden />
          {t('copy')}
        </Button>
      </div>
      <div className="flex flex-col gap-2">
        <Paragraph className="text-muted" size="sm">
          {t('deleteNote')}
        </Paragraph>
        <Button
          className="self-start"
          variant="danger-soft"
          onPress={() => {
            setIsDeleting(true);
          }}
        >
          <TrashBin aria-hidden />
          {t('delete')}
        </Button>
      </div>
      {isDeleting && (
        <DeleteSheet
          signsInWith={signsInWith}
          onClose={() => {
            setIsDeleting(false);
          }}
          onDeleted={onDeleted}
        />
      )}
    </section>
  );
}
