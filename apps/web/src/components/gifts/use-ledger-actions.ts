'use client';

import { attempt, giftsControllerApply } from '@mela/api-client';
import { ledgerCsv, ledgerCsvWords, type GiftFields } from '@mela/buyer-core';
import type { FamilyBooking, GiftEntry, GiftLedger, GiftOp } from '@mela/contracts';
import { saveBlob } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';

import { useWrittenAt } from './gift-words';

type LedgerActionsArgs = {
  booking: FamilyBooking;
  ledger: GiftLedger;
  token: string;
  onChanged: () => void;
};

/**
 * What the ledger's reader does to it: strike an entry, correct one by striking it and writing it
 * again so the book shows both (decision 953), and download it as a spreadsheet in the page's own
 * words (decision 957).
 */
export function useLedgerActions({ booking, ledger, token, onChanged }: LedgerActionsArgs) {
  const t = useTranslations('gifts');
  const problemText = useProblemText();
  const { time, day } = useWrittenAt();
  const [problem, setProblem] = useState<string | null>(null);

  const send = async (ops: GiftOp[]) => {
    const body = { ops };
    const result = await attempt(() =>
      giftsControllerApply({
        client: browserApi,
        path: { bookingId: booking.id },
        headers: familyHeaders(token),
        body,
      }),
    );

    if (result.ok) {
      setProblem(null);
      onChanged();
    } else {
      setProblem(problemText(result));
    }
  };

  return {
    problem,
    strike: (entry: GiftEntry) => send([{ op: 'STRIKE', key: entry.key }]),
    correct: (entry: GiftEntry, fields: GiftFields) =>
      send([
        { op: 'STRIKE', key: entry.key },
        { op: 'WRITE', key: crypto.randomUUID(), ...fields, writtenAt: new Date().toISOString() },
      ]),
    download: () => {
      const csv = ledgerCsv(
        ledger.entries,
        ledgerCsvWords((key) => t(key), { day, time }),
      );

      saveBlob(
        `${t('csv.file')}-${booking.date ?? booking.id}.csv`,
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      );
    },
  };
}
