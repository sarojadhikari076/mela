'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Heading } from '@heroui/react';
import { IconButton } from '@mela/ui';
import { useTranslations } from 'use-intl';

import type { ScannableEvent } from '../lib/use-session';

export type GatePickerProps = {
  event: ScannableEvent;
  onChoose: (gateId: string) => void;
  onBack: () => void;
};

/** Every scan names its gate, so the person at it chooses once, before they start. */
export function GatePicker({ event, onChoose, onBack }: GatePickerProps) {
  const t = useTranslations('gates');

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4" id="main">
      <header className="flex items-center gap-3 pt-2">
        <IconButton
          icon={ArrowLeft}
          iconClassName="size-6"
          label={t('back')}
          size="lg"
          variant="ghost"
          onPress={onBack}
        />
        {/* eslint-disable-next-line no-restricted-syntax -- the scanner's bar title, sized to the bar beside its back button, not a page's (decision 1064). */}
        <Heading level={1} className="min-w-0 flex-1 truncate font-semibold">
          {event.name}
        </Heading>
      </header>
      <Heading level={2} className="text-2xl font-semibold">
        {t('heading')}
      </Heading>
      <ul className="flex flex-col gap-3">
        {event.gates.map(({ id, name }) => (
          <li key={id}>
            <Button
              fullWidth
              className="h-auto min-h-16 justify-start p-4 text-left text-lg font-semibold"
              size="lg"
              variant="secondary"
              onPress={() => {
                onChoose(id);
              }}
            >
              {name}
            </Button>
          </li>
        ))}
      </ul>
    </main>
  );
}
