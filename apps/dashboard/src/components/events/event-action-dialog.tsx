'use client';

import { Input, Label, Paragraph, TextField } from '@heroui/react';
import type { EventAction, EventView } from '@mela/contracts';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useProblem } from '../../lib/browser/use-problem';

import { runEventAction } from './event-lifecycle';

type ConfirmedAction = Exclude<EventAction, 'PUBLISH'>;

const STATUSES: Record<ConfirmedAction, 'warning' | 'danger'> = {
  UNPUBLISH: 'warning',
  ARCHIVE: 'warning',
  CANCEL: 'danger',
};

export type EventActionDialogProps = {
  organizationId: string;
  event: EventView;
  action: ConfirmedAction;
  onClose: () => void;
  onDone: () => void;
};

export function EventActionDialog({
  organizationId,
  event,
  action,
  onClose,
  onDone,
}: EventActionDialogProps) {
  const t = useTranslations('eventActions');
  const sayProblem = useProblem();
  const status = STATUSES[action];
  const [typedName, setTypedName] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Doc 04: typing is only for the destructive case, so nobody learns to skim past it.
  const needsName = action === 'CANCEL';

  async function run() {
    setIsBusy(true);
    setProblem(null);

    const failure = await runEventAction(organizationId, event, action);

    setIsBusy(false);

    if (failure) {
      setProblem(sayProblem(failure));
      return;
    }

    onDone();
  }

  return (
    <ConfirmSheet
      cancel={t('keepEvent')}
      confirm={t(`confirm.${action}.confirm`)}
      isConfirmDisabled={needsName && typedName.trim() !== event.name}
      isPending={isBusy}
      status={status}
      title={t(`confirm.${action}.title`)}
      onClose={onClose}
      onConfirm={() => {
        void run();
      }}
    >
      <Paragraph size="sm">{t(`confirm.${action}.body`)}</Paragraph>
      {needsName && (
        <TextField fullWidth value={typedName} onChange={setTypedName}>
          <Label>{t('typeName', { name: event.name })}</Label>
          <Input />
        </TextField>
      )}
      {problem && <Problem message={problem} />}
    </ConfirmSheet>
  );
}
