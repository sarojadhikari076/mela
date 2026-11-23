import type { CurrencyCode, PayoutAccount, PayoutStatus } from '@mela/contracts';
import { ErrorState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow, type RowTone } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Button } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';

export type PaymentsScreenProps = {
  /** Undefined while read. */
  payouts: PayoutAccount | undefined;
  currency: CurrencyCode;
  /** The owner, who alone connects Stripe (doc 03: Stripe asks for their legal identity). */
  canEdit: boolean;
  /** Rupees are paid out by Mela after its own check (decision 464), finished on the web for now. */
  collectsRupees: boolean;
  failed: boolean;
  onRetry: () => void;
  isOpening: boolean;
  problem: string | null;
  onConnect: () => void;
  /** Mela's own identity and bank check, for rupee payouts (decision 1027): where it stands. */
  check: { label: string; description: string; tone: RowTone } | undefined;
  onOpenCheck: () => void;
};

const TONES = {
  NOT_CONNECTED: 'muted',
  ACTION_NEEDED: 'warning',
  IN_REVIEW: 'warning',
  ACTIVE: 'success',
  DISCONNECTED: 'danger',
} as const satisfies Record<PayoutStatus, RowTone>;

/** The words on Stripe's button, by where things stand, or none where nothing is to be done. */
function actionOf(
  { status, detailsDue }: PayoutAccount,
  t: ReturnType<typeof useTranslations<'orgPayouts'>>,
) {
  switch (status) {
    case 'NOT_CONNECTED':
    case 'ACTION_NEEDED':
    case 'DISCONNECTED':
      return t(`status.${status}.action`);
    case 'ACTIVE':
      return detailsDue ? t('updateDetails') : null;
    case 'IN_REVIEW':
      return null;
  }
}

type NotesArgs = { canEdit: boolean; currency: string };

/** What the account's state means, then anything owed, missing or kept to the owner, in order. */
function notesOf(
  { status, isOffered, isAvailable, detailsDue }: PayoutAccount,
  { canEdit, currency }: NotesArgs,
  t: ReturnType<typeof useTranslations<'orgPayouts'>>,
): string[] {
  return [
    isOffered ? t(`status.${status}.description`) : t('notOffered', { currency }),
    status === 'ACTIVE' && detailsDue ? t('detailsSoon') : null,
    !isAvailable && status !== 'ACTIVE' ? t('notSetUp') : null,
    canEdit ? null : t('ownerOnly'),
  ].filter((note) => note !== null);
}

type StripeCardProps = Omit<
  PaymentsScreenProps,
  'payouts' | 'failed' | 'onRetry' | 'collectsRupees'
> & {
  payouts: PayoutAccount;
};

/** Stripe's account: where it stands, what it means, and the one thing to do next, if any. */
function StripeCard({
  payouts,
  currency,
  canEdit,
  isOpening,
  problem,
  onConnect,
}: StripeCardProps) {
  const t = useTranslations('orgPayouts');
  const names = useTranslations('currencies');
  const action = actionOf(payouts, t);
  const notes = notesOf(payouts, { canEdit, currency: names(currency) }, t);

  return (
    <Section footer={notes.join(' ')} title={t('title')}>
      {problem !== null && <Notice status="danger" title={problem} />}
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={
            <IconTile name="card" tone={payouts.status === 'ACTIVE' ? 'success' : 'neutral'} />
          }
          subtitle={t(`status.${payouts.status}.label`)}
          subtitleTone={TONES[payouts.status]}
          title="Stripe"
        />
      </ListCard>
      {canEdit && payouts.isAvailable && payouts.isOffered && action !== null && (
        <Button isDisabled={isOpening} onPress={onConnect}>
          <Icon name="link" size={17} tone="accent-foreground" />
          <Button.Label>{isOpening ? t('opening') : action}</Button.Label>
        </Button>
      )}
    </Section>
  );
}

/**
 * Settings › Organisation › Payments (decision 1025), the dashboard's on a phone: how ticket money
 * reaches the organiser. Stripe's onboarding opens in the phone's own in-app browser, and the
 * account is read again as it closes, as coming back from Stripe proves nothing by itself.
 */
export function PaymentsScreen(props: PaymentsScreenProps) {
  const t = useTranslations('orgPayouts');

  if (props.payouts === undefined) {
    return (
      <SettingsPage>
        {props.failed ? (
          <ErrorState onRetry={props.onRetry} retry={t('retry')} title={t('unreachable')} />
        ) : (
          <RowsSkeleton rows={2} />
        )}
      </SettingsPage>
    );
  }

  return (
    <SettingsPage>
      {props.collectsRupees && (
        <Section footer={props.check?.description} title={t('checkTitle')}>
          <ListCard inset="leading" look="inset">
            <ListRow
              leading={<IconTile name="shield" />}
              onPress={props.onOpenCheck}
              subtitle={props.check?.label}
              subtitleTone={props.check?.tone}
              title={t('checkRow')}
            />
          </ListCard>
        </Section>
      )}
      {(props.payouts.isOffered || !props.collectsRupees) && (
        <StripeCard {...props} payouts={props.payouts} />
      )}
    </SettingsPage>
  );
}
