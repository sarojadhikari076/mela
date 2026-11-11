'use client';

import { ArrowDownToLine, ArrowRotateLeft } from '@gravity-ui/icons';
import { Button, Label, Paragraph, ProgressBar, Skeleton, Spinner } from '@heroui/react';
import {
  attempt,
  problemOf,
  refundRunsControllerReport,
  refundRunsControllerRetry,
  refundRunsControllerStart,
} from '@mela/api-client';
import { refundRunsControllerViewOptions } from '@mela/api-client/query';
import { refundRunSchema, type RefundRun } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';
import { useProblem } from '../../lib/browser/use-problem';
import { useLiveStatus } from '../../shared/live/live-provider';
import { Panel } from '../../shared/panel';
import { TextLink } from '../../shared/text-link';

const POLL_MS = 3_000;
/** While live, progress comes as it happens, and this only covers a lost signal. */
const LIVE_POLL_MS = 15_000;

export type ConfirmDialogProps = {
  run: RefundRun;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

function ConfirmDialog({ run, isBusy, onClose, onConfirm }: ConfirmDialogProps) {
  const t = useTranslations('orderRefundRun.confirm');
  const amount = formatMoney(run.remaining);

  return (
    <ConfirmSheet
      cancel={t('notYet')}
      confirm={t('refund', { amount })}
      isPending={isBusy}
      status="danger"
      title={t('title', { amount })}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      <Paragraph size="sm">{t('body', { count: run.remainingOrders })}</Paragraph>
    </ConfirmSheet>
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
  const t = useTranslations('orderRefundRun');
  const sayProblem = useProblem();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const liveStatus = useLiveStatus();
  const path = useMemo(() => ({ orgId: organizationId, eventId }), [organizationId, eventId]);
  const viewOptions = refundRunsControllerViewOptions({ client: browserApi, path });

  /**
   * While a run is going, this asks again on a timer. The live stream already says when a refund
   * lands, so the timer only covers a lost signal and backs right off when the stream is up.
   */
  const view = useQuery({
    ...viewOptions,
    refetchInterval: ({ state }) =>
      state.data?.status === 'RUNNING' && (liveStatus === 'live' ? LIVE_POLL_MS : POLL_MS),
  });

  const run = view.data === undefined ? null : refundRunSchema.parse(view.data);
  const isRunning = run?.status === 'RUNNING';
  const wasRunning = useRef(false);
  const failure = view.error === null ? null : sayProblem(problemOf(view.error));

  // The figures around this panel come from the server, so they're read again once it's done.
  useEffect(() => {
    if (wasRunning.current && !isRunning) {
      router.refresh();
    }

    wasRunning.current = isRunning;
  }, [isRunning, router]);

  async function act(request: () => ReturnType<typeof refundRunsControllerStart>) {
    setIsBusy(true);
    setProblem(null);

    const result = await attempt(request);

    setIsBusy(false);
    setIsConfirming(false);

    if (result.ok) {
      // The answer is the run as it now is, so the panel shows it without a second read.
      queryClient.setQueryData(viewOptions.queryKey, result.data);
    } else {
      setProblem(sayProblem(result));
    }
  }

  async function downloadReport() {
    setIsDownloading(true);

    const failure = await downloadCsv(
      `refunds ${eventName}`,
      () => refundRunsControllerReport({ client: browserApi, path }),
      sayProblem,
    );

    setIsDownloading(false);
    setProblem(failure);
  }

  if (!run) {
    return (failure ?? problem) ? (
      <Problem message={failure ?? problem ?? ''} />
    ) : (
      <Skeleton className="h-28 rounded-lg" />
    );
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
                {t('downloadReport')}
              </>
            )}
          </Button>
        )
      }
      description={
        isIdle
          ? t('owed', { count: run.remainingOrders, amount: formatMoney(run.remaining) })
          : isRunning
            ? t('running')
            : t('wentBack', { count: run.refundedOrders, amount: formatMoney(run.refunded) })
      }
      title={isRunning ? t('titleRunning') : t('title')}
    >
      {isRunning && (
        <ProgressBar aria-label={t('progress')} maxValue={Math.max(total, 1)} value={finished}>
          <Label>{t('done', { finished, total })}</Label>
          <ProgressBar.Output />
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}

      {run.failures.length > 0 && (
        <div className="flex flex-col gap-2">
          <Paragraph size="sm" className="font-semibold">
            {t('failed', { count: run.failures.length })}
          </Paragraph>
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
        <Paragraph size="sm" className="text-muted">
          {t('manual', { count: run.manualOrders })}
        </Paragraph>
      )}

      {problem && <Problem message={problem} />}

      {isIdle && run.remainingOrders > 0 && (
        <div>
          <Button
            variant="danger"
            onPress={() => {
              setIsConfirming(true);
            }}
          >
            <ArrowRotateLeft aria-hidden />
            {t('refundEveryone')}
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
            {t('retry')}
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
