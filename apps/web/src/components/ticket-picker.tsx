'use client';

import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  Button,
  Checkbox,
  Label,
  ListBox,
  Select,
  Spinner,
} from '@heroui/react';
import { checkoutsControllerCreate } from '@ticketpulse/api-client';
import type { PublicTicket } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import { EventTicketList, type EventPageSection } from '@ticketpulse/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { browserApi, problemMessage, saveCheckoutToken } from '../lib/browser-api';

const UNREACHABLE = "We couldn't reach the server. Nothing has been reserved.";

type Option = PublicTicket['options'][number];
/** Ticket id, then option id, then the chosen ids. */
type Choices = Record<string, Record<string, string[]>>;

function choiceLabel({ name, priceChange, isAvailable }: Option['choices'][number]): string {
  const price = priceChange.amountMinor > 0 ? ` (+${formatMoney(priceChange)})` : '';

  return `${name}${price}${isAvailable ? '' : ' (sold out)'}`;
}

function OptionField({
  ticketName,
  option,
  chosen,
  onChange,
}: {
  ticketName: string;
  option: Option;
  chosen: string[];
  onChange: (ids: string[]) => void;
}) {
  const label = `${option.name}${option.isRequired ? '' : ' (optional)'}`;

  if (option.isMultiple) {
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{label}</legend>
        {option.choices.map((choice) => (
          <Checkbox
            key={choice.id}
            isDisabled={!choice.isAvailable}
            isSelected={chosen.includes(choice.id)}
            onChange={(isSelected) => {
              onChange(
                isSelected ? [...chosen, choice.id] : chosen.filter((id) => id !== choice.id),
              );
            }}
          >
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>{choiceLabel(choice)}</Label>
            </Checkbox.Content>
          </Checkbox>
        ))}
      </fieldset>
    );
  }

  return (
    <Select
      fullWidth
      aria-label={`${option.name} for ${ticketName}`}
      disabledKeys={option.choices.filter((choice) => !choice.isAvailable).map(({ id }) => id)}
      value={chosen[0] ?? null}
      variant="secondary"
      onChange={(value) => {
        onChange(value === null ? [] : [String(value)]);
      }}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {option.choices.map((choice) => (
            <ListBox.Item key={choice.id} id={choice.id} textValue={choiceLabel(choice)}>
              {choiceLabel(choice)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/** Prices stay the API's. This only says what the buyer wants, and the hold decides the truth. */
export function TicketPicker({
  eventSlug,
  sections,
  tickets,
}: {
  eventSlug: string;
  sections: EventPageSection[];
  tickets: PublicTicket[];
}) {
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [choices, setChoices] = useState<Choices>({});
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const clientKey = useRef<string | null>(null);
  const onSale = new Map(
    tickets.filter(({ state }) => state === 'ON_SALE').map((ticket) => [ticket.id, ticket]),
  );
  const selected = [...onSale.values()].filter(({ id }) => (quantities[id] ?? 0) > 0);
  const total = selected.reduce((count, { id }) => count + (quantities[id] ?? 0), 0);

  function change(ticket: PublicTicket, direction: 1 | -1) {
    const current = quantities[ticket.id] ?? 0;
    const next =
      direction === 1
        ? Math.max(current + 1, ticket.minPerOrder)
        : current <= ticket.minPerOrder
          ? 0
          : current - 1;

    clientKey.current = null;
    setQuantities({ ...quantities, [ticket.id]: Math.min(next, ticket.maxPerOrder) });
  }

  async function checkout() {
    const missing = selected.flatMap((ticket) =>
      ticket.options
        .filter((option) => option.isRequired && !choices[ticket.id]?.[option.id]?.length)
        .map((option) => `Choose ${option.name} for ${ticket.name}.`),
    );

    if (missing[0]) {
      setError(missing[0]);
      return;
    }

    clientKey.current ??= crypto.randomUUID();
    setError(null);
    setIsSending(true);

    try {
      const { data, error: problem } = await checkoutsControllerCreate({
        client: browserApi,
        body: {
          eventSlug,
          clientKey: clientKey.current,
          lines: selected.map(({ id }) => ({
            ticketTypeId: id,
            quantity: quantities[id] ?? 0,
            choiceIds: Object.values(choices[id] ?? {}).flat(),
          })),
        },
      });

      if (data) {
        saveCheckoutToken(data.id, data.token);
        router.push(`/e/${eventSlug}/checkout/${data.id}` as Route);
        return;
      }

      setError(problemMessage(problem, UNREACHABLE));
      clientKey.current = null;
    } catch {
      setError(UNREACHABLE);
    }

    setIsSending(false);
  }

  const withControls = sections.map((section) => ({
    ...section,
    tickets: section.tickets.map((row) => {
      const ticket = onSale.get(row.id);

      if (!ticket) {
        return row;
      }

      const count = quantities[ticket.id] ?? 0;

      return {
        ...row,
        quantity: (
          <div className="flex items-center gap-2">
            <Button
              isIconOnly
              aria-label={`One fewer ${ticket.name}`}
              isDisabled={count === 0}
              size="sm"
              variant="secondary"
              onPress={() => {
                change(ticket, -1);
              }}
            >
              −
            </Button>
            <span aria-label={`${ticket.name} quantity`} className="w-5 text-center tabular-nums">
              {count}
            </span>
            <Button
              isIconOnly
              aria-label={`One more ${ticket.name}`}
              isDisabled={count >= ticket.maxPerOrder}
              size="sm"
              variant="secondary"
              onPress={() => {
                change(ticket, 1);
              }}
            >
              +
            </Button>
          </div>
        ),
        options: count > 0 && ticket.options.length > 0 && (
          <div className="flex flex-col gap-3">
            {ticket.options.map((option) => (
              <OptionField
                key={option.id}
                chosen={choices[ticket.id]?.[option.id] ?? []}
                option={option}
                ticketName={ticket.name}
                onChange={(ids) => {
                  setChoices({
                    ...choices,
                    [ticket.id]: { ...choices[ticket.id], [option.id]: ids },
                  });
                }}
              />
            ))}
          </div>
        ),
      };
    }),
  }));

  return (
    <div className="flex flex-col gap-4">
      <EventTicketList sections={withControls} />
      {error && (
        <AlertRoot status="danger">
          <AlertIndicator />
          <AlertContent>
            <AlertDescription>{error}</AlertDescription>
          </AlertContent>
        </AlertRoot>
      )}
      {onSale.size > 0 && (
        <Button
          fullWidth
          isDisabled={total === 0}
          isPending={isSending}
          onPress={() => void checkout()}
        >
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {total === 0
                ? 'Choose your tickets'
                : `Continue with ${String(total)} ${total === 1 ? 'ticket' : 'tickets'}`}
            </>
          )}
        </Button>
      )}
    </div>
  );
}
