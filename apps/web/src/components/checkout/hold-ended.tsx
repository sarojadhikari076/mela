'use client';

import { Paragraph } from '@heroui/react';
import {
  attempt,
  checkoutsControllerCreate,
  checkoutsControllerSaveDetails,
} from '@mela/api-client';
import {
  checkoutLineInputSchema,
  createdCheckoutSchema,
  languageOf,
  type CheckoutDetails,
  type CheckoutLineInput,
  type CheckoutView,
} from '@mela/contracts';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { z } from 'zod';

import {
  browserApi,
  deviceKey,
  readSavedLines,
  saveCheckoutLines,
  saveCheckoutToken,
} from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { BotCheck } from '../bot-check';

import { countryFor } from './details-contact';

const BOT_CHECK_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

const savedLinesSchema = z.array(checkoutLineInputSchema).min(1);

/** The basket this tab made the checkout from, or null if it kept none the API would take. */
export function savedLinesFor(checkoutId: string): CheckoutLineInput[] | null {
  const parsed = savedLinesSchema.safeParse(readSavedLines(checkoutId));

  return parsed.success ? parsed.data : null;
}

/**
 * What the buyer saved on the checkout that ended, for the one that replaces it. A proved number
 * isn't carried, because a code proves a number for one checkout only (decision 453), and nor are
 * names for other people, which belong to lines the new checkout gives new ids.
 */
function carriedDetails(checkout: CheckoutView): CheckoutDetails {
  return {
    firstName: checkout.firstName,
    lastName: checkout.lastName,
    email: checkout.email,
    phone: checkout.phone,
    phoneChannel: null,
    addressLine1: checkout.addressLine1,
    addressLine2: checkout.addressLine2,
    city: checkout.city,
    postcode: checkout.postcode,
    country: countryFor(checkout),
    ageConfirmed: checkout.ageConfirmed,
    answers: checkout.questions.map(({ id, choiceIds, text }) => ({
      optionGroupId: id,
      choiceIds,
      text,
    })),
    attendees: [],
  };
}

export type HoldEndedProps = {
  checkout: CheckoutView;
  /** The basket to hold again, from `savedLinesFor`. */
  lines: CheckoutLineInput[];
  /** Opens the new checkout in place of this one, which is over. */
  onHeld: (href: string) => void;
  /** Back to the event, when the buyer would rather choose again. */
  onBack: (href: string) => void;
};

/**
 * The hold ran out (decision 865). The server released the tickets, so this asks for them again
 * from the same basket rather than sending the buyer back to choose: the API prices and holds it
 * afresh, and refuses it as it would any basket if they have gone. One key per attempt, kept
 * across a retry, so a reply lost on the way back can't hold the tickets twice.
 */
export function HoldEnded({ checkout, lines, onHeld, onBack }: HoldEndedProps) {
  const t = useTranslations('checkout.holdEnded');
  const language = languageOf(useLocale());
  const problemText = useProblemText();
  const [error, setError] = useState<string | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [botCheckToken, setBotCheckToken] = useState<string | null>(null);
  const resetBotCheck = useRef<(() => void) | null>(null);
  const clientKey = useRef<string | null>(null);
  const event = `/e/${checkout.eventSlug}`;

  async function holdAgain() {
    clientKey.current ??= crypto.randomUUID();
    setError(null);
    setIsHolding(true);

    const key = clientKey.current;
    const result = await attempt(
      () =>
        checkoutsControllerCreate({
          client: browserApi,
          body: {
            eventSlug: checkout.eventSlug,
            clientKey: key,
            deviceKey: deviceKey(),
            lines,
            language,
            ...(botCheckToken && { botCheckToken }),
          },
        }),
      t('unreachable'),
    );

    if (!result.ok || !result.data) {
      setError(result.ok ? t('unreachable') : problemText(result));
      setIsHolding(false);
      resetBotCheck.current?.();
      setBotCheckToken(null);
      return;
    }

    const created = createdCheckoutSchema.parse(result.data);

    saveCheckoutToken(created.id, created.token);
    saveCheckoutLines(created.id, lines);

    // Saved details come along, so the buyer doesn't type them twice. If the new checkout refuses
    // them, the form simply starts empty: the tickets are held either way.
    if (checkout.firstName !== '') {
      await attempt(() =>
        checkoutsControllerSaveDetails({
          client: browserApi,
          path: { id: created.id },
          headers: { 'x-checkout-token': created.token },
          body: carriedDetails(checkout),
        }),
      );
    }

    onHeld(`${event}/checkout/${created.id}`);
  }

  return (
    <ConfirmSheet
      cancel={t('back')}
      confirm={t('again')}
      isPending={isHolding}
      status="warning"
      title={t('title')}
      onClose={() => {
        if (!isHolding) {
          onBack(event);
        }
      }}
      onConfirm={() => void holdAgain()}
    >
      <Paragraph className="text-muted">{t('body')}</Paragraph>
      {error && <Problem message={error} />}
      <BotCheck resetRef={resetBotCheck} siteKey={BOT_CHECK_SITE_KEY} onToken={setBotCheckToken} />
    </ConfirmSheet>
  );
}
