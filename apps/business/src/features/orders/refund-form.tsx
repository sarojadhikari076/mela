import {
  REFUND_KINDS,
  REFUND_REASONS,
  type CreateRefund,
  type OrderDetail,
  type RefundQuote,
  type RefundSelection,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { parseAmount } from '@mela/pricing';
import { randomUUID } from 'expo-crypto';
import {
  Button,
  Checkbox,
  Description,
  Input,
  Label,
  Surface,
  Switch,
  TextField,
} from 'heroui-native';
import { useEffect, useEffectEvent, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { Notice } from '../../shared/form-parts';

type Kind = (typeof REFUND_KINDS)[number];
type Reason = (typeof REFUND_REASONS)[number];

/** A pause in typing before the server is asked again, as the dashboard waits (decision 552). */
const QUOTE_DELAY_MS = 250;

export type RefundFormProps = {
  order: OrderDetail;
  /** The server's quote for a choice, or why it can't give one, in the account's words. */
  onQuote: (selection: RefundSelection) => Promise<RefundQuote | string>;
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

/** What the server answered, and the choice it answered for. */
type Answer = { asked: string; quote: RefundQuote | null; problem: string | null };

/**
 * The server's quote for the choices as they settle, and why not when it can't give one. An
 * answer for an earlier choice is never shown for this one.
 */
function useQuote(selection: RefundSelection | null, onQuote: RefundFormProps['onQuote']) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const ask = useEffectEvent(onQuote);
  const asked = selection === null ? null : JSON.stringify(selection);

  useEffect(() => {
    if (asked === null) {
      return;
    }

    let isCurrent = true;
    const timer = setTimeout(() => {
      void ask(JSON.parse(asked) as RefundSelection).then((reply) => {
        if (isCurrent) {
          setAnswer(
            typeof reply === 'string'
              ? { asked, quote: null, problem: reply }
              : { asked, quote: reply, problem: null },
          );
        }
      });
    }, QUOTE_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [asked]);

  return answer !== null && answer.asked === asked
    ? { quote: answer.quote, problem: answer.problem }
    : { quote: null, problem: null };
}

type TicketChoiceProps = {
  order: OrderDetail;
  chosen: readonly string[];
  onToggle: (ticketId: string) => void;
};

/** The tickets left to refund, each ticked on or off with a tap anywhere on its line. */
function TicketChoice({ order, chosen, onToggle }: TicketChoiceProps) {
  return (
    <Surface className="gap-1 py-1">
      {refundableTickets(order).map((ticket) => {
        const isChosen = chosen.includes(ticket.id);

        return (
          <Pressable
            accessibilityLabel={`${ticket.name}, ${ticket.manualCode}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isChosen }}
            className="flex-row items-center gap-3 py-3"
            key={ticket.id}
            onPress={() => {
              onToggle(ticket.id);
            }}
          >
            <Checkbox isSelected={isChosen} />
            <View className="flex-1 gap-0.5">
              <Text className="text-base text-foreground">{ticket.holderName}</Text>
              <Text className="text-sm text-muted">{`${ticket.name} · ${ticket.manualCode}`}</Text>
            </View>
          </Pressable>
        );
      })}
    </Surface>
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
        <Input
          accessibilityLabel={t('amount')}
          keyboardType="decimal-pad"
          onChangeText={(amountText) => {
            onChange({ amountText });
          }}
          value={choices.amountText}
        />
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
 * choices settle, and the refund is sent once the amount is confirmed. The key is made once, as the
 * form opens, so a retry after a dropped connection refunds once.
 */
export function RefundForm({ order, onQuote, onRefund, makeKey = randomUUID }: RefundFormProps) {
  const t = useTranslations('orders.refund');
  const words = useTranslations('orders');
  const [key] = useState(makeKey);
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
  const { quote, problem } = useQuote(selection, onQuote);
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
          void onRefund({ ...selection, clientKey: key, reason, overrideScanned }).then((said) => {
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
      {amount && (
        <Text className="text-base text-foreground">{`${t('buyerGets')}: ${amount}`}</Text>
      )}
      <Button
        isDisabled={!amount || isSending || (isUsed && !overrideScanned)}
        onPress={confirm}
        size="lg"
        variant="danger"
      >
        {selection === null
          ? words('chooseWhat')
          : amount
            ? t('refundAmount', { amount })
            : words('quoting')}
      </Button>
    </View>
  );
}
