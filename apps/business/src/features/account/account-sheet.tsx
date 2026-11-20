import { MAX_SIGNED_IN_ACCOUNTS } from '@mela/contracts';
import { Sheet } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Avatar, Button, ListGroup, Separator, Spinner } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { InitialsAvatar } from '../../shared/initials-avatar';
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
      <ListGroup>
        {others.map((account, index) => (
          <Fragment key={account.sessionToken}>
            {index > 0 && <Separator className="mx-4" />}
            <ListGroup.Item
              accessibilityLabel={t('switchTo', { name: account.name })}
              accessibilityRole="button"
              disabled={isBusy}
              onPress={() => {
                onSwitch(account.sessionToken);
              }}
            >
              <ListGroup.ItemPrefix>
                <InitialsAvatar name={account.name} size="sm" />
              </ListGroup.ItemPrefix>
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle numberOfLines={1}>{account.name}</ListGroup.ItemTitle>
                <ListGroup.ItemDescription numberOfLines={1}>
                  {account.email}
                </ListGroup.ItemDescription>
              </ListGroup.ItemContent>
              {switchingTo === account.sessionToken && (
                <ListGroup.ItemSuffix>
                  <Spinner size="sm" />
                </ListGroup.ItemSuffix>
              )}
            </ListGroup.Item>
          </Fragment>
        ))}
        {!isFull && (
          <>
            {others.length > 0 && <Separator className="mx-4" />}
            <ListGroup.Item accessibilityRole="button" disabled={isBusy} onPress={onAdd}>
              <ListGroup.ItemPrefix>
                <Avatar alt="" color="default" size="sm" variant="soft">
                  <Avatar.Fallback>+</Avatar.Fallback>
                </Avatar>
              </ListGroup.ItemPrefix>
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle>{t('add')}</ListGroup.ItemTitle>
              </ListGroup.ItemContent>
            </ListGroup.Item>
          </>
        )}
      </ListGroup>
      {isFull && (
        <Text className="px-1 text-sm text-muted">
          {t('full', { count: MAX_SIGNED_IN_ACCOUNTS })}
        </Text>
      )}
    </View>
  );
}

/**
 * The account menu, as a sheet from the initials on home (decision 991): who is signed in, the
 * other accounts on this phone to switch to, adding another up to eight, settings, and signing
 * out of this account or of them all, as the dashboard's account menu has them (decision 893).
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
    <Sheet className="gap-6 px-5 pt-8 pb-4">
      <View
        accessibilityLabel={t('inUse', { name: current.name, email: current.email })}
        accessible
        className="flex-row items-center gap-3"
      >
        <InitialsAvatar name={current.name} size="lg" />
        <View className="flex-1 gap-0.5">
          <Text className="text-lg font-semibold text-foreground" numberOfLines={1}>
            {current.name}
          </Text>
          <Text className="text-sm text-muted" numberOfLines={1}>
            {current.email}
          </Text>
        </View>
      </View>

      <OtherAccounts
        isBusy={isBusy}
        onAdd={onAdd}
        onSwitch={onSwitch}
        others={others}
        switchingTo={switchingTo}
      />

      <ListGroup>
        <ListGroup.Item accessibilityRole="button" disabled={isBusy} onPress={onOpenSettings}>
          <ListGroup.ItemContent>
            <ListGroup.ItemTitle>{t('settings')}</ListGroup.ItemTitle>
          </ListGroup.ItemContent>
          <ListGroup.ItemSuffix />
        </ListGroup.Item>
      </ListGroup>

      <View className="gap-1">
        {others.length > 0 ? (
          <>
            <Button isDisabled={isBusy} onPress={onSignOutOfThis} variant="tertiary">
              {t('signOutOfThis')}
            </Button>
            <Button isDisabled={isBusy} onPress={onSignOutOfAll} variant="tertiary">
              {t('signOutOfAll')}
            </Button>
          </>
        ) : (
          <Button isDisabled={isBusy} onPress={onSignOutOfAll} variant="tertiary">
            {t('signOut')}
          </Button>
        )}
      </View>
    </Sheet>
  );
}
