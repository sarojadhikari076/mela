'use client';

import { PaperPlane } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { attempt, occasionGuestsControllerSendInvitations } from '@mela/api-client';
import {
  DELIVERY_CHECKS_MS,
  languageOf,
  sentInvitationsSchema,
  type HouseholdView,
} from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { Announce, PendingButton, Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { Panel } from '../ui/panel';
import { useProblem } from '../use-problem';

/** Reads the list again a few times after invitations are queued, until the page is left. */
function useReadAgainAfterSending(onSent: () => void) {
  const [sends, setSends] = useState(0);

  useEffect(() => {
    if (sends === 0) {
      return;
    }

    const timers = DELIVERY_CHECKS_MS.map((delay) => setTimeout(onSent, delay));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [onSent, sends]);

  return () => {
    setSends((count) => count + 1);
  };
}

export type SendInvitationsProps = {
  occasionId: string;
  households: readonly HouseholdView[];
  /** The list is read again, so each household says how it was sent. */
  onSent: () => void;
};

/**
 * Sending a function's invitations (ADR 0015): every household not sent yet gets its own link by
 * the best way Mela has, in the Mela app with a push, else by email, else by text. Those with no
 * mobile or address are counted, so the family knows whose links to share themselves.
 */
export function SendInvitations({ occasionId, households, onSent }: SendInvitationsProps) {
  const t = useTranslations('functions.invitations');
  const language = languageOf(useLocale());
  const sayProblem = useProblem();
  const [said, setSaid] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isSending, setSending] = useState(false);
  const readAgainSoon = useReadAgainAfterSending(onSent);
  // Only those Mela can reach (decision 1133); the rest are shared from the family's phone.
  const unsent = households.filter(({ sent, reachable }) => sent === null && reachable).length;
  const toShare = households.filter(({ sent, reachable }) => sent === null && !reachable).length;
  const shown = (count: number) => digitsIn(count, language);

  const send = async () => {
    setSending(true);
    setProblem(null);

    const result = await attempt(() =>
      occasionGuestsControllerSendInvitations({
        client: browserApi,
        path: { occasionId },
        body: {},
      }),
    );

    setSending(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    const { queued, unreachable } = sentInvitationsSchema.parse(result.data);

    setSaid(
      [
        t('sent', { count: queued, shown: shown(queued) }),
        unreachable > 0 ? t('unreachable', { count: unreachable, shown: shown(unreachable) }) : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
    onSent();

    if (queued > 0) {
      readAgainSoon();
    }
  };

  return (
    <Panel description={t('description')} title={t('title')}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Paragraph className="min-w-0 grow basis-48" size="sm">
          {unsent > 0
            ? t('toSend', { count: unsent, shown: shown(unsent) })
            : toShare > 0
              ? t('unreachable', { count: toShare, shown: shown(toShare) })
              : t('allSent')}
        </Paragraph>
        <PendingButton
          className="shrink-0"
          icon={PaperPlane}
          isDisabled={unsent === 0}
          isPending={isSending}
          onPress={() => void send()}
        >
          {t('send')}
        </PendingButton>
      </div>
      {problem && <Problem message={problem} />}
      <Announce message={said} />
      {said && (
        <Paragraph role="status" size="sm">
          {said}
        </Paragraph>
      )}
    </Panel>
  );
}
