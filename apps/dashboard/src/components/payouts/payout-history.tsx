'use client';

import { ArrowUpFromLine } from '@gravity-ui/icons';
import { Button, Chip, Paragraph, toast } from '@heroui/react';
import { attempt, payoutsControllerCancel } from '@mela/api-client';
import type { BankPayout, BankPayoutStatus, Page } from '@mela/contracts';
import { ConfirmSheet, EmptyState, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

/** Dates and amounts written on the server, so a browser's own `Intl` data can't change them. */
export type PayoutRow = BankPayout & { when: string; amountText: string };

type Words = ReturnType<typeof useTranslations<'payouts.bank'>>;

const COLORS: Record<BankPayoutStatus, 'default' | 'accent' | 'success' | 'danger' | 'warning'> = {
  REQUESTED: 'warning',
  APPROVED: 'accent',
  SENT: 'accent',
  PAID: 'success',
  FAILED: 'danger',
  CANCELLED: 'default',
};

type CancelPayoutProps = { organizationId: string; payout: PayoutRow };

/** Only while Mela hasn't approved it. The money goes straight back to what is available. */
function CancelPayout({ organizationId, payout }: CancelPayoutProps) {
  const t = useTranslations('payouts.bank');
  const router = useRouter();
  const sayProblem = useProblem();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function cancel() {
    setIsBusy(true);

    const result = await attempt(() =>
      payoutsControllerCancel({
        client: browserApi,
        path: { orgId: organizationId, payoutId: payout.id },
      }),
    );

    setIsBusy(false);

    if (!result.ok) {
      setProblem(sayProblem(result));

      return;
    }

    setIsOpen(false);
    toast.success(t('cancelled'));
    router.refresh();
  }

  return (
    <>
      <Button
        size="sm"
        variant="tertiary"
        onPress={() => {
          setProblem(null);
          setIsOpen(true);
        }}
      >
        {t('cancel')}
      </Button>
      {isOpen && (
        <ConfirmSheet
          cancel={t('keep')}
          confirm={t('cancelConfirm')}
          isPending={isBusy}
          status="warning"
          title={t('cancelTitle', { amount: payout.amountText })}
          onClose={() => {
            setIsOpen(false);
          }}
          onConfirm={() => {
            void cancel();
          }}
        >
          <Paragraph size="sm">{t('cancelBody')}</Paragraph>
          {problem && <Problem message={problem} />}
        </ConfirmSheet>
      )}
    </>
  );
}

const columns = (t: Words, organizationId: string, canEdit: boolean): DataColumn<PayoutRow>[] => [
  {
    id: 'asked',
    header: t('column.asked'),
    isRowHeader: true,
    cell: ({ when, requestedByName }) => (
      <span className="flex flex-col">
        <span className="whitespace-nowrap">{when}</span>
        <span className="on-card-hidden text-xs text-muted">
          {t('askedBy', { name: requestedByName })}
        </span>
      </span>
    ),
  },
  {
    id: 'to',
    header: t('column.to'),
    from: 'roomy',
    // On a card this is the one line under the date, so it carries what the other cells fold away.
    cell: ({ bankName, accountNumberLast4, requestedByName, bankReference, failureReason }) => (
      <span className="whitespace-nowrap text-muted">
        <span className="on-card-only">{t('askedBy', { name: requestedByName })} · </span>
        {t('account', { bank: bankName, last4: accountNumberLast4 })}
        {(bankReference ?? failureReason) && (
          <span className="on-card-only">
            {' · '}
            {failureReason ?? t('reference', { reference: bankReference ?? '' })}
          </span>
        )}
      </span>
    ),
  },
  {
    id: 'status',
    header: t('column.status'),
    card: 'state',
    cell: ({ status, bankReference, failureReason }) => (
      <span className="flex flex-col items-start gap-1">
        <Chip color={COLORS[status]} size="sm" variant="soft">
          {t(`status.${status}`)}
        </Chip>
        {bankReference && (
          <span className="on-card-hidden font-mono text-xs text-muted">
            {t('reference', { reference: bankReference })}
          </span>
        )}
        {failureReason && (
          <span className="on-card-hidden text-xs whitespace-normal text-muted">
            {failureReason}
          </span>
        )}
      </span>
    ),
  },
  {
    id: 'amount',
    header: t('column.amount'),
    align: 'end',
    card: 'amount',
    cell: ({ amountText }) => <span className="whitespace-nowrap tabular-nums">{amountText}</span>,
  },
  ...(canEdit
    ? [
        {
          id: 'actions',
          header: t('column.actions'),
          isHeaderHidden: true,
          cell: (row: PayoutRow) =>
            row.status === 'REQUESTED' ? (
              <CancelPayout organizationId={organizationId} payout={row} />
            ) : null,
        },
      ]
    : []),
];

export type PayoutHistoryProps = {
  organizationId: string;
  page: Page<PayoutRow>;
  /** The owner, who alone asks for payouts and takes them back. */
  canEdit: boolean;
};

/** The organisation's payouts to its bank, newest first, each with where it is. */
export function PayoutHistory({ organizationId, page, canEdit }: PayoutHistoryProps) {
  const t = useTranslations('payouts.bank');

  return (
    <DataGrid
      columns={columns(t, organizationId, canEdit)}
      empty={
        <EmptyState isPlain icon={ArrowUpFromLine} size="sm" title={t('empty.title')}>
          {t('empty.hint')}
        </EmptyState>
      }
      getRowId={({ id }) => id}
      label={t('title')}
      page={page}
    />
  );
}
