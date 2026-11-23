'use client';

import {
  Button,
  Description,
  Input,
  Label,
  ListBox,
  Paragraph,
  Select,
  Switch,
  TextField,
  toast,
} from '@heroui/react';
import { attempt, refundsControllerCreate } from '@mela/api-client';
import {
  createRequestKeys,
  refundSchema,
  REFUND_REASONS,
  type OrderDetail,
  type RefundReason,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ConfirmSheet, Problem, Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

import { RefundItemFields } from './refund-item-fields';
import { KINDS, useRefundQuote, type Kind } from './use-refund-quote';

export type SwitchRowProps = {
  label: string;
  description: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
};

function SwitchRow({ label, description, isSelected, onChange }: SwitchRowProps) {
  return (
    <Switch isSelected={isSelected} onChange={onChange}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Label>{label}</Label>
      </Switch.Content>
      <Description>{description}</Description>
    </Switch>
  );
}

export type OrderRefundFormProps = {
  organizationId: string;
  order: OrderDetail;
  onDone: () => void;
  onBack: () => void;
};

/** Every figure here comes from the server, which is what makes "Refund £x" true. */
export function OrderRefundForm({ organizationId, order, onDone, onBack }: OrderRefundFormProps) {
  const t = useTranslations('orderRefund');
  const tOrder = useTranslations('order');
  const tCommon = useTranslations('common');
  const sayProblem = useProblem();
  const [kind, setKind] = useState<Kind>('FULL');
  const [ticketIds, setTicketIds] = useState<string[]>([]);
  const [addOns, setAddOns] = useState<Record<string, string>>({});
  const [typedAmount, setTypedAmount] = useState('');
  const [includeFees, setIncludeFees] = useState(true);
  const [overrideScanned, setOverrideScanned] = useState(false);
  const hasUsedTickets = order.tickets.some(({ admittedAt }) => admittedAt !== null);
  const [returnToSale, setReturnToSale] = useState(false);
  const [reason, setReason] = useState<RefundReason>('REQUESTED_BY_CUSTOMER');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // One per choice, so a double click, or a retry after a lost answer, refunds once (decision 1057).
  const [keyFor] = useState(() => createRequestKeys(() => crypto.randomUUID()));

  const { selection, shownQuote, shownProblem, canRefund } = useRefundQuote({
    organizationId,
    orderId: order.id,
    kind,
    typedAmount,
    ticketIds,
    addOns,
    includeFees,
    returnToSale,
    refundableMinor: order.refundable.amountMinor,
  });
  const amount = shownQuote && formatMoney(shownQuote.amount);

  async function refund() {
    if (!selection || !canRefund) {
      return;
    }

    setIsBusy(true);
    setProblem(null);

    const result = await attempt(() =>
      refundsControllerCreate({
        client: browserApi,
        path: { orgId: organizationId, orderId: order.id },
        body: { ...selection, clientKey: keyFor(selection), reason, overrideScanned },
      }),
    );

    setIsBusy(false);
    setIsConfirming(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    const { status, failureReason } = refundSchema.parse(result.data);

    if (status === 'FAILED') {
      // A toast, not `setProblem`: `onDone` takes the drawer back to the order, so this form
      // unmounts in the same commit and the `Problem` panel below it would never reach the
      // screen, leaving the organiser on an order still reading Paid with nothing said at all —
      // on the one path where money was supposed to move and didn't.
      toast.danger(failureReason ?? t('stripeRefused'));
      onDone();
      return;
    }

    toast.success(
      status === 'SUCCEEDED' ? t('refundedAmount', { amount: amount ?? '' }) : t('sentToStripe'),
    );
    onDone();
  }

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label={t('what')}
        options={KINDS.map((id) => ({ id, label: t(`kind.${id}`) }))}
        size="md"
        value={kind}
        onChange={(id) => {
          setKind(KINDS.find((option) => option === id) ?? 'FULL');
        }}
      />

      {kind === 'ITEMS' && (
        <RefundItemFields
          addOns={addOns}
          order={order}
          setAddOns={setAddOns}
          setTicketIds={setTicketIds}
          ticketIds={ticketIds}
        />
      )}

      {kind === 'AMOUNT' && (
        <TextField fullWidth value={typedAmount} onChange={setTypedAmount}>
          <Label>{t('amount')}</Label>
          <Input inputMode="decimal" placeholder="10.00" />
          <Description>{t('amountHint', { most: formatMoney(order.refundable) })}</Description>
        </TextField>
      )}

      {kind !== 'AMOUNT' && (
        <div className="flex flex-col gap-3">
          {hasUsedTickets && (
            <SwitchRow
              description={t('usedHint')}
              isSelected={overrideScanned}
              label={t('usedToo')}
              onChange={setOverrideScanned}
            />
          )}
          <SwitchRow
            description={t('feeHint')}
            isSelected={includeFees}
            label={t('fee')}
            onChange={setIncludeFees}
          />
          <SwitchRow
            description={t('sellAgainHint')}
            isSelected={returnToSale}
            label={t('sellAgain')}
            onChange={setReturnToSale}
          />
        </div>
      )}

      <Select
        fullWidth
        value={reason}
        onChange={(value) => {
          setReason(REFUND_REASONS.find((known) => known === value) ?? 'OTHER');
        }}
      >
        <Label>{t('reason')}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {REFUND_REASONS.map((id) => (
              <ListBox.Item key={id} id={id} textValue={tOrder(`refundReason.${id}`)}>
                {tOrder(`refundReason.${id}`)}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <dl className="flex justify-between gap-4 border-t border-separator pt-4 text-sm font-semibold">
        <dt>{t('buyerGets')}</dt>
        <dd className="tabular-nums">{amount ?? '—'}</dd>
      </dl>
      {shownProblem && <Problem message={shownProblem} />}
      {problem && <Problem message={problem} />}

      <div className="flex justify-end gap-2">
        <Button variant="tertiary" onPress={onBack}>
          {tCommon('back')}
        </Button>
        <Button
          isDisabled={!canRefund}
          variant="danger"
          onPress={() => {
            setIsConfirming(true);
          }}
        >
          {amount ? t('refundAmount', { amount }) : t('refund')}
        </Button>
      </div>

      {isConfirming && (
        <ConfirmSheet
          cancel={t('keepIt')}
          confirm={t('refundAmount', { amount: String(amount) })}
          isPending={isBusy}
          status="danger"
          title={t('confirmTitle', { amount: String(amount), name: order.buyerName })}
          onClose={() => {
            setIsConfirming(false);
          }}
          onConfirm={() => {
            void refund();
          }}
        >
          <Paragraph size="sm">{t('confirmBody')}</Paragraph>
        </ConfirmSheet>
      )}
    </div>
  );
}
