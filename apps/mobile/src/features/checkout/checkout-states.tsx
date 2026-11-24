import type { CheckoutView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { QuickActions } from '@mela/native/ui/quick-actions';
import { ScreenTitle } from '@mela/native/ui/screen-title';
import { FormSkeleton } from '@mela/native/ui/skeletons';
import { Button, Spinner } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { EventLine } from './checkout-parts';

type DoneProps = {
  checkout: CheckoutView;
  onTickets: () => void;
  onCalendar: () => void;
  onShare: () => void;
};

/**
 * Bought (decision 1039): said plainly, with the event, how many tickets and where they went, and
 * the ticket itself one tap away, as DICE and Wallet put the pass first. The calendar and sharing
 * sit under it, as on the order's own page.
 */
export function CheckoutDone({ checkout, onTickets, onCalendar, onShare }: DoneProps) {
  const t = useTranslations('checkout');
  const count = checkout.lines.reduce((sum, { quantity }) => sum + quantity, 0);
  const to = checkout.email || checkout.phone;

  return (
    <View className="flex-1 justify-center gap-8 px-5">
      <View className="items-center gap-4">
        <IconTile name="checkCircle" size="lg" tone="success" />
        <View className="items-center gap-2">
          <ScreenTitle className="text-center" variant="title">
            {t('doneTitle')}
          </ScreenTitle>
          <Text className="text-center text-base text-muted">
            {to === '' ? t('doneCount', { count }) : t('doneSent', { count, to })}
          </Text>
        </View>
      </View>
      <View className="rounded-3xl bg-surface p-4" style={{ borderCurve: 'continuous' }}>
        <EventLine checkout={checkout} />
      </View>
      <View className="gap-3">
        <Button onPress={onTickets} size="lg">
          {t('showTickets')}
        </Button>
        <QuickActions
          actions={[
            { id: 'calendar', icon: 'calendar', label: t('calendar'), onPress: onCalendar },
            { id: 'share', icon: 'share', label: t('share'), onPress: onShare },
          ]}
        />
      </View>
    </View>
  );
}

/** Paid, while the API makes the order: a buyer is never told to pay twice. */
export function Confirming() {
  const t = useTranslations('checkout');

  return (
    <View className="flex-1 items-center justify-center gap-4 px-8">
      <Spinner size="lg" />
      <Text className="text-center text-lg font-semibold text-foreground">{t('confirming')}</Text>
      <Text className="text-center text-base text-muted">{t('confirmingBody')}</Text>
    </View>
  );
}

type StillCheckingProps = { onCheckAgain: () => void };

/**
 * Paid on the phone and the order not here yet (decision 1063): what happens next, and a way to
 * ask again, but never the form and its Pay button, for money that may already have moved.
 */
export function StillChecking({ onCheckAgain }: StillCheckingProps) {
  const t = useTranslations('checkout');

  return (
    <View className="flex-1 justify-center gap-6 px-5">
      <EmptyState description={t('stillChecking')} icon="clock" title={t('checkingTitle')} />
      <Button onPress={onCheckAgain} variant="secondary">
        {t('checkAgain')}
      </Button>
    </View>
  );
}

type EndedProps = {
  canHoldAgain: boolean;
  isBusy: boolean;
  onHoldAgain: () => void;
  onChange: () => void;
};

/** The hold ran out (doc 07): the tickets went back, and the same ones are a tap from held again. */
export function HoldEnded({ canHoldAgain, isBusy, onHoldAgain, onChange }: EndedProps) {
  const t = useTranslations('checkout');

  return (
    <View className="flex-1 justify-center gap-6 px-5">
      <EmptyState description={t('endedBody')} icon="hold" title={t('endedTitle')} />
      <View className="gap-2">
        {canHoldAgain && (
          <Button isDisabled={isBusy} onPress={onHoldAgain} size="lg">
            {t('holdAgain')}
          </Button>
        )}
        <Button onPress={onChange} size="lg" variant={canHoldAgain ? 'ghost' : 'primary'}>
          {t('changeTickets')}
        </Button>
      </View>
    </View>
  );
}

type ClosedProps = { kind: 'missing' | 'refunded' | 'closed'; onBack: () => void };

/** A checkout this phone can't go on with: not its own, ended another way, or refunded. */
export function CheckoutClosed({ kind, onBack }: ClosedProps) {
  const t = useTranslations('checkout');

  return (
    <View className="flex-1 justify-center gap-6 px-5">
      <EmptyState description={t(`${kind}Body`)} icon="ticket" title={t(`${kind}Title`)} />
      <Button onPress={onBack} size="lg" variant="secondary">
        {t('backToEvent')}
      </Button>
    </View>
  );
}

type LoadingProps = { isError: boolean; onRetry: () => void };

export function CheckoutLoading({ isError, onRetry }: LoadingProps) {
  const t = useTranslations('checkout');
  const words = useTranslations('common');

  return (
    <View className={isError ? 'flex-1 justify-center px-5' : 'flex-1 px-5 pt-3'}>
      {isError ? (
        <ErrorState onRetry={onRetry} retry={words('retry')} title={t('unreachable')} />
      ) : (
        <FormSkeleton groups={[2, 4]} />
      )}
    </View>
  );
}
