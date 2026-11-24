'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import {
  Button,
  FieldError,
  Form,
  Label,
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
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useResolver } from '../../lib/browser/use-resolver';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';
import { FormSection } from '../../shared/forms/form-section';
import { FormSwitch } from '../../shared/forms/form-switch';
import { useUnsavedGuard } from '../../shared/forms/use-unsaved-guard';

import { OptionChoices } from './option-choices';
import {
  FORM_ID,
  optionFormSchema,
  toFormValues,
  toInput,
  type OptionFormValues,
} from './option-group-form';
import { radioOptions } from './radio-options';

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
  const t = useTranslations('options.drawer');
  const errors = useTranslations('options.errors');
  const labels = useTranslations('ticketLabels');
  const sayFailure = useStaleProblem(t('conflict'));
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(
    () => zodResolver(optionFormSchema(currency, errors)),
    [currency, errors],
  );
  const { control, handleSubmit, formState } = useForm<OptionFormValues>({
    resolver: useResolver(resolver),
    defaultValues: toFormValues(group, preset),
    mode: 'onTouched',
  });
  const guard = useUnsavedGuard(formState.isDirty, onClose);
  const type = useWatch({ control, name: 'type' });
  const scope = useWatch({ control, name: 'scope' });
  const choiceError =
    formState.errors.choices?.message ?? formState.errors.choices?.root?.message ?? null;
  const hasFieldError = formState.isSubmitted && Object.keys(formState.errors).length > 0;
  const footerError = choiceError ?? (hasFieldError ? t('checkFields') : formError);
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
      toast.success(group ? t('saved') : t('added'));
      onClose();
      router.refresh();
    } else if (result.code === 'POOL_CAPACITY_TOO_LOW') {
      setFormError(t('stockInUse'));
    } else {
      setFormError(sayFailure(result));
    }
  }

  const title = group ? t('editTitle') : t('addTitle');

  return (
    <>
      <SheetPanel label={title} shouldClose={guard.shouldClose} width="md" onClose={onClose}>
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
            <FormSection title={t('asking')}>
              <FormTextField
                control={control}
                name="name"
                label={t('name')}
                description={t('nameHint')}
              />
              <FormTextField
                control={control}
                multiline
                name="description"
                label={t('description')}
                isRequired={false}
              />
            </FormSection>

            <FormSection title={t('answered')}>
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <RadioGroup name={field.name} value={field.value} onChange={field.onChange}>
                    <Label>{t('answer')}</Label>
                    {radioOptions(OPTION_GROUP_TYPES, (value) => labels(`optionType.${value}`))}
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
                    <Label>{t('ask')}</Label>
                    {radioOptions(OPTION_GROUP_SCOPES, (value) => labels(`optionScope.${value}`))}
                    <FieldError>{fieldState.error?.message}</FieldError>
                  </RadioGroup>
                )}
              />
              <FormSwitch
                control={control}
                name="isRequired"
                label={t('required')}
                description={t('requiredHint')}
              />
              <FormSwitch
                control={control}
                name="isSensitive"
                label={t('sensitive')}
                description={t('sensitiveHint')}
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
                {group ? t('saveChanges') : t('addOption')}
              </>
            )}
          </Button>
        </SheetFooter>
      </SheetPanel>
      {guard.dialog}
    </>
  );
}
