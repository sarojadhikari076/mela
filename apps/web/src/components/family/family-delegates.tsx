'use client';

import { Person, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Checkbox, Heading, Label, Paragraph } from '@heroui/react';
import {
  attempt,
  familyControllerChangeDelegate,
  familyControllerRemoveDelegate,
} from '@mela/api-client';
import { MAX_DELEGATES, type DelegateView, type FamilyBooking } from '@mela/contracts';
import { Announce, IconButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

import { AddDelegate } from './add-delegate';
import { familyHeaders } from './family-session';
import { FamilyShare } from './family-share';

const SECTION = 'flex flex-col gap-3 rounded-2xl border border-separator p-4';

/** "+977 98…4567": enough of a number for the host to know whose it is. */
const shownPhone = (phone: string) =>
  `${phone.slice(0, 4)} ${phone.slice(4, 6)}…${phone.slice(-4)}`;

type DelegateRowProps = {
  delegate: DelegateView;
  isBusy: boolean;
  onMoney: (seesMoney: boolean) => void;
  onRemove: () => void;
};

function DelegateRow({ delegate, isBusy, onMoney, onRemove }: DelegateRowProps) {
  const t = useTranslations('family.delegates');
  const seesMoney = delegate.permissions.includes('MONEY');

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start gap-3">
        <Person aria-hidden className="mt-1 shrink-0 text-muted" />
        <div className="flex min-w-0 grow flex-col">
          <span className="font-medium">{delegate.name}</span>
          <span className="text-sm text-muted tabular-nums">{shownPhone(delegate.phone)}</span>
        </div>
        <IconButton
          icon={TrashBin}
          isDisabled={isBusy}
          label={t('remove', { name: delegate.name })}
          size="sm"
          variant="tertiary"
          onPress={onRemove}
        />
      </div>
      <Checkbox className="ms-8" isDisabled={isBusy} isSelected={seesMoney} onChange={onMoney}>
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>{t('canSeeMoney')}</Label>
        </Checkbox.Content>
      </Checkbox>
    </li>
  );
}

/** Changes and removals, each said under the list when done, or what went wrong. */
function useDelegateChanges(bookingId: string, token: string, onChanged: () => void) {
  const t = useTranslations('family.delegates');
  const problemText = useProblemText();
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  async function run(delegate: DelegateView, call: Parameters<typeof attempt>[0], done: string) {
    setBusy(delegate.id);
    setProblem(null);

    const result = await attempt(call);

    setBusy(null);

    if (result.ok) {
      setSaid(done);
      onChanged();
    } else {
      setProblem(problemText(result));
    }
  }

  const path = (delegate: DelegateView) => ({ bookingId, delegateId: delegate.id });

  return {
    busy,
    said,
    problem,
    added: (name: string) => {
      setSaid(t('added', { name }));
      onChanged();
    },
    money: (delegate: DelegateView, seesMoney: boolean) =>
      run(
        delegate,
        () =>
          familyControllerChangeDelegate({
            client: browserApi,
            path: path(delegate),
            headers: familyHeaders(token),
            body: { permissions: seesMoney ? ['MONEY'] : [] },
          }),
        '',
      ),
    remove: (delegate: DelegateView) =>
      run(
        delegate,
        () =>
          familyControllerRemoveDelegate({
            client: browserApi,
            path: path(delegate),
            headers: familyHeaders(token),
          }),
        t('removed', { name: delegate.name }),
      ),
  };
}

export type FamilyDelegatesProps = {
  booking: FamilyBooking;
  delegates: DelegateView[];
  token: string;
  onChanged: () => void;
};

/**
 * The people the host trusts with this page (P2a, decision 924): each opens it with a code to
 * their own mobile, sees the function, and sees the money only if the host ticks it. Removing
 * someone shuts them out on their next tap. The venue never sees this list (rule 4).
 */
export function FamilyDelegates({ booking, delegates, token, onChanged }: FamilyDelegatesProps) {
  const t = useTranslations('family.delegates');
  const [isAdding, setAdding] = useState(false);
  const changes = useDelegateChanges(booking.id, token, onChanged);
  const isFull = delegates.length >= MAX_DELEGATES;

  return (
    <section aria-labelledby="family-delegates" className={SECTION}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading className="text-lg font-semibold" id="family-delegates" level={2}>
            {t('title')}
          </Heading>
          <Paragraph className="text-muted" size="sm">
            {t('description')}
          </Paragraph>
        </div>
        {!isAdding && !isFull && (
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
      {delegates.length === 0 && !isAdding && (
        <Paragraph className="text-muted" size="sm">
          {t('none')}
        </Paragraph>
      )}
      {delegates.length > 0 && (
        <ul className="flex flex-col divide-y divide-separator">
          {delegates.map((delegate) => (
            <DelegateRow
              key={delegate.id}
              delegate={delegate}
              isBusy={changes.busy === delegate.id}
              onMoney={(seesMoney) => void changes.money(delegate, seesMoney)}
              onRemove={() => void changes.remove(delegate)}
            />
          ))}
        </ul>
      )}
      {changes.problem && <Problem message={changes.problem} />}
      <Announce message={changes.said} />
      {changes.said && (
        <Paragraph role="status" size="sm">
          {changes.said}
        </Paragraph>
      )}
      {isFull && (
        <Paragraph className="text-muted" size="sm">
          {t('limit')}
        </Paragraph>
      )}
      {isAdding && (
        <AddDelegate
          bookingId={booking.id}
          token={token}
          onAdded={(name) => {
            setAdding(false);
            changes.added(name);
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      )}
      {delegates.length > 0 && <FamilyShare booking={booking} />}
    </section>
  );
}
