'use client';

import { CircleInfo } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';
import type { EventView } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export type FeeInfoProps = { feeMode: EventView['feeMode'] };

export function FeeInfo({ feeMode }: FeeInfoProps) {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTranslations('tickets');

  return (
    <Tooltip delay={0} isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        isIconOnly
        aria-label={t('howFees')}
        size="sm"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <CircleInfo aria-hidden />
      </Button>
      <Tooltip.Content className="max-w-xs" placement="bottom start">
        {t(`feeNote.${feeMode}`)}
      </Tooltip.Content>
    </Tooltip>
  );
}
