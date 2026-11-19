'use client';

import { TrashBin } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { attempt, buyerDataControllerErase } from '@mela/api-client';
import {
  erasureResultSchema,
  lookupCodeSchema,
  type ErasureResult,
  type LookupContactInput,
} from '@mela/contracts';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { browserApi } from '../lib/browser-api';
import { useProblemText } from '../lib/use-problem-text';

import { CodeEntry, ResendCode } from './code-entry';
import { contactShown } from './lookup-contact';

export type DeleteSheetProps = {
  contact: LookupContactInput;
  /** Asks for a code for the erasure half, and says what went wrong, or null once sent. */
  requestCode: () => Promise<string | null>;
  onErased: (result: ErasureResult) => void;
  onClose: () => void;
};

/**
 * The irreversible half, asked as a question over the choices (spec 4.4, decision 869). The code
 * that opened the page was asked for a copy, and decision 319 keeps that code from erasing
 * anything, so this asks for one of its own as it opens: proving the inbox twice is the confirm.
 */
export function DeleteSheet({ contact, requestCode, onErased, onClose }: DeleteSheetProps) {
  const t = useTranslations('myData');
  const problemText = useProblemText();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sendProblem, setSendProblem] = useState<string | null>(null);
  const [isErasing, setIsErasing] = useState(false);
  const asked = useRef(false);
  const isComplete = lookupCodeSchema.safeParse(code).success;

  // Once per sheet: a re-render must not send a second code to the buyer's inbox.
  useEffect(() => {
    if (asked.current) {
      return;
    }

    asked.current = true;
    void requestCode().then(setSendProblem);
  }, [requestCode]);

  async function erase() {
    const parsed = lookupCodeSchema.safeParse(code);

    if (!parsed.success || isErasing) {
      return;
    }

    setError(null);
    setIsErasing(true);

    const result = await attempt(
      () =>
        buyerDataControllerErase({ client: browserApi, body: { ...contact, code: parsed.data } }),
      t('unreachable'),
    );

    setIsErasing(false);

    if (result.ok) {
      onErased(erasureResultSchema.parse(result.data));
    } else {
      // Emptied, so the next code typed or pasted fills the slots from the first (decision 868).
      setCode('');
      setError(problemText(result));
    }
  }

  const strong = (chunks: React.ReactNode) => (
    <span className="font-medium text-foreground">{chunks}</span>
  );

  return (
    <ConfirmSheet
      cancel={t('keep')}
      confirm={
        <>
          <TrashBin aria-hidden />
          {t('delete')}
        </>
      }
      isConfirmDisabled={!isComplete}
      isPending={isErasing}
      status="danger"
      title={t('deleteQuestion')}
      onClose={onClose}
      onConfirm={() => void erase()}
    >
      <Paragraph size="sm" className="text-muted">
        {t('deleteWhat')}
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        {t('deleteStays')}
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        {t.rich('secondCode', { contact: contactShown(contact), strong })}
      </Paragraph>
      {sendProblem && <Problem message={sendProblem} />}
      <CodeEntry
        error={error}
        isDisabled={isErasing}
        isTexted={'phone' in contact}
        label={t('code')}
        value={code}
        onChange={(typed) => {
          setCode(typed);
          setError(null);
        }}
        onComplete={() => undefined}
      />
      <ResendCode onResend={requestCode} />
    </ConfirmSheet>
  );
}

const ACCOUNT_NOTES = {
  removed: 'accountRemoved',
  kept: 'accountKept',
  none: null,
} as const satisfies Record<ErasureResult['account'], 'accountRemoved' | 'accountKept' | null>;

export type ErasedProps = { result: ErasureResult };

/** What went and what stayed, once the erasure is done. Nothing is emailed: the address is gone. */
export function Erased({ result }: ErasedProps) {
  const t = useTranslations('myData.erased');
  const note = ACCOUNT_NOTES[result.account];

  return (
    <div className="flex flex-col gap-3">
      <Heading level={2} className="text-lg font-semibold tracking-tight">
        {t('heading')}
      </Heading>
      <Paragraph size="sm" className="text-muted">
        {t('gone', {
          orders: t('orders', { count: result.orders }),
          tickets: t('tickets', { count: result.tickets }),
          reports: t('reports', { count: result.reports }),
        })}
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        {t('money')}
      </Paragraph>
      {note && (
        <Paragraph size="sm" className="text-muted">
          {t(note)}
        </Paragraph>
      )}
      <Paragraph size="sm" className="text-muted">
        {t('noEmail')}
      </Paragraph>
    </div>
  );
}
