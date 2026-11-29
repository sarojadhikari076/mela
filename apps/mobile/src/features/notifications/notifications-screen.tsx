import { BUYER_PUSH_KINDS, type BuyerPushKind } from '@mela/contracts';
import type { PushPermission } from '@mela/native/push';
import type { IconName } from '@mela/native/ui/icon';
import { PushSwitches } from '@mela/native/ui/push-switches';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

import { PageScroll } from '../../shared/page-frame';

/** Each push's mark: what it's about, as its screen in Mela leads it. */
const PUSH_ICONS = {
  TICKETS_READY: 'ticket',
  EVENT_TOMORROW: 'calendar',
  EVENT_CHANGED: 'history',
  HOUSEHOLD_ANSWERED: 'guests',
  BLESSING_WAITING: 'gift',
  PROBLEM_REPLY: 'message',
  PLAN_DUE: 'list',
  INVITATION: 'mail',
} as const satisfies Record<BuyerPushKind, IconName>;

/** A family's pushes go to its host alone, so an account with no function isn't offered them. */
const FAMILY_PUSHES: readonly BuyerPushKind[] = [
  'HOUSEHOLD_ANSWERED',
  'BLESSING_WAITING',
  'PLAN_DUE',
];

export type NotificationsScreenProps = {
  permission: PushPermission | undefined;
  canTakePushes: boolean;
  /** Whether the account reaches a family's function, whose pushes it is then offered. */
  hasFunctions: boolean;
  pushes: Partial<Record<BuyerPushKind, boolean>> | undefined;
  onAsk: () => void;
  onOpenPhoneSettings: () => void;
  onChange: (kind: BuyerPushKind, on: boolean) => void;
};

/**
 * Account › Notifications in Mela (doc 23's Push; decision 1050): the phone's permission, then a
 * switch for each push the account is sent. The switches are the account's, so they follow it to
 * every phone; a push never shows a code, an amount, a number or an address.
 */
export function NotificationsScreen({ hasFunctions, pushes, ...props }: NotificationsScreenProps) {
  const t = useTranslations('notifications');
  const kinds = BUYER_PUSH_KINDS.filter((kind) => hasFunctions || !FAMILY_PUSHES.includes(kind));

  return (
    <PageScroll>
      <Section footer={t('note')} title={t('pushesTitle')}>
        <PushSwitches
          {...props}
          switches={kinds.map((kind) => ({
            kind,
            icon: PUSH_ICONS[kind],
            label: t(`kinds.${kind}.label`),
            note: t(`kinds.${kind}.note`),
          }))}
          values={pushes}
          words={{
            unavailable: t('unavailable'),
            off: t('off'),
            turnOn: t('turnOn'),
            openSettings: t('openSettings'),
          }}
        />
      </Section>
    </PageScroll>
  );
}
