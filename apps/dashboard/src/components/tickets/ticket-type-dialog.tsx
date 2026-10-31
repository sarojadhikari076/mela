'use client';

import {
  Button,
  Checkbox,
  CheckboxGroup,
  Description,
  FieldError,
  Form,
  Label,
  Paragraph,
  Radio,
  RadioGroup,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ticketTypesControllerCreate, ticketTypesControllerUpdate } from '@ticketpulse/api-client';
import {
  MAX_PRICE_MINOR,
  MIN_PAID_PRICE_MINOR,
  TICKET_KINDS,
  type EventView,
  type PoolView,
  type TicketKind,
  type TicketTypeInput,
  type TicketTypeView,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import {
  formatAmount,
  money,
  parseAmount,
  quoteTicket,
  STANDARD_FEE_SCHEDULE,
} from '@ticketpulse/pricing';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser-api';
import { TICKET_KIND_LABELS } from '../../lib/ticket-labels';
import { FormError } from '../form-error';
import { FormTextField } from '../form-text-field';
import { FormDialog } from './form-dialog';

const CURRENCY = 'GBP';
const UNREACHABLE = "We couldn't reach the server. Your changes haven't been saved.";
const CONFLICT = 'Someone else changed this ticket. Close this and open it again.';

const display = (amountMinor: number) => formatMoney(money(amountMinor, CURRENCY));

const ticketFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name'),
    description: z.string().trim(),
    kind: z.enum(TICKET_KINDS),
    price: z.string(),
    poolIds: z.array(z.string()).min(1, 'Choose at least one capacity pool'),
  })
  .superRefine(({ kind, price }, context) => {
    if (kind === 'FREE') {
      return;
    }

    const amount = parseAmount(price);
    const problem =
      amount === null
        ? 'Enter an amount, like 12.50'
        : amount > MAX_PRICE_MINOR
          ? `Use ${display(MAX_PRICE_MINOR)} or less`
          : kind === 'PAID' && amount < MIN_PAID_PRICE_MINOR
            ? `Charge at least ${display(MIN_PAID_PRICE_MINOR)}`
            : null;

    if (problem) {
      context.addIssue({ code: 'custom', path: ['price'], message: problem });
    }
  });

type TicketFormValues = z.infer<typeof ticketFormSchema>;

function toInput(values: TicketFormValues): TicketTypeInput {
  return {
    name: values.name,
    description: values.description,
    kind: values.kind,
    priceMinor: values.kind === 'FREE' ? 0 : (parseAmount(values.price) ?? 0),
    currency: CURRENCY,
    poolIds: values.poolIds,
  };
}

/** An estimate as they type. The API works out the figures that are saved. */
function QuotePreview({
  kind,
  price,
  feeMode,
}: {
  kind: TicketKind;
  price: string;
  feeMode: EventView['feeMode'];
}) {
  const amount = kind === 'FREE' ? 0 : parseAmount(price);

  if (amount === null || amount > MAX_PRICE_MINOR) {
    return null;
  }

  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(
    amount,
    feeMode,
    STANDARD_FEE_SCHEDULE,
  );

  return (
    <Paragraph size="sm" className="text-muted">
      {kind === 'DONATION' ? 'At the minimum, buyers pay' : 'Buyers pay'} {display(buyerPaysMinor)}.
      You receive {display(organiserReceivesMinor)}, before Stripe&apos;s processing fee.
    </Paragraph>
  );
}

export function TicketTypeDialog({
  organizationId,
  event,
  pools,
  ticketType,
  onClose,
}: {
  organizationId: string;
  event: EventView;
  pools: PoolView[];
  ticketType?: TicketTypeView;
  onClose: () => void;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues: {
      name: ticketType?.name ?? '',
      description: ticketType?.description ?? '',
      kind: ticketType?.kind ?? 'PAID',
      price: ticketType ? formatAmount(ticketType.price.amountMinor) : '',
      // One pool is the common case, so don't make the organiser tick it.
      poolIds: ticketType?.poolIds ?? (pools.length === 1 ? pools.map(({ id }) => id) : []),
    },
    mode: 'onTouched',
  });
  const kind = useWatch({ control, name: 'kind' });
  const price = useWatch({ control, name: 'price' });

  async function save(values: TicketFormValues) {
    setFormError(null);

    const body = toInput(values);
    const path = { orgId: organizationId, eventId: event.id };

    try {
      const { data, response } = ticketType
        ? await ticketTypesControllerUpdate({
            client: browserApi,
            path: { ...path, ticketTypeId: ticketType.id },
            headers: { 'If-Match': String(ticketType.version) },
            body,
          })
        : await ticketTypesControllerCreate({ client: browserApi, path, body });

      if (response?.status === 409) {
        setFormError(CONFLICT);
        return;
      }

      if (!data) {
        setFormError(UNREACHABLE);
        return;
      }

      toast.success(ticketType ? 'Ticket saved' : 'Ticket added');
      onClose();
      router.refresh();
    } catch {
      setFormError(UNREACHABLE);
    }
  }

  return (
    <FormDialog title={ticketType ? 'Edit ticket' : 'Add ticket'} onClose={onClose}>
      <Form
        className="flex flex-col gap-4 p-1"
        validationBehavior="aria"
        onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
      >
        {formError && <FormError message={formError} />}

        <FormTextField control={control} name="name" label="Name" variant="secondary" />
        <FormTextField
          control={control}
          multiline
          name="description"
          label="Description"
          variant="secondary"
          isRequired={false}
        />

        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <RadioGroup
              name={field.name}
              orientation="horizontal"
              variant="secondary"
              value={field.value}
              onChange={field.onChange}
            >
              <Label>Type</Label>
              {TICKET_KINDS.map((value) => (
                <Radio key={value} value={value}>
                  <Radio.Content>
                    <Radio.Control>
                      <Radio.Indicator />
                    </Radio.Control>
                    {TICKET_KIND_LABELS[value]}
                  </Radio.Content>
                </Radio>
              ))}
            </RadioGroup>
          )}
        />

        {kind !== 'FREE' && (
          <FormTextField
            control={control}
            name="price"
            label={kind === 'DONATION' ? 'Minimum amount (£)' : 'Price (£)'}
            variant="secondary"
          />
        )}
        <QuotePreview kind={kind} price={price} feeMode={event.feeMode} />

        <Controller
          control={control}
          name="poolIds"
          render={({ field, fieldState }) => (
            <CheckboxGroup
              isInvalid={fieldState.invalid}
              name={field.name}
              validationBehavior="aria"
              value={field.value}
              variant="secondary"
              onChange={field.onChange}
            >
              <Label>Capacity pools</Label>
              <Description>Selling one ticket uses one place in each pool.</Description>
              {pools.map(({ id, name }) => (
                <Checkbox key={id} value={id}>
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    {name}
                  </Checkbox.Content>
                </Checkbox>
              ))}
              <FieldError>{fieldState.error?.message}</FieldError>
            </CheckboxGroup>
          )}
        />

        <Button fullWidth type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {ticketType ? 'Save changes' : 'Add ticket'}
            </>
          )}
        </Button>
      </Form>
    </FormDialog>
  );
}
