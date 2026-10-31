'use client';

import { ArrowUp, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  FieldError,
  Form,
  Heading,
  Label,
  Paragraph,
  Radio,
  RadioGroup,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  optionGroupsControllerCreate,
  optionGroupsControllerUpdate,
} from '@ticketpulse/api-client';
import {
  MAX_CHOICES_PER_OPTION_GROUP,
  MAX_POOL_CAPACITY,
  MAX_PRICE_MINOR,
  OPTION_GROUP_SCOPES,
  OPTION_GROUP_TYPES,
  optionGroupInputSchema,
  type OptionGroupInput,
  type OptionGroupPreset,
  type OptionGroupView,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import { formatAmount, money, parseAmount } from '@ticketpulse/pricing';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser-api';
import { OPTION_SCOPE_LABELS, OPTION_TYPE_LABELS } from '../../lib/ticket-labels';
import { FormError } from '../form-error';
import { FormSwitch } from '../form-switch';
import { FormTextField } from '../form-text-field';
import { SideDrawer } from '../side-drawer';

const CURRENCY = 'GBP';
const FORM_ID = 'option-form';
const UNREACHABLE = "We couldn't reach the server. Your changes haven't been saved.";
const CONFLICT = 'Someone else changed this option. Close this and open it again.';
const CHECK_FIELDS = 'Check the fields marked in red.';
const STOCK_IN_USE =
  "Stock can't go below what's already sold or held, and a choice in use can't be removed.";

const display = (amountMinor: number) => formatMoney(money(amountMinor, CURRENCY));

/** `choiceId`, because a field array uses `id` for its own row key. */
const choiceFormSchema = z.object({
  choiceId: z.uuid().nullable(),
  name: z.string(),
  price: z.string(),
  capacity: z.string(),
});

const baseFormSchema = z.object({
  name: z.string(),
  description: z.string(),
  type: z.enum(OPTION_GROUP_TYPES),
  scope: z.enum(OPTION_GROUP_SCOPES),
  isRequired: z.boolean(),
  isSensitive: z.boolean(),
  choices: z.array(choiceFormSchema),
});

type OptionFormValues = z.infer<typeof baseFormSchema>;

/** Text questions have no choices, and an order has nothing for a price or stock to attach to. */
function toInput(values: OptionFormValues): OptionGroupInput {
  const { name, description, type, scope, isRequired, isSensitive } = values;
  const isPerItem = scope === 'PER_ITEM';

  return {
    name,
    description,
    type,
    scope,
    isRequired,
    isSensitive,
    choices:
      type === 'TEXT'
        ? []
        : values.choices.map(({ choiceId, name: choiceName, price, capacity }) => ({
            id: choiceId,
            name: choiceName,
            priceChangeMinor: isPerItem && price.trim() ? (parseAmount(price) ?? 0) : 0,
            currency: CURRENCY,
            capacity: isPerItem && capacity.trim() ? Number(capacity) : null,
          })),
  };
}

const FORM_FIELDS: Record<string, string> = { priceChangeMinor: 'price' };

/** The typed fields are checked here, and every other rule comes from the API's own schema. */
const optionFormSchema = baseFormSchema.superRefine((values, context) => {
  let isReadable = true;
  const problem = (path: (string | number)[], message: string) => {
    context.addIssue({ code: 'custom', path, message });
  };

  if (values.type !== 'TEXT' && values.scope === 'PER_ITEM') {
    for (const [index, { price, capacity }] of values.choices.entries()) {
      const amount = price.trim() ? parseAmount(price) : 0;

      if (amount === null) {
        problem(['choices', index, 'price'], 'Enter an amount, like 2.50');
        isReadable = false;
      } else if (amount > MAX_PRICE_MINOR) {
        problem(['choices', index, 'price'], `Use ${display(MAX_PRICE_MINOR)} or less`);
        isReadable = false;
      }

      if (capacity.trim() && !/^\d+$/.test(capacity.trim())) {
        problem(['choices', index, 'capacity'], 'Enter a whole number');
        isReadable = false;
      } else if (Number(capacity) > MAX_POOL_CAPACITY) {
        problem(
          ['choices', index, 'capacity'],
          `Use ${MAX_POOL_CAPACITY.toLocaleString('en-GB')} or fewer`,
        );
        isReadable = false;
      }
    }
  }

  if (!isReadable) {
    return;
  }

  for (const { path, message } of optionGroupInputSchema.safeParse(toInput(values)).error?.issues ??
    []) {
    problem(
      path.map((part) => FORM_FIELDS[String(part)] ?? (part as string | number)),
      message,
    );
  }
});

function toFormValues(group?: OptionGroupView, preset?: OptionGroupPreset): OptionFormValues {
  if (group) {
    const { name, description, type, scope, isRequired, isSensitive, choices } = group;

    return {
      name,
      description,
      type,
      scope,
      isRequired,
      isSensitive,
      choices: choices.map(({ id, name: choiceName, priceChange, stock }) => ({
        choiceId: id,
        name: choiceName,
        price: priceChange.amountMinor === 0 ? '' : formatAmount(priceChange.amountMinor),
        capacity: stock ? String(stock.capacity) : '',
      })),
    };
  }

  return {
    name: preset?.name ?? '',
    description: preset?.description ?? '',
    type: preset?.type ?? 'SINGLE_CHOICE',
    scope: preset?.scope ?? 'PER_ITEM',
    isRequired: preset?.isRequired ?? false,
    isSensitive: preset?.isSensitive ?? false,
    choices: (preset?.choices ?? ['']).map((name) => ({
      choiceId: null,
      name,
      price: '',
      capacity: '',
    })),
  };
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <Heading level={3} className="text-sm font-semibold">
        {title}
      </Heading>
      {children}
    </section>
  );
}

