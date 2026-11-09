'use client';

import {
  ArrowDownToLine,
  ArrowRotateLeft,
  CircleXmark,
  Ellipsis,
  Envelope,
  Pencil,
} from '@gravity-ui/icons';
import {
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContainer,
  AlertDialogDialog,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  Button,
  Description,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  Label,
  Paragraph,
  Spinner,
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
import { Problem } from '@mela/ui';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { saveBlob } from '../../lib/browser/download';

const LIVE_STATUSES = new Set(['PAID', 'PARTIALLY_REFUNDED']);

export type CancelDialogProps = {
  organizationId: string;
  order: OrderDetail;
  onClose: () => void;
  onDone: () => void;
};

function CancelDialog({ organizationId, order, onClose, onDone }: CancelDialogProps) {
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
      setProblem(result.message);
      return;
    }

    toast.success(`${order.code} cancelled`);
    onDone();
  }

  return (
    <AlertDialogBackdrop
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <AlertDialogContainer>
        <AlertDialogDialog aria-label="Cancel order">
          <AlertDialogHeader>
            <AlertDialogIcon status="danger" />
            <AlertDialogHeading>Cancel {order.code}?</AlertDialogHeading>
          </AlertDialogHeader>
          <AlertDialogBody className="flex flex-col gap-3">
            <Paragraph size="sm">
              {order.tickets.length > 0
                ? 'Every ticket stops working, and the buyer gets an email. '
                : 'The buyer gets an email. '}
              {order.total.amountMinor > 0 &&
                'No money goes back. To return it, refund the order instead.'}
            </Paragraph>
            {hasUsedTickets && (
              <Switch isSelected={overrideScanned} onChange={setOverrideScanned}>
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                  <Label>Cancel used tickets too</Label>
                </Switch.Content>
              </Switch>
            )}
            <Switch isSelected={returnToSale} onChange={setReturnToSale}>
              <Switch.Content>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <Label>Sell these places again</Label>
              </Switch.Content>
              <Description>Leave off if you’d rather keep them out of sale.</Description>
            </Switch>
            {problem && <Problem message={problem} />}
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button variant="tertiary" onPress={onClose}>
              Keep order
            </Button>
            <Button isPending={isBusy} variant="danger" onPress={() => void cancel()}>
              Cancel order
            </Button>
          </AlertDialogFooter>
        </AlertDialogDialog>
      </AlertDialogContainer>
    </AlertDialogBackdrop>
  );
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
  const [isCancelling, setIsCancelling] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const path = { orgId: organizationId, orderId: order.id };
  const isLive = LIVE_STATUSES.has(order.status);
  const hasTickets = order.tickets.some(({ status }) => status === 'VALID');
  const isRefundInProgress = order.refunds.some(({ status }) => status === 'PENDING');

  async function resend() {
    setIsSending(true);

    const result = await attempt(() => ordersControllerResendEmail({ client: browserApi, path }));

    setIsSending(false);

    if (result.ok) {
      toast.success(`Sending the tickets to ${order.email}`);
    } else {
      toast.danger(result.message);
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
      toast.danger(result.ok ? 'That download didn’t work. Try again.' : result.message);
    }
  }

  const canCancel =
    canRefund && order.kind === 'SALE' && order.status === 'PAID' && !isRefundInProgress;

  /*
   * Five buttons in a drawer wrapped onto three lines, which reads as five equally weighty
   * choices and is none of them. Refunding, resending and downloading are what someone opens an
   * order to do, so they stay in the open; editing a buyer and cancelling are occasional, and
   * occasional work belongs behind one button rather than in front of the frequent work.
   *
   * **Download came back out of the menu.** On a free order there is nothing to refund, which
   * left Resend email alone beside the `...` and half a row of nothing: a menu is worth its own
   * button when it is hiding several things from a full row, and not when it is hiding the only
   * other thing there is. Its word is "Download" rather than "Download tickets" because the
   * drawer it sits in has already said what the tickets are, and the three words would have put
   * a paid order's row on two lines at a drawer's width.
   */
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Order actions">
      {canRefund && order.refundable.amountMinor > 0 && (
        <Button size="sm" variant="secondary" onPress={onRefund}>
          <ArrowRotateLeft aria-hidden />
          Refund
        </Button>
      )}
      {isLive && hasTickets && (
        <Button isPending={isSending} size="sm" variant="secondary" onPress={() => void resend()}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Envelope aria-hidden />}
              Resend email
            </>
          )}
        </Button>
      )}
      {hasTickets && (
        <Button
          isPending={isDownloading}
          size="sm"
          variant="secondary"
          onPress={() => void download()}
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <ArrowDownToLine aria-hidden />}
              Download
            </>
          )}
        </Button>
      )}
      <DropdownRoot>
        <Button isIconOnly aria-label="More order actions" size="sm" variant="ghost">
          <Ellipsis aria-hidden />
        </Button>
        <DropdownPopover>
          <DropdownMenu
            aria-label="More order actions"
            onAction={(key) => {
              if (key === 'edit') {
                onEdit();
              } else if (key === 'cancel') {
                setIsCancelling(true);
              }
            }}
          >
            <DropdownSection>
              <DropdownItem id="edit" textValue="Edit buyer">
                <Pencil aria-hidden />
                <Label>Edit buyer</Label>
              </DropdownItem>
              {canCancel ? (
                <DropdownItem id="cancel" textValue="Cancel order" variant="danger">
                  <CircleXmark aria-hidden />
                  <Label>Cancel order</Label>
                </DropdownItem>
              ) : null}
            </DropdownSection>
          </DropdownMenu>
        </DropdownPopover>
      </DropdownRoot>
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
