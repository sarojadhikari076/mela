'use client';

import { CircleCheck, PaperPlane, TriangleExclamation } from '@gravity-ui/icons';
import {
  Button,
  buttonVariants,
  Description,
  FieldError,
  Form,
  Heading,
  Label,
  ListBox,
  Paragraph,
  Select,
  Spinner,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, reporterIssuesControllerReport } from '@ticketpulse/api-client';
import {
  ISSUE_KIND_LABELS,
  ISSUE_KINDS,
  ITEM_KINDS,
  reportIssueSchema,
  reportedIssueSchema,
  URGENT_KINDS,
  type ReportIssue,
  type ReportIssueInput,
} from '@ticketpulse/contracts';
import { FormTextField, Problem } from '@ticketpulse/ui';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';

const UNREACHABLE = "We couldn't reach the server, so nothing was sent. Try again in a moment.";

const KIND_HINTS: Record<ReportIssue['kind'], string> = {
  LOST_ITEM: 'Something of yours went missing.',
  FOUND_ITEM: 'You picked up something that isn’t yours.',
  SAFETY: 'Something that could hurt someone.',
  ACCESSIBILITY: 'Getting in, around or seeing the show.',
  TICKETS_ENTRY: 'A ticket that won’t scan, or trouble at the gate.',
  FACILITIES: 'Toilets, water, bins, lighting and the like.',
  OTHER: 'Anything else the organiser should know.',
};

export type EmergencyNoteProps = { isProminent: boolean };

/** Always on screen for safety, because the form is no help in an emergency. */
function EmergencyNote({ isProminent }: EmergencyNoteProps) {
  return (
    <div
      className={`flex gap-3 rounded-lg p-4 text-sm ${
        isProminent ? 'bg-danger text-danger-foreground' : 'border border-border bg-surface'
      }`}
      role={isProminent ? 'alert' : undefined}
    >
      <TriangleExclamation aria-hidden className="mt-0.5 size-4 shrink-0" />
      {/* The box owns the colour and the size, and `Paragraph` would otherwise impose its own
          `text-foreground` and `text-base` — which on the danger background fails contrast. */}
      <Paragraph size="sm" className="text-inherit">
        <strong>If anyone is in danger, call 999 now</strong>, or tell a steward or security on
        site. Reports go to the organiser’s team, who aren’t watching around the clock.
      </Paragraph>
    </div>
  );
}

export type SentProps = { reference: string; slug: string };

function Sent({ reference, slug }: SentProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <CircleCheck aria-hidden className="size-8 text-success" />
      <Heading level={1} ref={heading} className="text-2xl outline-none sm:text-3xl" tabIndex={-1}>
        Report sent
      </Heading>
      <Paragraph>
        Your reference is <strong className="font-mono">{reference}</strong>. We’ve emailed you a
        private link to follow it, where you’ll see the organiser’s replies and can add anything you
        remember.
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        No email in a few minutes? Check your spam folder, or quote your reference at the
        information point.
      </Paragraph>
      <Link
        className={buttonVariants({ variant: 'secondary', className: 'self-start' })}
        href={`/e/${slug}` as Route}
      >
        Back to the event
      </Link>
    </div>
  );
}

export type ReportIssueFormProps = {
  slug: string;
  eventName: string;
  organiserName: string;
  orderCode: string | undefined;
};

