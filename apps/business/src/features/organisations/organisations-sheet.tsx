import type { CurrentUser } from '@mela/contracts';
import { Sheet } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Chip, ListGroup, Separator, Spinner } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

export type OrganisationsSheetProps = {
  memberships: CurrentUser['memberships'];
  activeId: string | null;
  /** The organisation being switched to, while the API makes it the active one. */
  switchingTo: string | null;
  onSwitch: (organizationId: string) => void;
};

/**
 * The account's organisations, as the dashboard's switcher lists them: the one in use marked,
 * any other a row to switch to (decision 989).
 */
export function OrganisationsSheet({
  memberships,
  activeId,
  switchingTo,
  onSwitch,
}: OrganisationsSheetProps) {
  const t = useTranslations('organisations');

  return (
    <Sheet className="gap-3 p-6">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t('title')}
      </Text>
      <ListGroup>
        {memberships.map(({ id, name }, index) => {
          const isActive = id === activeId;

          return (
            <Fragment key={id}>
              {index > 0 && <Separator className="mx-4" />}
              <ListGroup.Item
                accessibilityLabel={isActive ? name : t('switchTo', { name })}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                disabled={isActive || switchingTo !== null}
                onPress={() => {
                  onSwitch(id);
                }}
              >
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle numberOfLines={1}>{name}</ListGroup.ItemTitle>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix>
                  {switchingTo === id ? (
                    <Spinner size="sm" />
                  ) : (
                    isActive && (
                      <View>
                        <Chip size="sm">{t('active')}</Chip>
                      </View>
                    )
                  )}
                </ListGroup.ItemSuffix>
              </ListGroup.Item>
            </Fragment>
          );
        })}
      </ListGroup>
    </Sheet>
  );
}
