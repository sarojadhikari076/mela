'use client';

import { CircleXmark, Eye } from '@gravity-ui/icons';
import { Button, Chip } from '@heroui/react';
import type { BookingPaymentView } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import type { Amount, Open } from './money-panel-types';
import { ReceiptShare } from './receipt-share';

const STATUS_COLORS = { RECORDED: 'warning', CONFIRMED: 'success', VOIDED: 'default' } as const;

type PaymentRowProps = {
  payment: BookingPaymentView;
  amount: Amount;
  canTake: boolean;
  venueName: string;
  onOpen: (open: Open) => void;
};

/** One payment: what, how, who took it, its receipt, and what a cashier can do with it. */
export function PaymentRow({ payment, amount, canTake, venueName, onOpen }: PaymentRowProps) {
  const t = useTranslations('money');
  const notes = [
    payment.receipt && t('payment.receipt', { number: payment.receipt.number }),
    payment.voidReason && t('payment.voidedBecause', { reason: payment.voidReason }),
  ].filter(Boolean);

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-base font-semibold tabular-nums">
            {amount(payment.amountMinor)}
          </span>
          <span className="text-xs text-muted">
            {t(`method.${payment.method}`)} · {payment.payer} ·{' '}
            {t('payment.takenBy', { name: payment.receivedByName })}
          </span>
          {notes.map((note) => (
            <span key={note} className="text-xs text-muted">
              {note}
            </span>
          ))}
        </div>
        <Chip color={STATUS_COLORS[payment.status]} size="sm" variant="soft">
          {t(`status.${payment.status}`)}
        </Chip>
      </div>
      {canTake && payment.status !== 'VOIDED' && (
        <PaymentActions payment={payment} onOpen={onOpen} />
      )}
      {payment.receipt && !payment.receipt.voided && (
        <ReceiptShare link={payment.receipt.link} venueName={venueName} />
      )}
    </li>
  );
}

type PaymentActionsProps = { payment: BookingPaymentView; onOpen: (open: Open) => void };

function PaymentActions({ payment, onOpen }: PaymentActionsProps) {
  const t = useTranslations('money.payment');

  return (
    <div className="flex flex-wrap gap-2">
      {payment.status === 'RECORDED' && (
        <Button
          size="sm"
          onPress={() => {
            onOpen({ kind: 'see', paymentId: payment.id });
          }}
        >
          <Eye aria-hidden />
          {t('seen')}
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onPress={() => {
          onOpen({ kind: 'void', paymentId: payment.id });
        }}
      >
        <CircleXmark aria-hidden />
        {t('void')}
      </Button>
    </div>
  );
}
