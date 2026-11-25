'use client';

import { Button, Paragraph } from '@heroui/react';
import { attempt, occasionsControllerCancel } from '@mela/api-client';
import { occasionCan, type Occasion } from '@mela/contracts';
import { ConfirmSheet } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { CeremonyList } from './ceremony-list';
import { useFunction } from './function-context';
import { useFunctionWords } from './function-words';

type CancelSheetProps = { occasion: Occasion; onClose: () => void; onCancelled: () => void };

/** The host's alone: asked once, since a cancelled function stays as it ended. */
function CancelSheet({ occasion, onClose, onCancelled }: CancelSheetProps) {
  const t = useTranslations('functions.page');
  const words = useFunctionWords();
  const [isCancelling, setCancelling] = useState(false);

  const cancel = async () => {
    setCancelling(true);
    await attempt(() =>
      occasionsControllerCancel({ client: browserApi, path: { occasionId: occasion.id } }),
    );
    setCancelling(false);
    onCancelled();
  };

  return (
    <ConfirmSheet
      cancel={t('keep')}
      confirm={t('cancelFunction')}
      isPending={isCancelling}
      status="danger"
      title={t('cancelTitle', { name: words.name(occasion) })}
      onClose={onClose}
      onConfirm={() => void cancel()}
    >
      <Paragraph>{t('cancelBody')}</Paragraph>
    </ConfirmSheet>
  );
}

/** A function's overview (A3): its ceremonies, and for the host, cancelling it. */
export function FunctionOverview() {
  const t = useTranslations('functions.page');
  const { occasion, reload } = useFunction();
  const [isCancelling, setCancelling] = useState(false);
  const isPlanning = occasion.status === 'PLANNING';
  const canPlan = isPlanning && occasionCan(occasion.access, 'PLAN');
  const canCancel = isPlanning && occasionCan(occasion.access, 'MEMBERS');

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <CeremonyList canEdit={canPlan} occasion={occasion} onChanged={reload} />
      {canCancel && (
        <Button
          className="self-start"
          size="sm"
          variant="danger-soft"
          onPress={() => {
            setCancelling(true);
          }}
        >
          {t('cancelFunction')}
        </Button>
      )}
      {isCancelling && (
        <CancelSheet
          occasion={occasion}
          onClose={() => {
            setCancelling(false);
          }}
          onCancelled={() => {
            setCancelling(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
