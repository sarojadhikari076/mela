'use client';

import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button, FieldError, Heading, Input, Label, Paragraph, TextField } from '@heroui/react';
import { attempt, giftsControllerGive, giftsControllerUngive } from '@mela/api-client';
import type { GivenGift } from '@mela/contracts';
import { IconButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { bsDay } from '../../lib/palace-dates';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';

import { GiftForm } from './gift-form';
import { useRupees, useWrittenAt } from './gift-words';

type AddGivenProps = {
  bookingId: string;
  token: string;
  onCancel: () => void;
  onAdded: () => void;
};

/** A gift the family gave: when, to which household, and what. */
function AddGivenGift({ bookingId, token, onCancel, onAdded }: AddGivenProps) {
  const t = useTranslations('gifts.given');
  const form = useTranslations('gifts.form');
  const { language } = useWrittenAt();
  const problemText = useProblemText();
  const [givenOn, setGivenOn] = useState('');
  const [isDateMissing, setDateMissing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4 border-t border-separator pt-4">
      <TextField
        isInvalid={isDateMissing}
        isRequired
        value={givenOn}
        onChange={(value) => {
          setGivenOn(value);
          setDateMissing(false);
        }}
      >
        <Label>{t('when')}</Label>
        <Input type="date" />
        {givenOn && <span className="text-sm text-muted">{bsDay(givenOn, language)}</span>}
        <FieldError>{t('whenError')}</FieldError>
      </TextField>
      <GiftForm
        giverLabel={form('household')}
        submitLabel={t('save')}
        onCancel={onCancel}
        onSubmit={async ({ giver, method, amountMinor, note }) => {
          if (givenOn === '') {
            setDateMissing(true);

            return;
          }

          const body = { household: giver, method, amountMinor, note, givenOn };
          const result = await attempt(() =>
            giftsControllerGive({
              client: browserApi,
              path: { bookingId },
              headers: familyHeaders(token),
              body,
            }),
          );

          if (result.ok) {
            onAdded();
          } else {
            setProblem(problemText(result));
          }
        }}
      />
      {problem && <Problem message={problem} />}
    </div>
  );
}

type GivenRowProps = { gift: GivenGift; currency: string; onRemove: () => void };

function GivenRow({ gift, currency, onRemove }: GivenRowProps) {
  const t = useTranslations('gifts.given');
  const methods = useTranslations('gifts.form.methods');
  const rupees = useRupees(currency);
  const { language } = useWrittenAt();

  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="font-medium break-words">{gift.household}</span>
        <span className="text-sm text-muted">
          {gift.amountMinor === null ? gift.note : rupees(gift.amountMinor)} ·{' '}
          {methods(gift.method)} · {bsDay(gift.givenOn, language)}
        </span>
        {gift.amountMinor !== null && gift.note && (
          <span className="text-sm break-words">{gift.note}</span>
        )}
      </div>
      <IconButton
        icon={TrashBin}
        label={t('remove', { household: gift.household })}
        size="sm"
        variant="tertiary"
        onPress={onRemove}
      />
    </li>
  );
}

export type GivenGiftsProps = {
  bookingId: string;
  token: string;
  given: readonly GivenGift[];
  currency: string;
  onChanged: () => void;
};

/**
 * What the family gave at other households' functions (decision 956), noted by the host so the
 * ledger can say, beside each household tonight, what the family gave them before. The host's own
 * book, kept by their number across every function.
 */
export function GivenGifts({ bookingId, token, given, currency, onChanged }: GivenGiftsProps) {
  const t = useTranslations('gifts.given');
  const problemText = useProblemText();
  const [isAdding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const remove = async (gift: GivenGift) => {
    const result = await attempt(() =>
      giftsControllerUngive({
        client: browserApi,
        path: { bookingId, givenId: gift.id },
        headers: familyHeaders(token),
      }),
    );

    if (result.ok) {
      onChanged();
    } else {
      setProblem(problemText(result));
    }
  };

  return (
    <section
      aria-labelledby="gifts-given"
      className="flex flex-col gap-3 rounded-2xl border border-separator p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading className="text-lg font-semibold" id="gifts-given" level={2}>
            {t('title')}
          </Heading>
          <Paragraph className="text-muted" size="sm">
            {t('description')}
          </Paragraph>
        </div>
        {!isAdding && (
          <Button
            className="shrink-0"
            size="sm"
            variant="secondary"
            onPress={() => {
              setAdding(true);
            }}
          >
            <Plus aria-hidden />
            {t('add')}
          </Button>
        )}
      </div>
      {isAdding && (
        <AddGivenGift
          bookingId={bookingId}
          token={token}
          onAdded={() => {
            setAdding(false);
            onChanged();
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      )}
      {problem && <Problem message={problem} />}
      {given.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('none')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {given.map((gift) => (
            <GivenRow
              key={gift.id}
              currency={currency}
              gift={gift}
              onRemove={() => void remove(gift)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
