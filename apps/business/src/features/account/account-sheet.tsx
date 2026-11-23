import { MAX_SIGNED_IN_ACCOUNTS } from '@mela/contracts';
import { Sheet } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Spinner } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { SignedInAccount } from '../../shared/session';

type Person = Pick<SignedInAccount, 'name' | 'email'>;

export type AccountSheetProps = {
  /** The account in use. */
  current: Person;
  /** The other accounts signed in on this phone; undefined until the API has listed them. */
  others: SignedInAccount[] | undefined;
  /** The session being switched to, while the API opens it. */
  switchingTo: string | null;
  isSigningOut: boolean;
  onSwitch: (sessionToken: string) => void;
  onAdd: () => void;
  onOpenSettings: () => void;
  onSignOutOfThis: () => void;
  onSignOutOfAll: () => void;
};

type CurrentProps = { current: Person };

/** Who is signed in, as the sheet's heading: their initials large, their name, their address. */
function Current({ current }: CurrentProps) {
  const t = useTranslations('account');

  return (
    <View
      accessibilityLabel={t('inUse', { name: current.name, email: current.email })}
      accessible
      className="flex-row items-center gap-3 px-1 pb-1"
    >
      <InitialsAvatar name={current.name} size="md" />
      <View className="flex-1 gap-0.5">
        <Text className="text-lg font-semibold text-foreground" numberOfLines={1}>
          {current.name}
        </Text>
        <Text className="text-sm text-muted" numberOfLines={1}>
          {current.email}
        </Text>
      </View>
    </View>
  );
}

type OtherAccountsProps = Pick<AccountSheetProps, 'switchingTo' | 'onSwitch' | 'onAdd'> & {
  others: SignedInAccount[];
  isBusy: boolean;
};

/** The other accounts on this phone, each a row to switch to, then a way to add one more. */
function OtherAccounts({ others, switchingTo, isBusy, onSwitch, onAdd }: OtherAccountsProps) {
  const t = useTranslations('account');
  const isFull = others.length + 1 >= MAX_SIGNED_IN_ACCOUNTS;

  return (
    <View className="gap-2">
      <ListCard inset="leading" look="inset">
        {others.map((account) => (
          <ListRow
            accessibilityLabel={t('switchTo', { name: account.name })}
            isDisabled={isBusy}
            key={account.sessionToken}
            leading={<InitialsAvatar name={account.name} size="sm" />}
            onPress={() => {
              onSwitch(account.sessionToken);
            }}
            pressOpens="action"
            subtitle={account.email}
            title={account.name}
            trailing={switchingTo === account.sessionToken ? <Spinner size="sm" /> : undefined}
          />
        ))}
        {!isFull && (
          <ListRow
            isDisabled={isBusy}
            key="add"
            leading={<IconTile name="addPerson" />}
            onPress={onAdd}
            title={t('add')}
          />
        )}
      </ListCard>
      {isFull && (
        <Text className="px-1 text-sm text-muted">
          {t('full', { count: MAX_SIGNED_IN_ACCOUNTS })}
        </Text>
      )}
    </View>
  );
}

type SignOutProps = Pick<AccountSheetProps, 'onSignOutOfThis' | 'onSignOutOfAll'> & {
  hasOthers: boolean;
  isBusy: boolean;
};

/**
 * Signing out, in the danger colour as iOS writes an action that ends something: of this
 * account or of them all once the phone holds more than one, else simply signing out.
 */
function SignOut({ hasOthers, isBusy, onSignOutOfThis, onSignOutOfAll }: SignOutProps) {
  const t = useTranslations('account');
  const mark = hasOthers ? undefined : <IconTile name="signOut" tone="danger" />;

  return (
    <ListCard inset={hasOthers ? 'text' : 'leading'} look="inset">
      {hasOthers && (
        <ListRow
          isDestructive
          isDisabled={isBusy}
          key="this"
          leading={mark}
          onPress={onSignOutOfThis}
          title={t('signOutOfThis')}
        />
      )}
      <ListRow
        isDestructive
        isDisabled={isBusy}
        key="all"
        leading={mark}
        onPress={onSignOutOfAll}
        title={hasOthers ? t('signOutOfAll') : t('signOut')}
      />
    </ListCard>
  );
}

/**
 * The account menu, as a sheet from the initials on home (decision 991): who is signed in, the
 * other accounts on this phone to switch to, adding another up to eight, settings, and signing
 * out of this account or of them all, as the dashboard's account menu has them (decision 893).
 * Laid out as the organisations sheet is (decision 1015): rows on cards, each led by its mark.
 */
export function AccountSheet({
  current,
  others = [],
  switchingTo,
  isSigningOut,
  onSwitch,
  onAdd,
  onOpenSettings,
  onSignOutOfThis,
  onSignOutOfAll,
}: AccountSheetProps) {
  const t = useTranslations('account');
  const isBusy = switchingTo !== null || isSigningOut;

  return (
    <Sheet className="gap-3 px-5 pb-5 pt-7">
      <Current current={current} />
      <OtherAccounts
        isBusy={isBusy}
        onAdd={onAdd}
        onSwitch={onSwitch}
        others={others}
        switchingTo={switchingTo}
      />
      <ListCard inset="leading" look="inset">
        <ListRow
          isDisabled={isBusy}
          leading={<IconTile name="settings" />}
          onPress={onOpenSettings}
          title={t('settings')}
        />
      </ListCard>
      <SignOut
        hasOthers={others.length > 0}
        isBusy={isBusy}
        onSignOutOfAll={onSignOutOfAll}
        onSignOutOfThis={onSignOutOfThis}
      />
    </Sheet>
  );
}
