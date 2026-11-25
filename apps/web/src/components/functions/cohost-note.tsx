'use client';

import { Button, Paragraph } from '@heroui/react';
import { attempt, occasionPeopleControllerLeave } from '@mela/api-client';
import type { Occasion } from '@mela/contracts';
import { ConfirmSheet } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useRouter } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { familyHeaders } from '../family/family-session';

import { useFunctionWords } from './function-words';

export type CohostNoteProps = { occasion: Occasion; token: string };

/** A co-host's own line: who the host said they are, and leaving the function. */
export function CohostNote({ occasion, token }: CohostNoteProps) {
  const t = useTranslations('functions.people');
  const words = useFunctionWords();
  const router = useRouter();
  const [isAsking, setAsking] = useState(false);

  const leave = async () => {
    const result = await attempt(() =>
      occasionPeopleControllerLeave({
        client: browserApi,
        headers: familyHeaders(token),
        path: { occasionId: occasion.id },
      }),
    );

    if (result.ok) {
      router.push('/functions');
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Paragraph className="text-muted" size="sm">
        {t('asCohost', { name: occasion.access.name })}
      </Paragraph>
      <Button
        size="sm"
        variant="tertiary"
        onPress={() => {
          setAsking(true);
        }}
      >
        {t('leave')}
      </Button>
      {isAsking && (
        <ConfirmSheet
          cancel={t('keep')}
          confirm={t('leave')}
          status="danger"
          title={t('leaveTitle', { function: words.name(occasion) })}
          onClose={() => {
            setAsking(false);
          }}
          onConfirm={() => void leave()}
        >
          <Paragraph>{t('leaveBody')}</Paragraph>
        </ConfirmSheet>
      )}
    </div>
  );
}
