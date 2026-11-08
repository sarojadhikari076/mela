'use client';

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
  Checkbox,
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
import { attempt, refundsControllerCreate, refundsControllerQuote } from '@mela/api-client';
import {
  refundQuoteSchema,
  refundSchema,
  REFUND_REASONS,
  type OrderDetail,
  type RefundQuote,
  type RefundReason,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { parseAmount } from '@mela/pricing';
import { Problem, Segmented } from '@mela/ui';
import { useEffect, useMemo, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { REFUND_REASON_LABELS } from '../../lib/labels/order-labels';

const ADMISSION = 'ADMISSION';
const QUOTE_DELAY_MS = 250;
const KINDS = [
  { id: 'FULL', label: 'Everything left' },
  { id: 'ITEMS', label: 'Choose items' },
  { id: 'AMOUNT', label: 'An amount' },
] as const;

type Kind = (typeof KINDS)[number]['id'];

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
  const [kind, setKind] = useState<Kind>('FULL');
  const [ticketIds, setTicketIds] = useState<string[]>([]);
  const [addOns, setAddOns] = useState<Record<string, string>>({});
  const [typedAmount, setTypedAmount] = useState('');
  const [includeFees, setIncludeFees] = useState(true);
  const [overrideScanned, setOverrideScanned] = useState(false);
  const hasUsedTickets = order.tickets.some(({ admittedAt }) => admittedAt !== null);
  const [returnToSale, setReturnToSale] = useState(false);
  const [reason, setReason] = useState<RefundReason>('REQUESTED_BY_CUSTOMER');
  const [quote, setQuote] = useState<RefundQuote | null>(null);
  const [quoteProblem, setQuoteProblem] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // One per form, so a double click, or a retry after a lost answer, refunds once.
  const [clientKey] = useState(() => crypto.randomUUID());

  const tickets = order.tickets.filter(
    ({ status, isRefunding }) => status === 'VALID' && !isRefunding,
  );
  const extras = order.items
    .filter(({ itemType }) => itemType !== ADMISSION)
    .map((item) => ({ ...item, left: item.quantity - item.refundedQuantity }))
    .filter(({ left }) => left > 0);

  const selection = useMemo(() => {
    if (kind === 'AMOUNT') {
      const amountMinor = parseAmount(typedAmount);

      // Null is "not a number yet" and zero is "£0.00", and both leave nothing to refund — but
      // they are different things, and truthiness said so only by accident.
      return amountMinor !== null && amountMinor > 0 ? { kind, amountMinor } : null;
    }

    if (kind === 'FULL') {
      return { kind, includeFees, returnToSale };
    }

    const items = Object.entries(addOns).flatMap(([orderItemId, text]) => {
      const quantity = Number(text);

      return Number.isInteger(quantity) && quantity > 0 ? [{ orderItemId, quantity }] : [];
    });

    return ticketIds.length + items.length > 0
      ? { kind, ticketIds, items, includeFees, returnToSale }
      : null;
  }, [kind, typedAmount, ticketIds, addOns, includeFees, returnToSale]);

  useEffect(() => {
    if (!selection) {
      return undefined;
    }

    let isCurrent = true;
    const timer = setTimeout(() => {
      void attempt(() =>
        refundsControllerQuote({
          client: browserApi,
          path: { orgId: organizationId, orderId: order.id },
          body: selection,
        }),
      ).then((result) => {
        if (isCurrent) {
          setQuote(result.ok ? refundQuoteSchema.parse(result.data) : null);
          setQuoteProblem(result.ok ? null : result.message);
        }
      });
    }, QUOTE_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [selection, organizationId, order.id]);

  const shownQuote = selection ? quote : null;
  const shownProblem = selection ? quoteProblem : null;
  const amount = shownQuote && formatMoney(shownQuote.amount);

  async function refund() {
    if (!selection) {
      return;
    }

    setIsBusy(true);
    setProblem(null);

    const result = await attempt(() =>
      refundsControllerCreate({
        client: browserApi,
        path: { orgId: organizationId, orderId: order.id },
        body: { ...selection, clientKey, reason, overrideScanned },
      }),
    );

    setIsBusy(false);
    setIsConfirming(false);

    if (!result.ok) {
      setProblem(result.message);
      return;
    }

    const { status, failureReason } = refundSchema.parse(result.data);

    if (status === 'FAILED') {
      // A toast, not `setProblem`: `onDone` takes the drawer back to the order, so this form
      // unmounts in the same commit and the `Problem` panel below it never reached the screen.
      // The organiser was returned to an order still reading Paid with nothing said at all —
      // on the one path where money was supposed to move and didn't.
      toast.danger(failureReason ?? 'Stripe refused this refund.');
      onDone();
      return;
    }

    toast.success(
      status === 'SUCCEEDED'
        ? `Refunded ${amount ?? ''}`
        : 'Refund sent to Stripe. It’s on its way.',
    );
    onDone();
  }

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="What to refund"
        options={KINDS}
        size="md"
        value={kind}
        onChange={(id) => {
          setKind(KINDS.find((option) => option.id === id)?.id ?? 'FULL');
        }}
      />

      {kind === 'ITEMS' && (
        <div className="flex flex-col gap-2">
          {tickets.map(({ id, name, manualCode }) => (
            <Checkbox
              key={id}
              isSelected={ticketIds.includes(id)}
              onChange={(isSelected) => {
                setTicketIds((chosen) =>
                  isSelected ? [...chosen, id] : chosen.filter((ticketId) => ticketId !== id),
                );
              }}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>
                  {name} <span className="font-mono text-xs text-muted">{manualCode}</span>
                </Label>
              </Checkbox.Content>
            </Checkbox>
          ))}
          {extras.map(({ id, name, left }) => (
            <TextField
              key={id}
              fullWidth
              value={addOns[id] ?? ''}
              onChange={(value) => {
                setAddOns((chosen) => ({ ...chosen, [id]: value }));
              }}
            >
              <Label>
                {name}, how many of {left}
              </Label>
              <Input inputMode="numeric" />
            </TextField>
          ))}
          {tickets.length + extras.length === 0 && (
            <Paragraph size="sm" className="text-muted">
              Everything on this order has been refunded.
            </Paragraph>
          )}
        </div>
      )}

      {kind === 'AMOUNT' && (
        <TextField fullWidth value={typedAmount} onChange={setTypedAmount}>
          <Label>Amount</Label>
          <Input inputMode="decimal" placeholder="10.00" />
          <Description>
            Up to {formatMoney(order.refundable)}. Money only, so every ticket stays valid.
          </Description>
        </TextField>
      )}

      {kind !== 'AMOUNT' && (
        <div className="flex flex-col gap-3">
          {hasUsedTickets && (
            <SwitchRow
              description="Someone has already been let in on this order. Their ticket stops working."
              isSelected={overrideScanned}
              label="Refund used tickets too"
              onChange={setOverrideScanned}
            />
          )}
          <SwitchRow
            description="Also gives the Mela fee back, in proportion to the refund."
            isSelected={includeFees}
            label="Refund the booking fee"
            onChange={setIncludeFees}
          />
          <SwitchRow
            description="Refunded tickets stop working either way. This puts their places on sale again."
            isSelected={returnToSale}
            label="Sell these places again"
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
        <Label>Reason</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {REFUND_REASONS.map((id) => (
              <ListBox.Item key={id} id={id} textValue={REFUND_REASON_LABELS[id]}>
                {REFUND_REASON_LABELS[id]}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <dl className="flex justify-between gap-4 border-t border-separator pt-4 text-sm font-semibold">
        <dt>Buyer gets back</dt>
        <dd className="tabular-nums">{amount ?? '—'}</dd>
      </dl>
      {shownProblem && <Problem message={shownProblem} />}
      {problem && <Problem message={problem} />}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onPress={onBack}>
          Back
        </Button>
        <Button
          isDisabled={!shownQuote || shownQuote.amount.amountMinor === 0}
          variant="danger"
          onPress={() => {
            setIsConfirming(true);
          }}
        >
          {amount ? `Refund ${amount}` : 'Refund'}
        </Button>
      </div>

      {isConfirming && (
        <AlertDialogBackdrop
          isOpen
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setIsConfirming(false);
            }
          }}
        >
          <AlertDialogContainer>
            <AlertDialogDialog aria-label="Confirm refund">
              <AlertDialogHeader>
                <AlertDialogIcon status="danger" />
                <AlertDialogHeading>
                  Refund {amount} to {order.buyerName}?
                </AlertDialogHeading>
              </AlertDialogHeader>
              <AlertDialogBody>
                <Paragraph size="sm">
                  The money leaves your Stripe balance, and this can’t be undone. They’ll get an
                  email to say so.
                </Paragraph>
              </AlertDialogBody>
              <AlertDialogFooter>
                <Button
                  variant="tertiary"
                  onPress={() => {
                    setIsConfirming(false);
                  }}
                >
                  Keep it
                </Button>
                <Button isPending={isBusy} variant="danger" onPress={() => void refund()}>
                  Refund {amount}
                </Button>
              </AlertDialogFooter>
            </AlertDialogDialog>
          </AlertDialogContainer>
        </AlertDialogBackdrop>
      )}
    </div>
  );
}
