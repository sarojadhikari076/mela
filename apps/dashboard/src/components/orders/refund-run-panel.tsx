'use client';

import { ArrowDownToLine, ArrowRotateLeft } from '@gravity-ui/icons';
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
  Label,
  Paragraph,
  ProgressBar,
  Skeleton,
  Spinner,
} from '@heroui/react';
import {
  attempt,
  refundRunsControllerReport,
  refundRunsControllerRetry,
  refundRunsControllerStart,
  refundRunsControllerView,
} from '@ticketpulse/api-client';
import { refundRunSchema, type RefundRun } from '@ticketpulse/contracts';
import { formatCount, formatMoney, formatPlural } from '@ticketpulse/i18n';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';
import { FormError } from '../../shared/forms/form-error';
import { useLiveSignal, useLiveStatus } from '../../shared/live/live-provider';
import { Panel } from '../../shared/panel';
import { TextLink } from '../../shared/text-link';

const POLL_MS = 3_000;
/** While live, progress comes as it happens, and this only covers a lost signal. */
const LIVE_POLL_MS = 15_000;

const orders = (count: number) => formatPlural(count, 'order');

export type ConfirmDialogProps = {
  run: RefundRun;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

function ConfirmDialog({ run, isBusy, onClose, onConfirm }: ConfirmDialogProps) {
  const amount = formatMoney(run.remaining);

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
        <AlertDialogDialog aria-label="Confirm refunding everyone">
          <AlertDialogHeader>
            <AlertDialogIcon status="danger" />
            <AlertDialogHeading>Refund {amount} to everyone?</AlertDialogHeading>
          </AlertDialogHeader>
          <AlertDialogBody>
            <Paragraph size="sm">
              {orders(run.remainingOrders)} get all their money back, including booking fees, and
              every ticket stops working. The money leaves your Stripe balance, so check it covers
              this. It can’t be undone.
            </Paragraph>
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button variant="tertiary" onPress={onClose}>
              Not yet
            </Button>
            <Button isPending={isBusy} variant="danger" onPress={onConfirm}>
              Refund {amount}
            </Button>
          </AlertDialogFooter>
        </AlertDialogDialog>
      </AlertDialogContainer>
    </AlertDialogBackdrop>
  );
}

export type RefundRunPanelProps = {
  organizationId: string;
  eventId: string;
  eventSlug: string;
  eventName: string;
};

