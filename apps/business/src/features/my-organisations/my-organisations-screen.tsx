import type { MyOrganization } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { OrganisationMark } from '../../shared/organisation-mark';

export type MyOrganisationsScreenProps = {
  /** Undefined while read. */
  organisations: readonly MyOrganization[] | undefined;
  activeId: string | null;
  onSwitch: (organisation: MyOrganization) => void;
  onLeave: (organisation: MyOrganization) => void;
  onCreate: () => void;
};

/**
 * Settings › Organisations (decision 1017), as the dashboard's Account › Organisations: every
 * organisation the account is on with its role, the one in use first and ticked; another opens a
 * menu to switch to it or leave it, which its only owner can't (the menu says why). Making a new
 * one comes last.
 */
export function MyOrganisationsScreen({
  organisations,
  activeId,
  onSwitch,
  onLeave,
  onCreate,
}: MyOrganisationsScreenProps) {
  const t = useTranslations('myOrganisations');
  const roles = useTranslations('roles');

  return (
    <SettingsPage>
      <View className="gap-2">
        {organisations === undefined ? (
          <RowsSkeleton rows={4} />
        ) : (
          <ListCard inset="leading" look="inset">
            {[...organisations]
              .sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId))
              .map((organisation) => {
                const isActive = organisation.id === activeId;
                return (
                  <ListRow
                    accessibilityLabel={t('actions', { name: organisation.name })}
                    key={organisation.id}
                    leading={<OrganisationMark isActive={isActive} name={organisation.name} />}
                    // The one in use opens only to leave it, which its only owner can't.
                    onPress={
                      isActive && organisation.isOnlyOwner
                        ? undefined
                        : () => {
                            (isActive ? onLeave : onSwitch)(organisation);
                          }
                    }
                    pressOpens="menu"
                    subtitle={roles(organisation.role)}
                    title={organisation.name}
                    trailing={
                      isActive ? (
                        <Icon name="check" size={17} tone="accent" weight="semibold" />
                      ) : undefined
                    }
                  />
                );
              })}
          </ListCard>
        )}
        <Text className="px-4 text-sm text-muted">{t('note')}</Text>
      </View>
      <ListCard inset="leading" look="inset">
        <ListRow leading={<IconTile name="add" />} onPress={onCreate} title={t('create')} />
      </ListCard>
    </SettingsPage>
  );
}
