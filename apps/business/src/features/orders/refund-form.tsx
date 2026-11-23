import {
  createRequestKeys,
  REFUND_KINDS,
  REFUND_REASONS,
  type CreateRefund,
  type OrderDetail,
  type RefundSelection,
} from '@mela/contracts';
import { currencySymbol, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { HeadlineFigure } from '@mela/native/ui/stat';
import { parseAmount } from '@mela/pricing';
import { randomUUID } from 'expo-crypto';
import { Button, Description, InputGroup, Label, Surface, Switch, TextField } from 'heroui-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { Notice } from '../../shared/form-parts';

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

/**
 * What the choices ask for, as the API reads it (`refundKindRules`), or null when they name
 * nothing yet or more money than is left. The server works out every amount but a typed one.
 */
function selectionOf(choices: Choices, order: OrderDetail): RefundSelection | null {
  const { kind, ticketIds, includeFees, returnToSale } = choices;

  if (kind === 'AMOUNT') {
    const amountMinor = parseAmount(choices.amountText);

    return amountMinor !== null && amountMinor > 0 && amountMinor <= order.refundable.amountMinor
      ? { kind, ticketIds: [], items: [], includeFees: false, returnToSale: false, amountMinor }
      : null;
  }

  if (kind === 'FULL') {
    return { kind, ticketIds: [], items: [], includeFees, returnToSale };
  }

  return ticketIds.length > 0
    ? { kind, ticketIds: [...ticketIds], items: [], includeFees, returnToSale }
    : null;
}

/** The tickets a refund can still take back: valid, and not already on their way back. */
const refundableTickets = (order: OrderDetail) =>
  order.tickets.filter(({ status, isRefunding }) => status === 'VALID' && !isRefunding);

type TicketChoiceProps = {
  order: OrderDetail;
  chosen: readonly string[];
  onToggle: (ticketId: string) => void;
};

/**
 * The tickets left to refund, as a list of choices iOS ticks (decision 1015): each a row with a
 * tick at its end once chosen, a tap anywhere on its line to change it.
 */
function TicketChoice({ order, chosen, onToggle }: TicketChoiceProps) {
  return (
    <ListCard look="inset">
      {refundableTickets(order).map((ticket) => {
        const isChosen = chosen.includes(ticket.id);

        return (
          <ListRow
            accessibilityLabel={`${ticket.name}, ${ticket.manualCode}`}
            isSelected={isChosen}
            key={ticket.id}
            onPress={() => {
              onToggle(ticket.id);
            }}
            subtitle={`${ticket.name} · ${ticket.manualCode}`}
            title={ticket.holderName.trim() || ticket.name}
            trailing={
              isChosen ? <Icon name="check" size={17} tone="accent" weight="semibold" /> : undefined
            }
          />
        );
      })}
    </ListCard>
  );
}

type ToggleProps = {
  label: string;
  hint: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
};

/** One on-or-off choice, with what it does under it. */
function Toggle({ label, hint, isOn, onChange }: ToggleProps) {
  return (
    <Surface className="flex-row items-center gap-4">
      <View className="flex-1 gap-1">
        <Label>{label}</Label>
        <Description>{hint}</Description>
      </View>
      <Switch accessibilityLabel={label} isSelected={isOn} onSelectedChange={onChange} />
    </Surface>
  );
}

type FieldsProps = {
  order: OrderDetail;
  choices: Choices;
  onChange: (part: Partial<Choices>) => void;
};

/** What a kind of refund asks: tickets to choose, an amount, or the fee and the places. */
function KindFields({ order, choices, onChange }: FieldsProps) {
  const t = useTranslations('orders.refund');

  if (choices.kind === 'AMOUNT') {
    return (
      <TextField>
        <Label>{t('amount')}</Label>
        {/* The currency in the field before the figure, the keyboard up as it opens (1015). */}
        <InputGroup>
          <InputGroup.Prefix isDecorative>
            <Text className="text-base text-muted">
              {currencySymbol(order.refundable.currency)}
            </Text>
          </InputGroup.Prefix>
          <InputGroup.Input
            accessibilityLabel={t('amount')}
            autoFocus
            keyboardType="decimal-pad"
            onChangeText={(amountText) => {
              onChange({ amountText });
            }}
            placeholder="0"
            value={choices.amountText}
          />
        </InputGroup>
        <Description>{t('amountHint', { most: formatMoney(order.refundable) })}</Description>
      </TextField>
    );
  }

  return (
    <>
      {choices.kind === 'ITEMS' && (
        <TicketChoice
          chosen={choices.ticketIds}
          onToggle={(ticketId) => {
            onChange({
              ticketIds: choices.ticketIds.includes(ticketId)
                ? choices.ticketIds.filter((chosen) => chosen !== ticketId)
                : [...choices.ticketIds, ticketId],
            });
          }}
          order={order}
        />
      )}
      <Toggle
        hint={t('feeHint')}
        isOn={choices.includeFees}
        label={t('fee')}
        onChange={(includeFees) => {
          onChange({ includeFees });
        }}
      />
      <Toggle
        hint={t('sellAgainHint')}
        isOn={choices.returnToSale}
        label={t('sellAgain')}
        onChange={(returnToSale) => {
          onChange({ returnToSale });
        }}
      />
    </>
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
 * choices settle, and the refund is sent once the amount is confirmed. The key follows the choice
 * (decision 1057): the same refund sent again, after a dropped connection, keeps its key and
 * refunds once, and a changed choice gets a new one, so it isn't answered with the first refund.
 */
export function RefundForm({ order, onQuote, onRefund, makeKey = randomUUID }: RefundFormProps) {
  const t = useTranslations('orders.refund');
  const words = useTranslations('orders');
  const [keyFor] = useState(() => createRequestKeys(makeKey));
  const [choices, setChoices] = useState<Choices>({
    kind: 'FULL',
    ticketIds: [],
    includeFees: false,
    returnToSale: false,
    amountText: '',
  });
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
      <Choice
        isLabelShown
        label={t('what')}
        onChange={(kind) => {
          setChoices((now) => ({ ...now, kind }));
        }}
        options={REFUND_KINDS.map((value) => ({ value, label: t(`kind.${value}`) }))}
        value={choices.kind}
      />
      <KindFields
        choices={choices}
        onChange={(part) => {
          setChoices((now) => ({ ...now, ...part }));
        }}
        order={order}
      />
      {isUsed && (
        <Toggle
          hint={t('usedHint')}
          isOn={overrideScanned}
          label={t('usedToo')}
          onChange={setOverrideScanned}
        />
      )}
      <Choice
        isLabelShown
        label={t('reason')}
        onChange={setReason}
        options={REFUND_REASONS.map((value) => ({
          value,
          label: words(`order.refundReason.${value}`),
        }))}
        value={reason}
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
