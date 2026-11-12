'use client';

import { CreditCard, QrCode } from '@gravity-ui/icons';
import { Label, Radio, RadioGroup } from '@heroui/react';
import { DOOR_PAYMENTS, type DoorPayment } from '@mela/contracts';
import type { ComponentType, SVGProps } from 'react';
import { useTranslations } from 'use-intl';

/**
 * A banknote, drawn in Gravity's 16-point style. Gravity has no cash that isn't a dollar sign,
 * and a sale here is in rupees or pounds.
 */
function Banknote(props: SVGProps<SVGSVGElement>) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 16 16" {...props}>
      <rect height={8.5} rx={1.5} width={12.5} x={1.75} y={3.75} />
      <circle cx={8} cy={8} r={1.75} />
      <path d="M4.25 6.25v3.5M11.75 6.25v3.5" strokeLinecap="round" />
    </svg>
  );
}

const ICONS: Record<DoorPayment, ComponentType<SVGProps<SVGSVGElement>>> = {
  CASH: Banknote,
  QR: QrCode,
  CARD: CreditCard,
};

/** HeroUI's radio card: the content is the card, and `data-selected` draws the choice. */
const CARD =
  'group relative flex h-full w-full flex-col items-center gap-2 rounded-xl border border-border bg-surface px-2 pt-5 pb-3 text-center transition-colors data-[hovered=true]:bg-surface-secondary data-[focus-visible=true]:ring-2 data-[focus-visible=true]:ring-focus data-[selected=true]:border-accent data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-soft-foreground';

function isDoorPayment(value: string): value is DoorPayment {
  return (DOOR_PAYMENTS as readonly string[]).includes(value);
}

export type PaymentChoiceProps = {
  payment: DoorPayment;
  onChange: (payment: DoorPayment) => void;
};

/** How the buyer paid, as three cards a thumb can't miss at a busy counter. */
export function PaymentChoice({ payment, onChange }: PaymentChoiceProps) {
  const t = useTranslations('sell');

  return (
    <RadioGroup
      className="grid grid-cols-3 gap-2"
      value={payment}
      onChange={(value) => {
        if (isDoorPayment(value)) {
          onChange(value);
        }
      }}
    >
      <Label className="col-span-3">{t('paidBy')}</Label>
      {DOOR_PAYMENTS.map((option) => {
        const Icon = ICONS[option];

        return (
          <Radio key={option} className="mt-0" value={option}>
            <Radio.Content className={CARD}>
              <Radio.Control className="absolute top-2 right-2 size-4">
                <Radio.Indicator />
              </Radio.Control>
              <Icon aria-hidden className="size-6" />
              <span className="text-sm font-medium">{t(`payment.${option}`)}</span>
            </Radio.Content>
          </Radio>
        );
      })}
    </RadioGroup>
  );
}
