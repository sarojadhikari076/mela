import type { CurrentUser } from '@mela/contracts';
import { Sheet } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Spinner } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { OrganisationMark } from '../../shared/organisation-mark';

export type OrganisationsSheetProps = {
  memberships: CurrentUser['memberships'];
  activeId: string | null;
  /** The organisation being switched to, while the API makes it the active one. */
  switchingTo: string | null;
  onSwitch: (organizationId: string) => void;
};

/**
 * The account's organisations, as the dashboard's switcher lists them (decision 989): each with
 * its initials, the one in use ticked as iOS ticks a choice, any other a row to switch to.
 */
export function OrganisationsSheet({
  memberships,
  activeId,
  switchingTo,
  onSwitch,
}: OrganisationsSheetProps) {
  const t = useTranslations('organisations');

  return (
    <Sheet className="gap-4 px-5 pb-5 pt-7">
      <Text accessibilityRole="header" className="px-1 text-lg font-semibold text-foreground">
        {t('title')}
      </Text>
      <ListCard inset="leading" look="inset">
        {memberships.map(({ id, name }) => {
          const isActive = id === activeId;

          return (
            <ListRow
              accessibilityLabel={isActive ? name : t('switchTo', { name })}
              isDisabled={!isActive && switchingTo !== null}
              isSelected={isActive}
              key={id}
              leading={<OrganisationMark isActive={isActive} name={name} />}
              onPress={() => {
                if (!isActive) {
                  onSwitch(id);
                }
              }}
              title={name}
              trailing={
                switchingTo === id ? (
                  <Spinner size="sm" />
                ) : isActive ? (
                  <Icon name="check" size={17} tone="accent" weight="semibold" />
                ) : undefined
              }
            />
          );
        })}
      </ListCard>
    </Sheet>
  );
}
