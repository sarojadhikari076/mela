'use client';

import { Persons } from '@gravity-ui/icons';
import { Button, toast } from '@heroui/react';
import { attempt, occasionGuestsControllerKeepAsContacts } from '@mela/api-client';
import { keptContactsSchema, languageOf, type HouseholdView } from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

import { ContactPicker } from './contact-picker';

export type GuestContactsProps = {
  occasionId: string;
  households: readonly HouseholdView[];
  /** What changed, said on the list, which then reads itself again. */
  onDone: (said: string) => void;
};

/**
 * The guest list and the caller's own contacts (decision 1126): inviting from them, and keeping
 * the function's households as contacts for the next one.
 */
export function GuestContacts({ occasionId, households, onDone }: GuestContactsProps) {
  const t = useTranslations('functions.contacts');
  const language = languageOf(useLocale());
  const sayProblem = useProblem();
  const [isPicking, setPicking] = useState(false);
  const [isKeeping, setKeeping] = useState(false);

  const keep = async () => {
    setKeeping(true);

    const result = await attempt(() =>
      occasionGuestsControllerKeepAsContacts({ client: browserApi, path: { occasionId } }),
    );

    setKeeping(false);

    if (!result.ok) {
      toast.danger(sayProblem(result));
      return;
    }

    const { kept } = keptContactsSchema.parse(result.data);

    onDone(t('kept', { count: kept, shown: digitsIn(kept, language) }));
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="secondary"
        onPress={() => {
          setPicking(true);
        }}
      >
        <Persons aria-hidden />
        {t('fromContacts')}
      </Button>
      {households.length > 0 && (
        <Button isPending={isKeeping} size="sm" variant="tertiary" onPress={() => void keep()}>
          {t('keep')}
        </Button>
      )}
      {isPicking && (
        <ContactPicker
          households={households}
          occasionId={occasionId}
          onClose={() => {
            setPicking(false);
          }}
          onInvited={(count) => {
            setPicking(false);
            onDone(t('invited', { count, shown: digitsIn(count, language) }));
          }}
        />
      )}
    </div>
  );
}
