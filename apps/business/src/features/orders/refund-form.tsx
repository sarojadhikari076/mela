import {
  createRequestKeys,
  REFUND_KINDS,
  REFUND_REASONS,
  refundSelection,
  type CreateRefund,
  type OrderDetail,
  type RefundSelection,
} from '@mela/contracts';
import { currencySymbol, formatMoney } from '@mela/i18n';
import { Icon } from '@mela/native/ui/icon';
import { Segment } from '@mela/native/ui/segment';
import { HeadlineFigure } from '@mela/native/ui/stat';
import { parseAmount } from '@mela/pricing';
import { randomUUID } from 'expo-crypto';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { Alert, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChoicesField } from '../../shared/choices-field';
import { FormField, FormGroup, Notice, SwitchRow, WideRow } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';

import { useRefundQuote, type AskQuote } from './use-refund-quote';

type Kind = (typeof REFUND_KINDS)[number];
type Reason = (typeof REFUND_REASONS)[number];

export type RefundFormProps = {
  order: OrderDetail;
  onQuote: AskQuote;
  /** Null once it's on its way, else why not. */
  onRefund: (body: CreateRefund) => Promise<string | null>;
  /** Makes this refund's key; a test passes its own. */
  makeKey?: () => string;
};

type Choices = {
  kind: Kind;
  ticketIds: readonly string[];
  includeFees: boolean;
  returnToSale: boolean;
  amountText: string;
};

/** What's typed or ticked as a field of the form, rather than switched: the amount and the tickets. */
type Typed = Pick<Choices, 'amountText'> & { ticketIds: string[] };

/**
 * What the choices ask for, as the API reads it (`refundKindRules`), or null when they name
 * nothing yet or more money than is left. The server works out every amount but a typed one.
 */
/** The shared rule (decision 1063), with the order's own limit: the phone chooses no add-ons yet. */
const selectionOf = (choices: Choices, order: OrderDetail): RefundSelection | null =>
  refundSelection({
    kind: choices.kind,
    amountMinor: parseAmount(choices.amountText),
    ticketIds: choices.ticketIds,
    addOns: {},
    includeFees: choices.includeFees,
    returnToSale: choices.returnToSale,
    refundableMinor: order.refundable.amountMinor,
  });

/** The tickets a refund can still take back: valid, and not already on their way back. */
const refundableTickets = (order: OrderDetail) =>
  order.tickets.filter(({ status, isRefunding }) => status === 'VALID' && !isRefunding);

type FieldsProps = {
  order: OrderDetail;
  kind: Kind;
  control: Control<Typed>;
};

/**
 * What a kind of refund asks (decision 1080): the tickets, as a picker field that says how many
 * are chosen rather than a list of every ticket, or an amount at the end of its row.
 */
function KindFields({ order, kind, control }: FieldsProps) {
  const t = useTranslations('orders.refund');

  if (kind === 'AMOUNT') {
    return (
      <FormGroup footer={t('amountHint', { most: formatMoney(order.refundable) })}>
        {/* The currency in the row before the figure, the keyboard up as it opens (1015). */}
        <FormField
          autoFocus
          control={control}
          kind="amount"
          label={t('amount')}
          name="amountText"
          placeholder="0"
          prefix={currencySymbol(order.refundable.currency)}
        />
      </FormGroup>
    );
  }

  if (kind === 'ITEMS') {
    return (
      <FormGroup>
        <ChoicesField
          control={control}
          label={t('tickets')}
          name="ticketIds"
          noneLabel={t('noTickets')}
          options={refundableTickets(order).map((ticket) => ({
            value: ticket.id,
            label: `${ticket.holderName.trim() || ticket.name} · ${ticket.manualCode}`,
          }))}
        />
      </FormGroup>
    );
  }

  return null;
}

type OptionsProps = {
  kind: Kind;
  switches: Pick<Choices, 'includeFees' | 'returnToSale'>;
  isUsed: boolean;
  overrideScanned: boolean;
  reason: Reason;
  onSwitch: (part: Partial<Pick<Choices, 'includeFees' | 'returnToSale'>>) => void;
  onUsed: (isOn: boolean) => void;
  onReason: (reason: Reason) => void;
};

/**
 * What goes with the refund, as one group of rows rather than a card to each switch (decision
 * 1080): the booking fee and the places for a refund of tickets, a used ticket on purpose, and why,
 * as a menu.
 */
function RefundOptions({
  kind,
  switches,
  isUsed,
  overrideScanned,
  reason,
  onSwitch,
  onUsed,
  onReason,
}: OptionsProps) {
  const t = useTranslations('orders.refund');
  const words = useTranslations('orders');

  return (
    <FormGroup>
      {kind !== 'AMOUNT' && (
        <SwitchRow
          description={t('feeHint')}
          label={t('fee')}
          onChange={(includeFees) => {
            onSwitch({ includeFees });
          }}
          value={switches.includeFees}
        />
      )}
      {kind !== 'AMOUNT' && (
        <SwitchRow
          description={t('sellAgainHint')}
          label={t('sellAgain')}
          onChange={(returnToSale) => {
            onSwitch({ returnToSale });
          }}
          value={switches.returnToSale}
        />
      )}
      {isUsed && (
        <SwitchRow
          description={t('usedHint')}
          label={t('usedToo')}
          onChange={onUsed}
          value={overrideScanned}
        />
      )}
      <SelectField
        label={t('reason')}
        onChange={(chosen) => {
          onReason(chosen as Reason);
        }}
        options={REFUND_REASONS.map((value) => ({
          value,
          label: words(`order.refundReason.${value}`),
        }))}
        value={reason}
      />
    </FormGroup>
  );
}

