'use client';

import { ArrowDownToLine, ArrowRotateLeft, CircleXmark, Envelope, Pencil } from '@gravity-ui/icons';
import {
  Button,
  Description,
  DropdownItem,
  DropdownSection,
  Label,
  Paragraph,
  Switch,
  toast,
} from '@heroui/react';
import {
  attempt,
  ordersControllerResendEmail,
  organizationOrderTicketsControllerPdf,
  refundsControllerCancel,
} from '@mela/api-client';
import type { OrderDetail } from '@mela/contracts';
import { ConfirmSheet, Problem, PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { saveBlob } from '../../lib/browser/download';
import { useProblem } from '../../lib/browser/use-problem';
import { RowMenu } from '../../shared/row-menu';

const LIVE_STATUSES = new Set(['PAID', 'PARTIALLY_REFUNDED']);

export type CancelDialogProps = {
  organizationId: string;
  order: OrderDetail;
  onClose: () => void;
  onDone: () => void;
};

function CancelDialog({ organizationId, order, onClose, onDone }: CancelDialogProps) {
  const t = useTranslations('orderActions.cancel');
  const sayProblem = useProblem();
  const [returnToSale, setReturnToSale] = useState(false);
  const [overrideScanned, setOverrideScanned] = useState(false);
  const hasUsedTickets = order.tickets.some(({ admittedAt }) => admittedAt !== null);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function cancel() {
    setIsBusy(true);
    setProblem(null);

    const result = await attempt(() =>
      refundsControllerCancel({
        client: browserApi,
        path: { orgId: organizationId, orderId: order.id },
        body: { returnToSale, overrideScanned },
      }),
    );

    setIsBusy(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    toast.success(t('done', { code: order.code }));
    onDone();
  }

  return (
    <ConfirmSheet
      cancel={t('keep')}
      confirm={t('confirm')}
      isPending={isBusy}
      status="danger"
      title={t('title', { code: order.code })}
      onClose={onClose}
      onConfirm={() => {
        void cancel();
      }}
    >
      <Paragraph size="sm">
        {order.tickets.length > 0 ? t('ticketsStop') : t('buyerEmailed')}
        {order.total.amountMinor > 0 && t('noMoney')}
      </Paragraph>
      {hasUsedTickets && (
        <Switch isSelected={overrideScanned} onChange={setOverrideScanned}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Label>{t('usedToo')}</Label>
          </Switch.Content>
        </Switch>
      )}
      <Switch isSelected={returnToSale} onChange={setReturnToSale}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Label>{t('sellAgain')}</Label>
        </Switch.Content>
        <Description>{t('sellAgainHint')}</Description>
      </Switch>
      {problem && <Problem message={problem} />}
    </ConfirmSheet>
  );
}

type Resend = { texted: string; word: 'resend' | 'resendTickets' | 'resendSms' };

/**
 * A resend goes by email to an address and by SMS to a proved number, each the order has (448).
 * Null when there is no live ticket to send, or nowhere to send it, as at a box office where the
 * buyer gave neither.
 */
function resendOf(order: OrderDetail, hasTickets: boolean): Resend | null {
  const { email, phone, phoneChannel, isPhoneVerified, status } = order;
  const texted = phoneChannel !== null && isPhoneVerified ? phone : '';

  if (!LIVE_STATUSES.has(status) || !hasTickets || (email === '' && texted === '')) {
    return null;
  }

  if (texted === '') {
    return { texted, word: 'resend' };
  }

  return { texted, word: email === '' ? 'resendSms' : 'resendTickets' };
}

export type OrderActionsProps = {
  organizationId: string;
  order: OrderDetail;
  canRefund: boolean;
  onRefund: () => void;
  onEdit: () => void;
  onChanged: () => void;
};

/** At the top of an order, so nobody scrolls past its details to act on it. */
export function OrderActions({
  organizationId,
  order,
  canRefund,
  onRefund,
  onEdit,
  onChanged,
}: OrderActionsProps) {
  const t = useTranslations('orderActions');
  const sayProblem = useProblem();
  const [isCancelling, setIsCancelling] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const path = { orgId: organizationId, orderId: order.id };
  const hasTickets = order.tickets.some(({ status }) => status === 'VALID');
  const isRefundInProgress = order.refunds.some(({ status }) => status === 'PENDING');

  const resendTo = resendOf(order, hasTickets);

  async function resend() {
    setIsSending(true);

    const result = await attempt(() => ordersControllerResendEmail({ client: browserApi, path }));

    setIsSending(false);

    if (result.ok) {
      toast.success(
        t('sending', { email: [order.email, resendTo?.texted].filter(Boolean).join(', ') }),
      );
    } else {
      toast.danger(sayProblem(result));
    }
  }

  async function download() {
    setIsDownloading(true);

    const result = await attempt(() =>
      organizationOrderTicketsControllerPdf({ client: browserApi, path, parseAs: 'blob' }),
    );

    setIsDownloading(false);

    if (result.ok && result.data instanceof Blob) {
      saveBlob(`tickets-${order.code}.pdf`, result.data);
    } else {
      toast.danger(result.ok ? t('downloadFailed') : sayProblem(result));
    }
  }

  const canCancel =
    canRefund && order.kind === 'SALE' && order.status === 'PAID' && !isRefundInProgress;

  /*
   * Five buttons in a drawer wrap onto three lines and read as five equally weighty choices.
   * Refunding, resending and downloading are what someone opens an order to do, so they stay in
   * the open; editing a buyer and cancelling are occasional, and occasional work belongs behind
   * one button rather than in front of the frequent work (decision 395).
   *
   * **Download stays out of the menu.** On a free order there is nothing to refund, and a menu is
   * worth its own button when it hides several things from a full row, not when it hides the only
   * other thing there is. Its word is "Download" rather than "Download tickets" because the drawer
   * has already said what the tickets are, and three words put a paid order's row on two lines at
   * a drawer's width.
   */
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('label')}>
      {canRefund && order.refundable.amountMinor > 0 && (
        <Button size="sm" variant="secondary" onPress={onRefund}>
          <ArrowRotateLeft aria-hidden />
          {t('refund')}
        </Button>
      )}
      {resendTo && (
        <PendingButton
          icon={Envelope}
          isPending={isSending}
          size="sm"
          variant="secondary"
          onPress={() => void resend()}
        >
          {t(resendTo.word)}
        </PendingButton>
      )}
      {hasTickets && (
        <PendingButton
          icon={ArrowDownToLine}
          isPending={isDownloading}
          size="sm"
          variant="secondary"
          onPress={() => void download()}
        >
          {t('download')}
        </PendingButton>
      )}
      <RowMenu
        label={t('more')}
        onAction={(key) => {
          if (key === 'edit') {
            onEdit();
          } else if (key === 'cancel') {
            setIsCancelling(true);
          }
        }}
      >
        <DropdownSection>
          <DropdownItem id="edit" textValue={t('editBuyer')}>
            <Pencil aria-hidden />
            <Label>{t('editBuyer')}</Label>
          </DropdownItem>
          {canCancel ? (
            <DropdownItem id="cancel" textValue={t('cancelOrder')} variant="danger">
              <CircleXmark aria-hidden />
              <Label>{t('cancelOrder')}</Label>
            </DropdownItem>
          ) : null}
        </DropdownSection>
      </RowMenu>
      {isCancelling && (
        <CancelDialog
          order={order}
          organizationId={organizationId}
          onClose={() => {
            setIsCancelling(false);
          }}
          onDone={() => {
            setIsCancelling(false);
            onChanged();
          }}
        />
      )}
    </div>
  );
}
