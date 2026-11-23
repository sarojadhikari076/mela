import { DELEGATE_PERMISSIONS, type DelegatePermission } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Switch } from 'heroui-native';
import { useTranslations } from 'use-intl';

const ICONS: Record<DelegatePermission, IconName> = {
  MONEY: 'money',
  GUESTS: 'guests',
  GIFT_TABLE: 'gift',
  GIFTS: 'list',
};

type DelegatePermissionsProps = {
  value: readonly DelegatePermission[];
  onChange: (permissions: DelegatePermission[]) => void;
  isDisabled?: boolean;
};

/**
 * What someone the host trusts may do beyond seeing the function (decision 924): a switch a
 * permission, in the order `DELEGATE_PERMISSIONS` lists them, so a permission a later slice adds
 * appears here with only its words to write (`family.delegates.permission`).
 */
export function DelegatePermissions({
  value,
  onChange,
  isDisabled = false,
}: DelegatePermissionsProps) {
  const t = useTranslations('family.delegates.permission');

  return (
    <ListCard inset="leading" look="inset">
      {DELEGATE_PERMISSIONS.map((permission) => (
        <ListRow
          key={permission}
          leading={<IconTile name={ICONS[permission]} />}
          title={t(permission)}
          titleLines={2}
          trailing={
            <Switch
              accessibilityLabel={t(permission)}
              isDisabled={isDisabled}
              isSelected={value.includes(permission)}
              onSelectedChange={(on) => {
                onChange(
                  DELEGATE_PERMISSIONS.filter((each) =>
                    each === permission ? on : value.includes(each),
                  ),
                );
              }}
            />
          }
        />
      ))}
    </ListCard>
  );
}