/** Whether the choices take back a ticket someone was let in on, which stops it working. */
const takesUsed = (order: OrderDetail, choices: Choices) =>
  choices.kind !== 'AMOUNT' &&
  refundableTickets(order).some(
    ({ id, admittedAt }) =>
      admittedAt !== null && (choices.kind === 'FULL' || choices.ticketIds.includes(id)),
  );

/**
 * A refund of an order (doc 07; decisions 552 and 621), as the dashboard's: everything left, chosen
 * tickets, or an amount with every ticket left valid; the booking fee, and the places put back on
 * sale, if wanted; a used ticket only on purpose. The server quotes what the buyer gets back as the
 * choices settle (laid out as groups of rows, decision 1080), and the refund is sent once the amount is confirmed. The key follows the choice
 * (decision 1057): the same refund sent again, after a dropped connection, keeps its key and
 * refunds once, and a changed choice gets a new one, so it isn't answered with the first refund.
 */
export function RefundForm({ order, onQuote, onRefund, makeKey = randomUUID }: RefundFormProps) {
  const t = useTranslations('orders.refund');
  const [keyFor] = useState(() => createRequestKeys(makeKey));
  const [switched, setSwitched] = useState({
    kind: 'FULL' as Kind,
    includeFees: false,
    returnToSale: false,
  });
  // The amount and the chosen tickets are the form's fields (decision 1080).
  const { control } = useForm<Typed>({ defaultValues: { amountText: '', ticketIds: [] } });
  const typed = useWatch({ control });
  const choices: Choices = {
    ...switched,
    amountText: typed.amountText ?? '',
    ticketIds: typed.ticketIds ?? [],
  };
  const [reason, setReason] = useState<Reason>('REQUESTED_BY_CUSTOMER');
  const [overrideScanned, setOverrideScanned] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendProblem, setSendProblem] = useState<string | null>(null);
  const selection = selectionOf(choices, order);
  const { quote, problem } = useRefundQuote(selection, onQuote);
  const isUsed = takesUsed(order, choices);
  const amount = quote && formatMoney(quote.amount);
  const shownProblem = sendProblem ?? problem;

  const confirm = () => {
    if (!selection || !amount) {
      return;
    }

    Alert.alert(t('confirmTitle', { amount, name: order.buyerName }), t('confirmBody'), [
      { text: t('keepIt'), style: 'cancel' },
      {
        text: t('refundAmount', { amount }),
        style: 'destructive',
        onPress: () => {
          setIsSending(true);
          void onRefund({
            ...selection,
            clientKey: keyFor(selection),
            reason,
            overrideScanned,
          }).then((said) => {
            setSendProblem(said);
            setIsSending(false);
          });
        },
      },
    ]);
  };

  return (
    <View className="gap-5">
      <FormGroup title={t('what')}>
        <WideRow>
          <Segment
            label={t('what')}
            onChange={(kind) => {
              setSwitched((now) => ({ ...now, kind }));
            }}
            options={REFUND_KINDS.map((value) => ({ value, label: t(`kind.${value}`) }))}
            value={choices.kind}
          />
        </WideRow>
      </FormGroup>
      <KindFields control={control} kind={choices.kind} order={order} />
      <RefundOptions
        isUsed={isUsed}
        kind={choices.kind}
        onSwitch={(part) => {
          setSwitched((now) => ({ ...now, ...part }));
        }}
        onUsed={setOverrideScanned}
        onReason={setReason}
        overrideScanned={overrideScanned}
        reason={reason}
        switches={choices}
      />
      {shownProblem !== null && <Notice status="danger" title={shownProblem} />}
      <RefundSubmit
        amount={amount}
        hasChoice={selection !== null}
        isDisabled={!amount || isSending || (isUsed && !overrideScanned)}
        onPress={confirm}
      />
    </View>
  );
}

type RefundSubmitProps = {
  /** The server's quote, written as money, once it has answered. */
  amount: string | null;
  /** Whether the choices name anything to refund yet. */
  hasChoice: boolean;
  isDisabled: boolean;
  onPress: () => void;
};

/** What the buyer gets back as the form's figure, and the refund that sends it, saying how much. */
function RefundSubmit({ amount, hasChoice, isDisabled, onPress }: RefundSubmitProps) {
  const t = useTranslations('orders.refund');
  const words = useTranslations('orders');

  return (
    <>
      {amount && (
        <HeadlineFigure
          accessibilityLabel={`${t('buyerGets')}, ${amount}`}
          label={t('buyerGets')}
          value={amount}
        />
      )}
      <Button isDisabled={isDisabled} onPress={onPress} size="lg" variant="danger">
        {amount ? <Icon name="refund" size={18} tone="danger-foreground" /> : null}
        <Button.Label>
          {hasChoice
            ? amount
              ? t('refundAmount', { amount })
              : words('quoting')
            : words('chooseWhat')}
        </Button.Label>
      </Button>
    </>
  );
}
