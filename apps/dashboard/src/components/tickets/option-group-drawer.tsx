'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import {
  Button,
  FieldError,
  Form,
  Label,
  Radio,
  RadioGroup,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  optionGroupsControllerCreate,
  optionGroupsControllerUpdate,
} from '@mela/api-client';
import {
  OPTION_GROUP_SCOPES,
  OPTION_GROUP_TYPES,
  type OptionGroupPreset,
  type OptionGroupView,
  type CurrencyCode,
} from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { OPTION_SCOPE_LABELS, OPTION_TYPE_LABELS } from '../../lib/labels/ticket-labels';
import { FormSection } from '../../shared/forms/form-section';
import { FormSwitch } from '../../shared/forms/form-switch';

import { OptionChoices } from './option-choices';
import {
  CHECK_FIELDS,
  CONFLICT,
  FORM_ID,
  optionFormSchema,
  STOCK_IN_USE,
  toFormValues,
  toInput,
  type OptionFormValues,
} from './option-group-form';

export type OptionGroupDrawerProps = {
  organizationId: string;
  eventId: string;
  /** The event's currency, which every choice's price is in (decision 430). */
  currency: CurrencyCode;
  group?: OptionGroupView;
  preset?: OptionGroupPreset;
  onClose: () => void;
};

export function OptionGroupDrawer({
  organizationId,
  eventId,
  currency,
  group,
  preset,
  onClose,
}: OptionGroupDrawerProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<OptionFormValues>({
    resolver: zodResolver(optionFormSchema(currency)),
    defaultValues: toFormValues(group, preset),
    mode: 'onTouched',
  });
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

    const body = toInput(values, currency);
    const path = { orgId: organizationId, eventId };

    const result = await attempt(() =>
      group
        ? optionGroupsControllerUpdate({
            client: browserApi,
            path: { ...path, groupId: group.id },
            headers: { 'If-Match': String(group.version) },
            body,
          })
        : optionGroupsControllerCreate({ client: browserApi, path, body }),
    );

    if (result.ok) {
      toast.success(group ? 'Option saved' : 'Option added');
      onClose();
      router.refresh();
    } else if (result.code === 'POOL_CAPACITY_TOO_LOW') {
      setFormError(STOCK_IN_USE);
    } else {
      setFormError(result.status === 409 ? CONFLICT : result.message);
    }
  }

  const title = group ? 'Edit option' : 'Add option';

  return (
    <SheetPanel label={title} width="md" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form
          className="flex flex-col gap-8"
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
              description="Buyers see this as the question, like T-shirt size."
            />
            <FormTextField
              control={control}
              multiline
              name="description"
              label="Description"
              isRequired={false}
            />
          </FormSection>

          <FormSection title="How it's answered">
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <RadioGroup name={field.name} value={field.value} onChange={field.onChange}>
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
            <OptionChoices control={control} currency={currency} scope={scope} taken={taken} />
          )}
        </Form>
      </SheetBody>
      <SheetFooter className="flex-col items-stretch">
        {/* Beside the button, because a long list can scroll the top of the form out of view. `Problem` is the alert itself, so it needs no wrapper to announce it. */}
        {footerError && <Problem message={footerError} />}
        <Button fullWidth form={FORM_ID} type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? (
                <Spinner color="current" size="sm" />
              ) : group ? (
                <FloppyDisk aria-hidden />
              ) : (
                <Plus aria-hidden />
              )}
              {group ? 'Save changes' : 'Add option'}
            </>
          )}
        </Button>
      </SheetFooter>
    </SheetPanel>
  );
}
