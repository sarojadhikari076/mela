'use client';

import { QrCode, ShoppingCart } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useTranslations } from 'use-intl';

export type DoorMode = 'scan' | 'sell';

export type ModeSwitchProps = { mode: DoorMode; onChange: (mode: DoorMode) => void };

/** Scanning and selling side by side, for someone who works the gate and the box office. */
export function ModeSwitch({ mode, onChange }: ModeSwitchProps) {
  const t = useTranslations('mode');

  return (
    <div aria-label={t('label')} className="grid grid-cols-2 gap-2" role="group">
      {(['scan', 'sell'] as const).map((option) => (
        <Button
          key={option}
          aria-pressed={mode === option}
          variant={mode === option ? 'primary' : 'secondary'}
          onPress={() => {
            onChange(option);
          }}
        >
          {option === 'scan' ? <QrCode aria-hidden /> : <ShoppingCart aria-hidden />}
          {t(option)}
        </Button>
      ))}
    </div>
  );
}
