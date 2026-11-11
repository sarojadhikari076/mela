'use client';

import { Person } from '@gravity-ui/icons';
import { Button, Checkbox, FieldError, Form, Label, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, checkoutsControllerSaveDetails } from '@mela/api-client';
import {
  checkoutDetailsSchema,
  checkoutSchema,
  DEFAULT_COUNTRY,
  suggestEmail,
  type CheckoutDetails,
  type CheckoutView,
} from '@mela/contracts';
import { FormTextField, Problem } from '@mela/ui';
import { useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import { OptionField } from '../option-field';

import { AcceptanceNote } from './acceptance-note';
import { AttendeeFields } from './attendee-fields';
import { CountryField } from './country-field';
import { DetailsSubmit } from './details-submit';
import { ticketPlaces } from './ticket-places';

const UNREACHABLE = "We couldn't reach the server. Your details haven't been saved.";
const PROMO_REMOVED =
  "That promo code can't be used with this email address, so it's been removed. Your details are saved, and you can carry on.";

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

export function DetailsForm({
  checkout,
  isFree,
  token,
  onSaved,
  onPromoRemoved,
}: DetailsFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const { questions, minimumAge } = checkout;
  const places = useMemo(() => ticketPlaces(checkout), [checkout]);
  const [showAttendees, setShowAttendees] = useState(
    places.length > 1 || places.some(({ attendee }) => attendee.name || attendee.email),
  );
  // What's required depends on what's in this basket, so the shared schema can't know it.
  const schema = useMemo(
    () =>
      checkoutDetailsSchema.superRefine(({ answers, ageConfirmed }, context) => {
        if (minimumAge !== null && !ageConfirmed) {
          context.addIssue({
            code: 'custom',
            path: ['ageConfirmed'],
            message: `Confirm everyone is ${String(minimumAge)} or over to carry on.`,
          });
        }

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
    [questions, minimumAge],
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

      {minimumAge !== null && (
        <Controller
          control={control}
          name="ageConfirmed"
          render={({ field, fieldState }) => (
            <Checkbox
              inputRef={field.ref}
              isInvalid={fieldState.invalid}
              isSelected={field.value}
              validationBehavior="aria"
              onChange={field.onChange}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>
                  Everyone in this order will be {minimumAge} or over. ID may be checked.
                </Label>
              </Checkbox.Content>
              <FieldError>{fieldState.error?.message}</FieldError>
            </Checkbox>
          )}
        />
      )}

      {isFree && <AcceptanceNote />}
      <DetailsSubmit isFree={isFree} isSubmitting={formState.isSubmitting} />
    </Form>
  );
}
