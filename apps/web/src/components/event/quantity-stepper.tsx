'use client';

import { Minus, Plus } from '@gravity-ui/icons';
import { IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';

export type QuantityStepperProps = {
  name: string;
  count: number;
  canAdd: boolean;
  onChange: (direction: 1 | -1) => void;
};

export function QuantityStepper({ name, count, canAdd, onChange }: QuantityStepperProps) {
  const t = useTranslations('picker');

  return (
    <div className="flex items-center gap-1">
      <IconButton
        icon={Minus}
        label={t('fewer', { name })}
        className="size-11"
        isDisabled={count === 0}
        variant="tertiary"
        onPress={() => {
          onChange(-1);
        }}
      />
      <span aria-live="polite" className="w-8 text-center font-semibold tabular-nums">
        <span className="sr-only">{name}: </span>
        {count}
      </span>
      <IconButton
        icon={Plus}
        label={t('more', { name })}
        className="size-11"
        isDisabled={!canAdd}
        variant="tertiary"
        onPress={() => {
          onChange(1);
        }}
      />
    </div>
  );
}
