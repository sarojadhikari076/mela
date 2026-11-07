'use client';

import { ArrowRight, Person } from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  FieldError,
  Form,
  Input,
  Label,
  Paragraph,
  Spinner,
  TextField,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, checkoutsControllerSaveDetails } from '@ticketpulse/api-client';
import {
  checkoutDetailsSchema,
  checkoutSchema,
  DEFAULT_COUNTRY,
  suggestEmail,
  type CheckoutDetails,
  type CheckoutView,
} from '@ticketpulse/contracts';
import { FormTextField, Problem, Shown, swapFrom } from '@ticketpulse/ui';
import { useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { OptionField } from '../option-field';

import { AcceptanceNote } from './acceptance-note';
import { CountryField } from './country-field';

const UNREACHABLE = "We couldn't reach the server. Your details haven't been saved.";
const PROMO_REMOVED =
  "That promo code can't be used with this email address, so it's been removed. Your details are saved, and you can carry on.";

const ADMISSION = 'ADMISSION';

type TicketPlace = { label: string; attendee: CheckoutDetails['attendees'][number] };

/** One place per ticket on the order, each with what the buyer has said about it so far. */
function ticketPlaces({ lines }: CheckoutView): TicketPlace[] {
  return lines
    .filter(({ itemType }) => itemType === ADMISSION)
    .flatMap(({ id, name, quantity, attendees }) =>
      Array.from({ length: quantity }, (_, position) => {
        const saved = attendees.find((attendee) => attendee.position === position);

        return {
          label: quantity > 1 ? `${name}, ticket ${String(position + 1)}` : name,
          attendee: {
            checkoutItemId: id,
            position,
            name: saved?.name ?? '',
            email: saved?.email ?? '',
            sendTicket: saved?.sendTicket ?? false,
          },
        };
      }),
    );
}

export type AttendeeFieldProps = {
  control: Control<CheckoutDetails>;
  name: `attendees.${number}.name` | `attendees.${number}.email`;
  label: string;
  type?: ComponentProps<typeof TextField>['type'];
};

function AttendeeField({ control, name, label, type = 'text' }: AttendeeFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isInvalid={fieldState.invalid}
          name={field.name}
          type={type}
          validationBehavior="aria"
          value={field.value}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          <Input ref={field.ref} autoComplete="off" />
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}

export type AttendeeFieldsProps = {
  control: Control<CheckoutDetails>;
  index: number;
  label: string;
};

function AttendeeFields({ control, index, label }: AttendeeFieldsProps) {
  return (
    <div className="flex flex-col gap-3" role="group" aria-label={label}>
      <Paragraph size="sm" className="font-medium">
        {label}
      </Paragraph>
      <div className="grid gap-4 sm:grid-cols-2">
        <AttendeeField control={control} label="Their name" name={`attendees.${index}.name`} />
        <AttendeeField
          control={control}
          label="Their email"
          name={`attendees.${index}.email`}
          type="email"
        />
      </div>
      <Controller
        control={control}
        name={`attendees.${index}.sendTicket`}
        render={({ field }) => (
          <Checkbox isSelected={field.value} onChange={field.onChange}>
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>Email this ticket to them</Label>
            </Checkbox.Content>
          </Checkbox>
        )}
      />
    </div>
  );
}

export type FormSectionProps = { title: string; children: ReactNode };

function FormSection({ title, children }: FormSectionProps) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="pb-1 text-base font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

export type DetailsFormProps = {
  checkout: CheckoutView;
  isFree: boolean;
  token: string;
  onSaved: (checkout: CheckoutView) => Promise<void>;
  onPromoRemoved: () => Promise<void>;
};

/** A step towards payment, so the arrow goes the way the buyer is going. */
const LEAVES_RIGHT = swapFrom({ x: '0.5625rem' });

export function DetailsForm({
  checkout,
  isFree,
  token,
  onSaved,
  onPromoRemoved,
}: DetailsFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const { questions } = checkout;
  const places = useMemo(() => ticketPlaces(checkout), [checkout]);
  const [showAttendees, setShowAttendees] = useState(
    places.length > 1 || places.some(({ attendee }) => attendee.name || attendee.email),
  );
  // What's required depends on what's in this basket, so the shared schema can't know it.
  const schema = useMemo(
    () =>
      checkoutDetailsSchema.superRefine(({ answers }, context) => {
        questions.forEach(({ isRequired }, index) => {
          const given = answers[index];

          if (isRequired && !given?.text && !given?.choiceIds.length) {
            context.addIssue({
              code: 'custom',
              path: ['answers', index],
              message: 'This is needed',
            });
          }
        });
      }),
    [questions],
  );
  const { control, handleSubmit, formState, setValue } = useForm<CheckoutDetails>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: checkout.firstName,
      lastName: checkout.lastName,
      email: checkout.email,
      phone: checkout.phone,
      addressLine1: checkout.addressLine1,
      addressLine2: checkout.addressLine2,
      city: checkout.city,
      postcode: checkout.postcode,
      country: (checkout.country || DEFAULT_COUNTRY) as CheckoutDetails['country'],
      ageConfirmed: checkout.ageConfirmed,
      answers: questions.map(({ id, choiceIds, text }) => ({
        optionGroupId: id,
        choiceIds,
        text,
      })),
      attendees: places.map(({ attendee }) => attendee),
    },
    mode: 'onTouched',
  });

  async function save(body: CheckoutDetails) {
    setError(null);

    const result = await attempt(
      () =>
        checkoutsControllerSaveDetails({
          client: browserApi,
          path: { id: checkout.id },
          headers: { 'x-checkout-token': token },
          body: { ...body, attendees: body.attendees.filter(({ name, email }) => name || email) },
        }),
      UNREACHABLE,
    );

    if (result.ok) {
      await onSaved(checkoutSchema.parse(result.data));
    } else if (result.code === 'PROMO_CODE_NOT_VALID') {
      setError(PROMO_REMOVED);
      await onPromoRemoved();
    } else {
      setError(result.message);
    }
  }

  return (
    <Form
      method="post"
      className="flex flex-col gap-8"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      {error && <Problem message={error} />}

      <FormSection title="Who's going">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormTextField
            autoComplete="given-name"
            control={control}
            label="First name"
            name="firstName"
          />
          <FormTextField
            autoComplete="family-name"
            control={control}
            label="Last name"
            name="lastName"
          />
          <FormTextField
            autoComplete="email"
            control={control}
            description={
              suggestion ? (
                <Button
                  className="-ms-2 text-start whitespace-normal"
                  size="sm"
                  variant="ghost"
                  onPress={() => {
                    setValue('email', suggestion, { shouldValidate: true });
                    setSuggestion(null);
                  }}
                >
                  Did you mean {suggestion}?
                </Button>
              ) : (
                'Your tickets go here.'
              )
            }
            label="Email"
            name="email"
            type="email"
            onBlur={(email) => {
              setSuggestion(suggestEmail(email));
            }}
          />
          <FormTextField
            autoComplete="tel"
            control={control}
            description="Only used if something changes on the day."
            label="Phone"
            name="phone"
            type="tel"
          />
        </div>
      </FormSection>

      {places.length > 0 &&
        (showAttendees ? (
          <FormSection title="Who are the tickets for?">
            <Paragraph size="sm" className="text-muted">
              Optional. Leave a ticket empty if it’s yours, and it stays in your name.
            </Paragraph>
            {places.map(({ label, attendee }, index) => (
              <AttendeeFields
                key={`${attendee.checkoutItemId}:${String(attendee.position)}`}
                control={control}
                index={index}
                label={label}
              />
            ))}
          </FormSection>
        ) : (
          <Button
            className="self-start"
            variant="ghost"
            onPress={() => {
              setShowAttendees(true);
            }}
          >
            <Person aria-hidden />
            This ticket is for someone else
          </Button>
        ))}

      <FormSection title="Billing address">
        <CountryField control={control} name="country" />
        <FormTextField
          autoComplete="address-line1"
          control={control}
          label="Address"
          name="addressLine1"
        />
        <FormTextField
          autoComplete="address-line2"
          control={control}
          isRequired={false}
          label="Flat, suite or building (optional)"
          name="addressLine2"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormTextField
            autoComplete="address-level2"
            control={control}
            label="Town or city"
            name="city"
          />
          <FormTextField
            autoComplete="postal-code"
            control={control}
            label="Postcode"
            name="postcode"
          />
        </div>
      </FormSection>

      {questions.length > 0 && (
        <FormSection title="A few questions">
          {questions.map((question, index) => (
            <Controller
              key={question.id}
              control={control}
              name={`answers.${index}`}
              render={({ field, fieldState }) => (
                <OptionField
                  answer={field.value}
                  error={fieldState.error?.message}
                  question={question}
                  onChange={(answer) => {
                    field.onChange({ ...field.value, ...answer });
                  }}
                />
              )}
            />
          ))}
        </FormSection>
      )}

      {checkout.minimumAge !== null && (
        <Controller
          control={control}
          name="ageConfirmed"
          render={({ field }) => (
            <Checkbox isSelected={field.value} onChange={field.onChange}>
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>
                  Everyone in this order will be {checkout.minimumAge} or over. ID may be checked.
                </Label>
              </Checkbox.Content>
            </Checkbox>
          )}
        />
      )}

      {isFree && <AcceptanceNote />}
      {/*
        A free order is placed by this button, so on a free checkout it is the commit and carries
        the stub, exactly where a ticket is really being made. On a paid one it is a step towards
        the Pay button and carries only the rail (doc 14, decision 341).
      */}
      <Button
        className="press"
        fullWidth
        isPending={formState.isSubmitting}
        size="lg"
        type="submit"
      >
        {({ isPending }) => {
          const showing = isPending ? 'working' : 'ready';

          return (
            <>
              <span className="swap-slot">
                <Shown as={ArrowRight} from={LEAVES_RIGHT} is="ready" showing={showing} />
                <Shown is="working" showing={showing}>
                  <Spinner color="current" size="sm" />
                </Shown>
              </span>
              <span className="swap-label">
                <Shown is="ready" showing={showing}>
                  {isFree ? 'Get tickets' : 'Continue to payment'}
                </Shown>
                <Shown is="working" showing={showing}>
                  {isFree ? 'Getting your tickets…' : 'Starting payment…'}
                </Shown>
              </span>
              <span aria-hidden className="work-rail" />
              {isFree && (
                <>
                  <span aria-hidden className="stub-punch" />
                  <span aria-hidden className="stub-notch -left-2" />
                  <span aria-hidden className="stub-notch -right-2" />
                </>
              )}
            </>
          );
        }}
      </Button>
    </Form>
  );
}
