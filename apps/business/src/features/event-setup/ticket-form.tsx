import {
  TICKET_ITEM_TYPES,
  TICKET_KINDS,
  TICKET_VISIBILITIES,
  type CategoryView,
  type CurrencyCode,
  type OptionGroupView,
  type PoolView,
  type TicketTypeView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Section } from '@mela/native/ui/section';
import { Segment } from '@mela/native/ui/segment';
import { Button, Description, Label, Switch } from 'heroui-native';
import { useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChoicesField } from '../../shared/choices-field';
import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';
import { SelectField } from '../../shared/select-field';
import { ZonedWhenField } from '../../shared/zoned-when-field';

import { LimitsPart } from './ticket-limits';
import {
  checkTicket,
  newTicketValues,
  NO_RELEASE,
  ticketValuesOf,
  type TicketInput,
  type TicketValues,
} from './ticket-values';

export type TicketFormProps = {
  /** The ticket to change, or undefined for a new one in `categoryId`. */
  ticket: TicketTypeView | undefined;
  categoryId: string;
  currency: CurrencyCode;
  /** The event's zone, which sales times are chosen in. */
  timeZone: string;
  categories: readonly CategoryView[];
  /** Every ticket on the event, for a release and an add-on's tickets. */
  tickets: readonly TicketTypeView[];
  pools: readonly PoolView[];
  optionGroups: readonly OptionGroupView[];
  /** Null once saved. */
  onSave: (input: TicketInput) => Promise<string | null>;
};

type PartProps = { control: Control<TicketValues> };

type WhatPartProps = PartProps & Pick<TicketFormProps, 'categories'> & { isNew: boolean };

/** What it is: its type, name, category and a line about it. */
function WhatPart({ control, categories, isNew }: WhatPartProps) {
  const t = useTranslations('ticketDrawer');
  const types = useTranslations('ticketLabels.itemType');
  const words = useTranslations('eventSetup');
  const itemType = useController({ control, name: 'itemType' });
  const category = useController({ control, name: 'categoryId' });

  return (
    <View className="gap-5">
      <SelectField
        description={t('typeHint')}
        label={t('type')}
        onChange={itemType.field.onChange}
        options={TICKET_ITEM_TYPES.map((value) => ({ value, label: types(value) }))}
        value={itemType.field.value}
      />
      {/* A new ticket starts at its name; one being changed opens to be read, keyboard away. */}
      <FormField
        autoFocus={isNew}
        control={control}
        kind="itemName"
        label={t('name')}
        name="name"
      />
      {categories.length > 1 && (
        <SelectField
          label={words('categoriesTitle')}
          onChange={category.field.onChange}
          options={categories.map(({ id, name }) => ({ value: id, label: name }))}
          value={category.field.value}
        />
      )}
      <FormField control={control} kind="note" label={t('description')} name="description" />
    </View>
  );
}

/** How buyers pay: paid, free or a donation, and the price or the least a donation can be. */
function PricePart({ control, currency }: PartProps & { currency: CurrencyCode }) {
  const t = useTranslations('ticketDrawer.price');
  const kinds = useTranslations('ticketLabels.kind');
  const kind = useController({ control, name: 'kind' });
  const symbol = currencySymbol(currency);

  return (
    <Section title={t('section')}>
      <View className="gap-5">
        <Segment
          label={t('howBuyersPay')}
          onChange={kind.field.onChange}
          options={TICKET_KINDS.map((value) => ({ value, label: kinds(value) }))}
          value={kind.field.value}
        />
        {kind.field.value !== 'FREE' && (
          <FormField
            control={control}
            kind="amount"
            label={
              kind.field.value === 'DONATION' ? t('minimum', { symbol }) : t('price', { symbol })
            }
            name="price"
            prefix={symbol}
          />
        )}
      </View>
    </Section>
  );
}

