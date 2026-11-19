'use client';

import { CircleXmark, Eye } from '@gravity-ui/icons';
import { Button, DropdownItem, Label } from '@heroui/react';
import type { BookingPaymentView } from '@mela/contracts';
import { STATUS_TONES, StatusChip } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { RowMenu } from '../../shared/row-menu';

import type { Amount, Open } from './money-panel-types';
import { ReceiptShare } from './receipt-share';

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
        <StatusChip tone={STATUS_TONES.bookingPayment[payment.status]}>
          {t(`status.${payment.status}`)}
        </StatusChip>
      </div>
      <PaymentActions canTake={canTake} payment={payment} venueName={venueName} onOpen={onOpen} />
    </li>
  );
}

type PaymentActionsProps = {
  payment: BookingPaymentView;
  canTake: boolean;
  venueName: string;
  onOpen: (open: Open) => void;
};

/**
 * "Money seen" while a payment waits, the receipt's share menu once it has one, and Void in the
 * row's menu, where a slip of the thumb can't reach it (decision 823).
 */
function PaymentActions({ payment, canTake, venueName, onOpen }: PaymentActionsProps) {
  const t = useTranslations('money.payment');
  const canAct = canTake && payment.status !== 'VOIDED';
  const receipt = payment.receipt && !payment.receipt.voided ? payment.receipt : null;

  if (!canAct && !receipt) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canAct && payment.status === 'RECORDED' && (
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
      {receipt && <ReceiptShare link={receipt.link} venueName={venueName} />}
      {canAct && (
        <span className="ms-auto">
          <RowMenu
            label={t('actions')}
            onAction={() => {
              onOpen({ kind: 'void', paymentId: payment.id });
            }}
          >
            <DropdownItem id="void" textValue={t('void')} variant="danger">
              <CircleXmark aria-hidden />
              <Label>{t('void')}</Label>
            </DropdownItem>
          </RowMenu>
        </span>
      )}
    </div>
  );
}