export function OptionGroupDrawer({
  organizationId,
  eventId,
  group,
  preset,
  onClose,
}: {
  organizationId: string;
  eventId: string;
  group?: OptionGroupView;
  preset?: OptionGroupPreset;
  onClose: () => void;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<OptionFormValues>({
    resolver: zodResolver(optionFormSchema),
    defaultValues: toFormValues(group, preset),
    mode: 'onTouched',
  });
  const { fields, append, remove, move } = useFieldArray({ control, name: 'choices' });
  const type = useWatch({ control, name: 'type' });
  const scope = useWatch({ control, name: 'scope' });
  const choiceError =
    formState.errors.choices?.message ?? formState.errors.choices?.root?.message ?? null;
  const hasFieldError = formState.isSubmitted && Object.keys(formState.errors).length > 0;
  const footerError = choiceError ?? (hasFieldError ? CHECK_FIELDS : formError);
  const taken = new Map(
    group?.choices.map(({ id, stock }) => [id, (stock?.sold ?? 0) + (stock?.held ?? 0)]),
  );

  async function save(values: OptionFormValues) {
    setFormError(null);

    const body = toInput(values);
    const path = { orgId: organizationId, eventId };

    try {
      const { data, error, response } = group
        ? await optionGroupsControllerUpdate({
            client: browserApi,
            path: { ...path, groupId: group.id },
            headers: { 'If-Match': String(group.version) },
            body,
          })
        : await optionGroupsControllerCreate({ client: browserApi, path, body });

      if ((error as { code?: string } | undefined)?.code === 'POOL_CAPACITY_TOO_LOW') {
        setFormError(STOCK_IN_USE);
        return;
      }

      if (response?.status === 409) {
        setFormError(CONFLICT);
        return;
      }

      if (!data) {
        setFormError((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
        return;
      }

      toast.success(group ? 'Option saved' : 'Option added');
      onClose();
      router.refresh();
    } catch {
      setFormError(UNREACHABLE);
    }
  }

  const title = group ? 'Edit option' : 'Add option';

  return (
    <SideDrawer label={title} width="md" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>{title}</DrawerHeading>
      </DrawerHeader>
      <DrawerBody>
        <Form
          className="flex flex-col gap-8 p-1"
          id={FORM_ID}
          validationBehavior="aria"
          onSubmit={(submitEvent) => {
            void handleSubmit(save)(submitEvent);
          }}
        >
          <FormSection title="What you're asking">
            <FormTextField
              control={control}
              name="name"
              label="Name"
              variant="secondary"
              description="Buyers see this as the question, like T-shirt size."
            />
            <FormTextField
              control={control}
              multiline
              name="description"
              label="Description"
              variant="secondary"
              isRequired={false}
            />
          </FormSection>

          <FormSection title="How it's answered">
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <RadioGroup
                  name={field.name}
                  variant="secondary"
                  value={field.value}
                  onChange={field.onChange}
                >
                  <Label>Answer</Label>
                  {OPTION_GROUP_TYPES.map((value) => (
                    <Radio key={value} value={value}>
                      <Radio.Content>
                        <Radio.Control>
                          <Radio.Indicator />
                        </Radio.Control>
                        {OPTION_TYPE_LABELS[value]}
                      </Radio.Content>
                    </Radio>
                  ))}
                </RadioGroup>
              )}
            />
            <Controller
              control={control}
              name="scope"
              render={({ field, fieldState }) => (
                <RadioGroup
                  isInvalid={fieldState.invalid}
                  name={field.name}
                  validationBehavior="aria"
                  variant="secondary"
                  value={field.value}
                  onChange={field.onChange}
                >
                  <Label>Ask</Label>
                  {OPTION_GROUP_SCOPES.map((value) => (
                    <Radio key={value} value={value}>
                      <Radio.Content>
                        <Radio.Control>
                          <Radio.Indicator />
                        </Radio.Control>
                        {OPTION_SCOPE_LABELS[value]}
                      </Radio.Content>
                    </Radio>
                  ))}
                  <FieldError>{fieldState.error?.message}</FieldError>
                </RadioGroup>
              )}
            />
            <FormSwitch
              control={control}
              name="isRequired"
              label="Required"
              description="Buyers can't finish without answering."
            />
            <FormSwitch
              control={control}
              name="isSensitive"
              label="Answers may be health data"
              description="Choose this for access or dietary needs. UK law protects these answers more strictly, so only ask what you need to run the event."
            />
          </FormSection>

          {type !== 'TEXT' && (
            <FormSection title="Choices">
              {scope === 'PER_ITEM' && (
                <Paragraph size="sm" className="text-muted">
                  Extra cost is added to the ticket price, and fees are worked out on the total.
                  Stock is shared by every ticket that offers the choice.
                </Paragraph>
              )}
              {fields.map((field, index) => {
                const inUse = field.choiceId ? (taken.get(field.choiceId) ?? 0) : 0;

                return (
                  <div
                    key={field.id}
                    aria-label={`Choice ${String(index + 1)}`}
                    className="flex flex-col gap-3 rounded-2xl border border-separator p-3"
                    role="group"
                  >
                    <div className="flex items-start gap-1">
                      <div className="min-w-0 flex-1">
                        <FormTextField
                          control={control}
                          name={`choices.${index}.name`}
                          label="Choice"
                          variant="secondary"
                        />
                      </div>
                      <Button
                        isIconOnly
                        aria-label={`Move choice ${String(index + 1)} up`}
                        className="mt-6"
                        isDisabled={index === 0}
                        size="sm"
                        variant="ghost"
                        onPress={() => {
                          move(index, index - 1);
                        }}
                      >
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button
                        isIconOnly
                        aria-label={`Remove choice ${String(index + 1)}`}
                        className="mt-6"
                        size="sm"
                        variant="ghost"
                        onPress={() => {
                          remove(index);
                        }}
                      >
                        <TrashBin aria-hidden />
                      </Button>
                    </div>
                    {scope === 'PER_ITEM' && (
                      <div className="grid grid-cols-2 gap-3">
                        <FormTextField
                          control={control}
                          name={`choices.${index}.price`}
                          label="Extra cost (£)"
                          variant="secondary"
                          isRequired={false}
                        />
                        <FormTextField
                          control={control}
                          name={`choices.${index}.capacity`}
                          label="Stock"
                          variant="secondary"
                          isRequired={false}
                          description={
                            inUse > 0 ? `${String(inUse)} sold or held` : 'Blank means no limit'
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              <Button
                className="self-start"
                isDisabled={fields.length >= MAX_CHOICES_PER_OPTION_GROUP}
                size="sm"
                variant="secondary"
                onPress={() => {
                  append({ choiceId: null, name: '', price: '', capacity: '' });
                }}
              >
                Add choice
              </Button>
            </FormSection>
          )}
        </Form>
      </DrawerBody>
      <DrawerFooter className="flex-col items-stretch">
        {/* Beside the button, because a long list can scroll the top of the form out of view. */}
        {footerError && (
          <div role="alert">
            <FormError message={footerError} />
          </div>
        )}
        <Button fullWidth form={FORM_ID} type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {group ? 'Save changes' : 'Add option'}
            </>
          )}
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
