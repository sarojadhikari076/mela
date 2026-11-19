'use client';

import { CircleCheck, CircleExclamation } from '@gravity-ui/icons';
import { Button, Chip, Heading, Input, Label, Paragraph, Spinner, TextField } from '@heroui/react';
import {
  attempt,
  publicQuotesControllerAccept,
  publicQuotesControllerRequestCode,
  publicQuotesControllerView,
} from '@mela/api-client';
import {
  languageOf,
  publicQuoteSchema,
  toCurrencyCode,
  type Language,
  type PublicQuote,
} from '@mela/contracts';
import { bikramSambatMonth, bikramSambatOfDate, formatMoney, inNepaliDigits } from '@mela/i18n';
import { EmptyState, Problem } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { browserApi } from '../lib/browser-api';
import { useProblemText } from '../lib/use-problem-text';

const TOKEN_HEADER = 'x-quote-token';
const MINUTES_IN_A_DAY = 1_440;
const CODE_LENGTH = 6;
const CONFLICT = 409;

/** The link's token, from its fragment, which no server ever sees in a URL. */
const tokenHeader = () => ({ [TOKEN_HEADER]: window.location.hash.slice(1) });

const digits = (value: number | string, language: Language) =>
  language === 'ne' ? inNepaliDigits(value) : String(value);

/** "9 Mangsir 2083", written from the calendar day itself, as the family's patro reads it. */
function bsDay(date: string, language: Language): string {
  const day = bikramSambatOfDate(date);

  return day
    ? `${digits(day.day, language)} ${bikramSambatMonth(day.month, language)} ${digits(day.year, language)}`
    : date;
}

/** "17:00", a shift's time of day, in the family's digits. */
function clock(minutes: number, language: Language): string {
  const inDay = minutes % MINUTES_IN_A_DAY;
  const hours = String(Math.floor(inDay / 60)).padStart(2, '0');

  return digits(`${hours}:${String(inDay % 60).padStart(2, '0')}`, language);
}

/**
 * A family's quote from their palace (doc 22, P1e), opened from an SMS, WhatsApp or Viber link in
 * Nepali: the hall, the day in Bikram Sambat, every line, one all-in total with the VAT inside it,
 * the advance and the terms. Accepting asks for the code texted to the number the venue has, so
 * the link alone accepts nothing.
 */
export function BookingQuoteView() {
  const t = useTranslations('quote');
  const { quoteId } = useParams<{ quoteId: string }>();
  const [quote, setQuote] = useState<PublicQuote | null>(null);
  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    void attempt(() =>
      publicQuotesControllerView({ client: browserApi, path: { quoteId }, headers: tokenHeader() }),
    ).then((result) => {
      if (result.ok && result.data) {
        setQuote(publicQuoteSchema.parse(result.data));
      } else {
        setIsMissing(true);
      }
    });
  }, [quoteId]);

  if (isMissing) {
    return (
      <EmptyState icon={CircleExclamation} title={t('missing')}>
        {t('missingHint')}
      </EmptyState>
    );
  }

  if (!quote) {
    return (
      <div className="flex justify-center py-16">
        <Spinner aria-label={t('loading')} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <QuoteSummary quote={quote} />
      <QuoteDecision quote={quote} onChange={setQuote} />
    </div>
  );
}

type QuoteSummaryProps = { quote: PublicQuote };