/** A cancelled event's refunds, started by someone allowed to move the money. Doc 07. */
export function RefundRunPanel({
  organizationId,
  eventId,
  eventSlug,
  eventName,
}: RefundRunPanelProps) {
  const router = useRouter();
  const [run, setRun] = useState<RefundRun | null>(null);
  const [pollCount, setPollCount] = useState(0);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const path = { orgId: organizationId, eventId };

  useEffect(() => {
    let isCurrent = true;

    async function load() {
      const result = await attempt(() =>
        refundRunsControllerView({
          client: browserApi,
          path: { orgId: organizationId, eventId },
        }),
      );

      if (!isCurrent) {
        return;
      }

      if (result.ok) {
        setRun(refundRunSchema.parse(result.data));
      } else {
        setProblem(result.message);
      }
    }

    void load();

    return () => {
      isCurrent = false;
    };
  }, [organizationId, eventId, pollCount]);

  const isRunning = run?.status === 'RUNNING';
  const wasRunning = useRef(false);

  // The figures around this panel come from the server, so they're read again once it's done.
  useEffect(() => {
    if (wasRunning.current && !isRunning) {
      router.refresh();
    }

    wasRunning.current = isRunning;
  }, [isRunning, router]);

  const liveStatus = useLiveStatus();

  useLiveSignal(
    (signal) => signal.topic === 'refunds' && signal.eventId === eventId,
    () => {
      setPollCount((count) => count + 1);
    },
  );

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    const timer = setInterval(
      () => {
        setPollCount((count) => count + 1);
      },
      liveStatus === 'live' ? LIVE_POLL_MS : POLL_MS,
    );

    return () => {
      clearInterval(timer);
    };
  }, [isRunning, liveStatus]);

  async function act(request: () => ReturnType<typeof refundRunsControllerStart>) {
    setIsBusy(true);
    setProblem(null);

    const result = await attempt(request);

    setIsBusy(false);
    setIsConfirming(false);

    if (result.ok) {
      setRun(refundRunSchema.parse(result.data));
    } else {
      setProblem(result.message);
    }
  }

  async function downloadReport() {
    setIsDownloading(true);

    const failure = await downloadCsv(`refunds ${eventName}`, () =>
      refundRunsControllerReport({ client: browserApi, path }),
    );

    setIsDownloading(false);
    setProblem(failure);
  }

  if (!run) {
    return problem ? <FormError message={problem} /> : <Skeleton className="h-28 rounded-lg" />;
  }

  const isIdle = run.status === 'NOT_STARTED';
  const nothingOwed = isIdle && run.remainingOrders === 0;
  // Failed orders are still owed, so they're already in `remainingOrders`.
  const total = run.refundedOrders + run.remainingOrders;
  const finished = run.refundedOrders + run.failures.length;

  if (nothingOwed && run.manualOrders === 0) {
    return null;
  }

  return (
    <Panel
      action={
        run.status !== 'NOT_STARTED' && (
          <Button
            isPending={isDownloading}
            size="sm"
            variant="ghost"
            onPress={() => void downloadReport()}
          >
            {({ isPending }) => (
              <>
                {isPending ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowDownToLine aria-hidden />
                )}
                Download report
              </>
            )}
          </Button>
        )
      }
      description={
        isIdle
          ? `${orders(run.remainingOrders)} still owed ${formatMoney(run.remaining)}. Nothing has been refunded yet.`
          : isRunning
            ? 'You can leave this page. It carries on, and buyers are emailed as each refund goes through.'
            : `${formatMoney(run.refunded)} went back on ${orders(run.refundedOrders)}.`
      }
      title={isRunning ? 'Refunding everyone' : 'Refunds for this event'}
    >
      {isRunning && (
        <ProgressBar aria-label="Refund progress" maxValue={Math.max(total, 1)} value={finished}>
          <Label>
            {formatCount(finished)} of {formatCount(total)} done
          </Label>
          <ProgressBar.Output />
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}

      {run.failures.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{orders(run.failures.length)} didn’t go through</p>
          <ul className="flex flex-col gap-1.5 text-sm">
            {run.failures.map(({ orderId, code, buyerName, amount, reason }) => (
              <li key={orderId} className="flex flex-wrap justify-between gap-x-4">
                <span className="min-w-0">
                  <TextLink
                    href={{ pathname: `/events/${eventSlug}/orders`, query: { order: orderId } }}
                  >
                    {code}
                  </TextLink>{' '}
                  {buyerName}, {formatMoney(amount)}
                </span>
                <span className="text-xs text-danger">{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {run.manualOrders > 0 && (
        <p className="text-sm text-muted">
          {orders(run.manualOrders)} weren’t paid through Stripe, so they need sorting out by hand.
        </p>
      )}

      {problem && <FormError message={problem} />}

      {isIdle && run.remainingOrders > 0 && (
        <div>
          <Button
            variant="danger"
            onPress={() => {
              setIsConfirming(true);
            }}
          >
            <ArrowRotateLeft aria-hidden />
            Refund everyone
          </Button>
        </div>
      )}

      {run.status === 'FINISHED' && run.failures.length > 0 && (
        <div>
          <Button
            isPending={isBusy}
            variant="secondary"
            onPress={() => void act(() => refundRunsControllerRetry({ client: browserApi, path }))}
          >
            <ArrowRotateLeft aria-hidden />
            Try the failed ones again
          </Button>
        </div>
      )}

      {isConfirming && (
        <ConfirmDialog
          isBusy={isBusy}
          run={run}
          onClose={() => {
            setIsConfirming(false);
          }}
          onConfirm={() => void act(() => refundRunsControllerStart({ client: browserApi, path }))}
        />
      )}
    </Panel>
  );
}
