import { zodResolver } from '@hookform/resolvers/zod';
import {
  ADDRESS_LINE_MAX_LENGTH,
  BUYER_NAME_MAX_LENGTH,
  COUNTRY_CODES,
  phoneSchema,
  POSTCODE_MAX_LENGTH,
  type OrderDetail,
  type TicketAttendee,
  type UpdateOrderBuyer,
} from '@mela/contracts';
import { Icon } from '@mela/native/ui/icon';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, FormGroup, Notice } from '../../shared/form-parts';

type FormWords = ReturnType<typeof useTranslations<'orders.form'>>;

const isEmail = (email: string) => email === '' || z.email().safeParse(email).success;

/** The buyer's details as checkout asks for them (doc 07), in the account's words. */
const buyerSchema = (t: FormWords) =>
  z.object({
    firstName: z.string().trim().min(1, t('firstNameNeeded')).max(BUYER_NAME_MAX_LENGTH),
    lastName: z.string().trim().min(1, t('lastNameNeeded')).max(BUYER_NAME_MAX_LENGTH),
    email: z.string().trim().refine(isEmail, t('badEmail')),
    phone: z
      .string()
      .trim()
      .refine((phone) => phone === '' || phoneSchema.safeParse(phone).success, t('badPhone')),
    addressLine1: z.string().trim().max(ADDRESS_LINE_MAX_LENGTH),
    addressLine2: z.string().trim().max(ADDRESS_LINE_MAX_LENGTH),
    city: z.string().trim().max(ADDRESS_LINE_MAX_LENGTH),
    postcode: z.string().trim().max(POSTCODE_MAX_LENGTH),
    country: z
      .string()
      .trim()
      .toUpperCase()
      .refine(
        (country) => country === '' || (COUNTRY_CODES as readonly string[]).includes(country),
        t('badCountry'),
      ),
  });

type BuyerValues = z.infer<ReturnType<typeof buyerSchema>>;

export type BuyerFormProps = {
  order: OrderDetail;
  /** Null once saved, else why not. */
  onSave: (buyer: UpdateOrderBuyer) => Promise<string | null>;
};

/**
 * The buyer's details, in groups of rows: the name, how to reach them, the address (decision
 * 1080), changed as the dashboard changes them (decision 448): the next email goes
 * to a changed address, and links already sent keep working. Sent with the order's version, so a
 * change someone else made first isn't overwritten.
 */
export function BuyerForm({ order, onSave }: BuyerFormProps) {
  const t = useTranslations('orders.form');
  const schema = useMemo(() => buyerSchema(t), [t]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: order.nameFields.firstName,
      lastName: order.nameFields.lastName,
      email: order.email,
      phone: order.phone,
      ...order.addressFields,
    } satisfies BuyerValues,
  });
  const save = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave({ ...values, country: values.country as UpdateOrderBuyer['country'] }));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField control={control} kind="givenName" label={t('firstName')} name="firstName" />
        <FormField control={control} kind="surname" label={t('lastName')} name="lastName" />
      </FormGroup>
      <FormGroup footer={t('buyerEmailHint')}>
        <FormField control={control} kind="theirEmail" label={t('email')} name="email" />
        <FormField control={control} kind="phone" label={t('phone')} name="phone" />
      </FormGroup>
      <FormGroup footer={t('countryHint')}>
        <FormField control={control} kind="street" label={t('address')} name="addressLine1" />
        <FormField control={control} kind="street2" label={t('address2')} name="addressLine2" />
        <FormField control={control} kind="town" label={t('city')} name="city" />
        <FormField control={control} kind="postcode" label={t('postcode')} name="postcode" />
        <FormField control={control} kind="reference" label={t('country')} name="country" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void save();
        }}
      >
        {t('saveDetails')}
      </Button>
    </View>
  );
}

const holderSchema = (t: FormWords) =>
  z.object({
    name: z.string().trim().max(BUYER_NAME_MAX_LENGTH),
    email: z.string().trim().refine(isEmail, t('badEmail')),
  });

export type HolderFormProps = {
  ticket: OrderDetail['tickets'][number];
  /** Null once saved, and sent when asked, else why not. */
  onSave: (holder: TicketAttendee, send: boolean) => Promise<string | null>;
};

/**
 * Who a ticket is for: a name for the door to read, and an email to send it to, now
 * or later. Both left empty, it's the buyer's.
 */
export function HolderForm({ ticket, onSave }: HolderFormProps) {
  const t = useTranslations('orders.form');
  const schema = useMemo(() => holderSchema(t), [t]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: ticket.attendeeName, email: ticket.attendeeEmail },
  });
  // Followed as it's typed, so sending turns on once there's somewhere to send it.
  const email = useWatch({ control, name: 'email' });
  const save = (send: boolean) =>
    handleSubmit(async (values) => {
      setProblem(null);
      setProblem(await onSave(values, send));
    })();

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={`${ticket.name} · ${ticket.manualCode}`}>
        <FormField
          control={control}
          description={t('holderNameHint')}
          kind="familyName"
          label={t('name')}
          name="name"
        />
        <FormField
          control={control}
          description={t('holderEmailHint')}
          kind="theirEmail"
          label={t('email')}
          name="email"
        />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void save(false);
        }}
      >
        {t('save')}
      </Button>
      <Button
        isDisabled={formState.isSubmitting || email.trim() === ''}
        onPress={() => {
          void save(true);
        }}
        variant="secondary"
      >
        <Icon name="send" size={16} tone="accent-soft-foreground" />
        <Button.Label>{t('saveAndEmail')}</Button.Label>
      </Button>
    </View>
  );
}