function QuoteSummary({ quote }: QuoteSummaryProps) {
  const t = useTranslations('quote');
  const language = languageOf(useLocale());
  const currency = toCurrencyCode(quote.currency);
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency });

  return (
    <>
      <div className="flex flex-col gap-1">
        <Paragraph className="text-muted" size="sm">
          {t('from', { venue: quote.venueName })}
        </Paragraph>
        <Heading level={1}>{t('title', { family: quote.familyName })}</Heading>
        <Paragraph>
          {quote.hallName} · {quote.shiftName} ({clock(quote.startMinute, language)}–
          {clock(quote.endMinute, language)})
        </Paragraph>
        <Paragraph className="font-medium">{bsDay(quote.date, language)}</Paragraph>
      </div>
      <section aria-label={t('linesLabel')} className="rounded-2xl border border-separator p-4">
        <ul className="flex flex-col gap-2 text-sm">
          {quote.lines.map((line, index) => (
            <li key={index} className="flex gap-2">
              <span className="grow">
                {line.kind === 'DISCOUNT' ? t('discount') : line.name}
                {line.quantity > 1 && (
                  <span className="text-muted">
                    {' '}
                    × {digits(line.quantity, language)} @ {price(line.unitMinor)}
                  </span>
                )}
              </span>
              <span className="tabular-nums">{price(line.amountMinor)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-separator pt-3">
          <span className="font-medium">{t('total')}</span>
          <span className="text-2xl font-semibold tabular-nums">{price(quote.totalMinor)}</span>
        </div>
        <Paragraph className="mt-1 text-muted" size="xs">
          {quote.vatRateBp > 0 ? t('vatInside', { vat: price(quote.vatMinor) }) : t('allIn')}
        </Paragraph>
      </section>
      <section className="flex flex-col gap-1">
        <Paragraph className="font-medium">
          {t('advance', { advance: price(quote.advanceMinor) })}
        </Paragraph>
        <Paragraph className="text-muted" size="sm">
          {t('balanceDue', { days: quote.terms.balanceDueDays })}
        </Paragraph>
        {quote.terms.notes && (
          <Paragraph className="whitespace-pre-line text-muted" size="sm">
            {quote.terms.notes}
          </Paragraph>
        )}
      </section>
    </>
  );
}

type QuoteDecisionProps = { quote: PublicQuote; onChange: (quote: PublicQuote) => void };

/** Where the quote stands, and for an open one, the code to accept it. */
function QuoteDecision({ quote, onChange }: QuoteDecisionProps) {
  const t = useTranslations('quote');

  if (quote.status === 'ACCEPTED') {
    return (
      <Chip className="self-start" color="success" size="lg" variant="soft">
        <CircleCheck aria-hidden />
        {t('accepted')}
      </Chip>
    );
  }

  if (quote.status !== 'OPEN') {
    return <Paragraph>{t(quote.status === 'REPLACED' ? 'replaced' : 'closed')}</Paragraph>;
  }

  return quote.phoneEnding ? (
    <AcceptSteps quote={quote} onChange={onChange} />
  ) : (
    <Paragraph>{t('noPhone')}</Paragraph>
  );
}

function AcceptSteps({ quote, onChange }: QuoteDecisionProps) {
  const t = useTranslations('quote');
  const language = languageOf(useLocale());
  const problemText = useProblemText();
  const [isCodeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const path = { quoteId: quote.id };

  async function reload() {
    const result = await attempt(() =>
      publicQuotesControllerView({ client: browserApi, path, headers: tokenHeader() }),
    );

    if (result.ok && result.data) {
      onChange(publicQuoteSchema.parse(result.data));
    }
  }

  async function send(request: Parameters<typeof attempt>[0], afterwards?: () => void) {
    setPending(true);
    setProblem(null);

    const result = await attempt(request);

    setPending(false);

    if (!result.ok) {
      setProblem(problemText(result));

      // No longer open: replaced, accepted in another tab, or closed. Show where it stands now.
      if (result.status === CONFLICT) {
        await reload();
      }

      return;
    }

    onChange(publicQuoteSchema.parse(result.data));
    afterwards?.();
  }

  const requestCode = () =>
    send(
      () => publicQuotesControllerRequestCode({ client: browserApi, path, headers: tokenHeader() }),
      () => {
        setCodeSent(true);
      },
    );

  return (
    <div className="flex flex-col gap-3">
      {problem && <Problem message={problem} />}
      {isCodeSent ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send(() =>
              publicQuotesControllerAccept({
                client: browserApi,
                path,
                headers: tokenHeader(),
                body: { code },
              }),
            );
          }}
        >
          <TextField fullWidth isRequired value={code} onChange={setCode}>
            <Label>{t('code')}</Label>
            <Input
              autoComplete="one-time-code"
              className="font-mono tracking-widest"
              inputMode="numeric"
              maxLength={CODE_LENGTH}
            />
          </TextField>
          <Button fullWidth isPending={isPending} size="lg" type="submit">
            {t('confirmAccept')}
          </Button>
          <Button variant="tertiary" onPress={() => void requestCode()}>
            {t('sendAgain')}
          </Button>
        </form>
      ) : (
        <>
          <Button fullWidth isPending={isPending} size="lg" onPress={() => void requestCode()}>
            {t('accept')}
          </Button>
          <Paragraph className="text-center text-muted" size="xs">
            {t('codeWillGo', { ending: digits(quote.phoneEnding ?? '', language) })}
          </Paragraph>
        </>
      )}
    </div>
  );
}
