import {
  ORGANIZATION_ROLE_LABELS,
  PLATFORM_ROLE_LABELS,
  type PlatformUserDetail,
} from '@mela/contracts';
import { formatCount, formatDate } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Notice as StateNotice } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { Button } from 'heroui-native';
import { View } from 'react-native';

import type { ConsoleAction } from './console-actions';
import { HistoryList } from './history-list';

export type PersonPageProps = {
  detail: PlatformUserDetail;
  isAdmin: boolean;
  /** The person looking, who can't change their own access or disable themselves. */
  isSelf: boolean;
  onOrganisation: (organizationId: string) => void;
  onAccess: () => void;
  onAction: (action: ConsoleAction) => void;
};

const METHOD_LABELS = { password: 'Password', google: 'Google', apple: 'Apple' } as const;

/** How they sign in, and how safely. */
function Account({ detail, isAdmin, isSelf, onAccess }: PersonPageProps) {
  const { user } = detail;

  return (
    <ListCard look="inset">
      <ListRow title="Joined" value={formatDate(user.createdAt)} />
      <ListRow
        title="Last signed in"
        value={user.lastSignInAt === null ? 'Never' : formatDate(user.lastSignInAt)}
        valueDetail={
          detail.activeSessions === 0
            ? undefined
            : `${formatCount(detail.activeSessions)} ${detail.activeSessions === 1 ? 'session' : 'sessions'} now`
        }
      />
      <ListRow
        title="Signs in with"
        value={
          user.signInMethods.length === 0
            ? '—'
            : user.signInMethods.map((method) => METHOD_LABELS[method]).join(', ')
        }
      />
      <ListRow title="Two-step" value={user.twoFactorEnabled ? 'On' : 'Off'} />
      <ListRow
        onPress={isAdmin && !isSelf ? onAccess : undefined}
        pressOpens="menu"
        title="Mela access"
        value={user.platformRole === null ? 'None' : PLATFORM_ROLE_LABELS[user.platformRole]}
      />
    </ListCard>
  );
}

/** What an admin can do to the account, the ones that can't be taken back in red. */
function Actions({ detail, isSelf, onAction }: PersonPageProps) {
  const { user } = detail;
  const isDisabled = user.disabledAt !== null;

  return (
    <View className="gap-3">
      <Button
        onPress={() => {
          onAction('userSignOut');
        }}
        variant="secondary"
      >
        Sign out everywhere
      </Button>
      {user.twoFactorEnabled && (
        <Button
          onPress={() => {
            onAction('userResetTwoStep');
          }}
          variant="secondary"
        >
          Reset two-step
        </Button>
      )}
      {!isSelf && (
        <Button
          onPress={() => {
            onAction(isDisabled ? 'userEnable' : 'userDisable');
          }}
          variant={isDisabled ? 'secondary' : 'danger-soft'}
        >
          {isDisabled ? 'Enable account' : 'Disable account'}
        </Button>
      )}
    </View>
  );
}

/**
 * One person in the console (decision 1031), the dashboard's on a phone: their account and how
 * they sign in, their organisations, what staff changed, and for an admin, their Mela access,
 * signing them out, resetting two-step, and disabling or enabling the account.
 */
export function PersonPage(props: PersonPageProps) {
  const { detail } = props;
  const { user } = detail;

  return (
    <SettingsPage>
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
          {user.name}
        </Text>
        <Text className="text-[13px] text-muted">{user.email}</Text>
      </View>
      {user.disabledAt !== null && (
        <StateNotice
          description={user.disabledReason === null ? undefined : `“${user.disabledReason}”`}
          icon="alert"
          title={`Disabled on ${formatDate(user.disabledAt)}`}
          tone="danger"
        />
      )}
      <Account {...props} />
      <Section title="Organisations">
        <ListCard look="inset">
          {detail.memberships.length === 0 ? (
            <ListRow title="In no organisation" />
          ) : (
            detail.memberships.map((membership) => (
              <ListRow
                key={membership.organizationId}
                onPress={() => {
                  props.onOrganisation(membership.organizationId);
                }}
                subtitle={`Joined ${formatDate(membership.joinedAt)}`}
                title={membership.organizationName}
                value={ORGANIZATION_ROLE_LABELS[membership.role]}
              />
            ))
          )}
        </ListCard>
      </Section>
      <Section title="History">
        <HistoryList entries={detail.history} />
      </Section>
      {props.isAdmin && <Actions {...props} />}
    </SettingsPage>
  );
}