/** How many: its own number, and the shared pools it also counts towards. */
function QuantityPart({ control, pools }: PartProps & { pools: readonly PoolView[] }) {
  const t = useTranslations('ticketDrawer.price');

  return (
    <Section title={t('available')}>
      <View className="gap-5">
        <FormField
          control={control}
          description={t('quantityHint')}
          kind="count"
          label={t('quantity')}
          name="quantity"
        />
        {pools.length > 0 && (
          <ChoicesField
            control={control}
            description={t('poolsHint')}
            label={t('pools')}
            name="poolIds"
            options={pools.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
      </View>
    </Section>
  );
}

type WhenPartProps = PartProps & { timeZone: string; others: readonly TicketTypeView[] };

/** When it's on sale and who sees it: its sales window, a release, its visibility. */
function WhenPart({ control, timeZone, others }: WhenPartProps) {
  const t = useTranslations('ticketDrawer.rules');
  const empty = useTranslations('eventSetup.whenEmpty');
  const visibilities = useTranslations('ticketLabels.visibility');
  const starts = useController({ control, name: 'salesStartsAt' });
  const ends = useController({ control, name: 'salesEndsAt' });
  const release = useController({ control, name: 'releaseAfterId' });
  const visibility = useController({ control, name: 'visibility' });

  return (
    <Section title={t('onSale')}>
      <View className="gap-5">
        <ZonedWhenField
          canClear
          placeholder={empty('salesStart')}
          label={t('salesStart')}
          onChange={starts.field.onChange}
          timeZone={timeZone}
          value={starts.field.value}
        />
        <ZonedWhenField
          canClear
          placeholder={empty('salesEnd')}
          error={ends.fieldState.error?.message}
          label={t('salesEnd')}
          onChange={ends.field.onChange}
          timeZone={timeZone}
          value={ends.field.value}
        />
        <SelectField
          description={t('releaseHint')}
          label={t('releaseAfter')}
          onChange={release.field.onChange}
          options={[
            { value: NO_RELEASE, label: t('noRelease') },
            ...others.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          value={release.field.value}
        />
        <SelectField
          label={t('visibility')}
          onChange={visibility.field.onChange}
          options={TICKET_VISIBILITIES.map((value) => ({ value, label: visibilities(value) }))}
          value={visibility.field.value}
        />
      </View>
    </Section>
  );
}

type SoldPartProps = PartProps & {
  entries: readonly TicketTypeView[];
  optionGroups: readonly OptionGroupView[];
};

/** How it's sold: only with another ticket (an add-on) and with which; what buyers are asked. */
function SoldPart({ control, entries, optionGroups }: SoldPartProps) {
  const t = useTranslations('ticketDrawer.rules');
  const mode = useController({ control, name: 'saleMode' });
  const isAddOn = mode.field.value === 'ADD_ON';

  return (
    <Section title={t('howSold')}>
      <View className="gap-5">
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-1">
            <Label>{t('addOn')}</Label>
            <Description>{t('addOnHint')}</Description>
          </View>
          <Switch
            accessibilityLabel={t('addOn')}
            isSelected={isAddOn}
            onSelectedChange={(on) => {
              mode.field.onChange(on ? 'ADD_ON' : 'STANDALONE');
            }}
          />
        </View>
        {isAddOn && entries.length > 0 && (
          <ChoicesField
            control={control}
            description={t('offeredHint')}
            label={t('offeredWith')}
            name="parentIds"
            options={entries.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
        {isAddOn && (
          <FormField
            control={control}
            description={t('limitHint')}
            kind="count"
            label={t('limitPerTicket')}
            name="maxPerParent"
          />
        )}
        {optionGroups.length > 0 ? (
          <ChoicesField
            control={control}
            label={t('asked')}
            name="optionGroupIds"
            options={optionGroups.map(({ id, name }) => ({ value: id, label: name }))}
          />
        ) : (
          // The web links the Options page; in a sheet, its name says where to go.
          <Text className="text-sm text-muted">
            {t.rich('noOptions', { link: (chunks) => chunks })}
          </Text>
        )}
      </View>
    </Section>
  );
}

/**
 * A ticket (decision 1023), the web's ticket drawer on a phone, in short sections: what it is, its
 * price, how many, when it's on sale and who sees it, how it's sold and what buyers are asked, and
 * order limits and entry times. The API's own rules check it, each refusal said on its field.
 */
export function TicketForm(props: TicketFormProps) {
  const t = useTranslations('ticketDrawer');
  const { ticket } = props;
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError } = useForm<TicketValues>({
    defaultValues: ticket ? ticketValuesOf(ticket) : newTicketValues(props.categoryId),
  });
  useDiscardGuard(formState);
  const others = props.tickets.filter(({ id }) => id !== ticket?.id);
  const submit = handleSubmit(async (values) => {
    setProblem(null);

    const check = checkTicket(values, { currency: props.currency, ticket });

    if (!check.ok) {
      for (const { field, message } of check.problems) {
        setError(field, { message });
      }

      return;
    }

    setProblem(await props.onSave(check.input));
  });

  return (
    <View className="gap-6">
      {problem !== null && <Notice status="danger" title={problem} />}
      <WhatPart categories={props.categories} control={control} isNew={ticket === undefined} />
      <PricePart control={control} currency={props.currency} />
      <QuantityPart control={control} pools={props.pools} />
      <WhenPart control={control} others={others} timeZone={props.timeZone} />
      <SoldPart
        control={control}
        entries={others.filter(({ saleMode }) => saleMode === 'STANDALONE')}
        optionGroups={props.optionGroups}
      />
      <LimitsPart control={control} timeZone={props.timeZone} />
      <Button
        isDisabled={formState.isSubmitting || (ticket !== undefined && !formState.isDirty)}
        onPress={() => {
          void submit();
        }}
      >
        {ticket ? t('saveChanges') : t('addTicket')}
      </Button>
    </View>
  );
}