export function ReportIssueForm({
  slug,
  eventName,
  organiserName,
  orderCode,
}: ReportIssueFormProps) {
  const [orderToken, setOrderToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ReportIssueInput, unknown, ReportIssue>({
    resolver: zodResolver(reportIssueSchema),
    defaultValues: {
      summary: '',
      details: '',
      item: '',
      location: '',
      when: '',
      name: '',
      email: '',
      phone: '',
      website: '',
    },
    mode: 'onTouched',
  });
  // Nothing is chosen until someone picks, though the schema's type says otherwise.
  const kind = useWatch({ control, name: 'kind' }) as ReportIssue['kind'] | undefined;

  // The tickets page passes the order's token in the fragment, which never reaches a server.
  useEffect(() => {
    const token = window.location.hash.slice(1);

    queueMicrotask(() => {
      setOrderToken(token || null);
    });
  }, []);

  async function send(body: ReportIssue) {
    setError(null);

    const isLinked = Boolean(orderCode && orderToken);
    const result = await attempt(
      () =>
        reporterIssuesControllerReport({
          client: browserApi,
          path: { slug },
          body: { ...body, ...(isLinked && { orderCode }) },
          ...(isLinked && { headers: { 'x-order-token': orderToken ?? '' } }),
        }),
      UNREACHABLE,
    );

    if (!result.ok) {
      setError(
        result.status === 429
          ? 'You’ve sent a few reports already. Wait ten minutes, or tell staff on site.'
          : result.message,
      );
      return;
    }

    setReference(reportedIssueSchema.parse(result.data).reference);
  }

  if (reference) {
    return <Sent reference={reference} slug={slug} />;
  }

  const isItem = kind !== undefined && ITEM_KINDS.includes(kind);
  const isUrgent = kind !== undefined && URGENT_KINDS.includes(kind);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Link
          className="self-start text-sm text-muted underline-offset-4 hover:underline"
          href={`/e/${slug}` as Route}
        >
          {eventName}
        </Link>
        <Heading level={1} className="text-2xl leading-tight sm:text-3xl">
          Report a problem
        </Heading>
        <Paragraph className="text-muted">
          Lost property, something you found, or a problem at the event. It goes to {organiserName},
          who runs it.
        </Paragraph>
      </header>

      <EmergencyNote isProminent={isUrgent} />

      {orderCode && orderToken && (
        <Paragraph size="sm" className="rounded-lg border border-border bg-surface p-3">
          Sent with your order <span className="font-mono">{orderCode}</span>, so the team can see
          your tickets.
        </Paragraph>
      )}

      <Form
        className="flex flex-col gap-5"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(send)(event)}
      >
        {error && <Problem message={error} />}

        <Controller
          control={control}
          name="kind"
          render={({ field, fieldState }) => (
            <Select
              fullWidth
              isInvalid={fieldState.invalid}
              isRequired
              name={field.name}
              placeholder="Choose one"
              validationBehavior="aria"
              value={kind ?? null}
              onBlur={field.onBlur}
              onChange={field.onChange}
            >
              <Label>What’s it about?</Label>
              <Select.Trigger ref={field.ref}>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              {kind && !fieldState.invalid && <Description>{KIND_HINTS[kind]}</Description>}
              <FieldError>{fieldState.error?.message}</FieldError>
              <Select.Popover>
                <ListBox>
                  {ISSUE_KINDS.map((value) => (
                    <ListBox.Item key={value} id={value} textValue={ISSUE_KIND_LABELS[value]}>
                      <span className="flex flex-col">
                        <Label>{ISSUE_KIND_LABELS[value]}</Label>
                        <Description>{KIND_HINTS[value]}</Description>
                      </span>
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          )}
        />

        <FormTextField
          autoComplete="off"
          isRequired
          control={control}
          description="A few words, such as “Lost a blue rucksack”."
          label="What happened?"
          name="summary"
        />
        {isItem && (
          <FormTextField
            autoComplete="off"
            isRequired={false}
            control={control}
            description="Colour, brand, anything inside it. Leave out card numbers."
            label={kind === 'FOUND_ITEM' ? 'What did you find?' : 'What did you lose?'}
            name="item"
          />
        )}
        <FormTextField
          autoComplete="off"
          isRequired={false}
          control={control}
          label="Where?"
          description="Such as “By the main stage bar”."
          name="location"
        />
        <FormTextField
          autoComplete="off"
          isRequired={false}
          control={control}
          label="When?"
          description="Such as “About 9pm on Saturday”."
          name="when"
        />
        <FormTextField
          isRequired={false}
          multiline
          rows={4}
          control={control}
          description="Anything else that would help. Don’t include passwords or card details."
          label="More details"
          name="details"
        />

        <fieldset className="flex flex-col gap-4 border-t border-separator pt-5">
          <legend className="pb-2 font-medium">How we reach you</legend>
          <FormTextField
            isRequired
            autoComplete="name"
            control={control}
            label="Your name"
            name="name"
          />
          <FormTextField
            isRequired
            autoComplete="email"
            control={control}
            description="Your private link to follow this goes here."
            label="Email"
            name="email"
            type="email"
          />
          <FormTextField
            isRequired={false}
            autoComplete="tel"
            control={control}
            description="Optional, for something the team needs to sort quickly."
            label="Phone"
            name="phone"
            type="tel"
          />
        </fieldset>

        {/* Hidden from people and screen readers. Bots fill every field. Decision 265. */}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <Controller
            control={control}
            name="website"
            render={({ field }) => (
              <label>
                Website
                <input
                  autoComplete="off"
                  tabIndex={-1}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                />
              </label>
            )}
          />
        </div>

        <Paragraph size="sm" className="text-muted">
          {organiserName}’s team will read this, along with your contact details. They use them only
          to deal with your report.
        </Paragraph>

        <Button className="self-start" isPending={formState.isSubmitting} size="lg" type="submit">
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <PaperPlane aria-hidden />}
              Send report
            </>
          )}
        </Button>
      </Form>
    </div>
  );
}
