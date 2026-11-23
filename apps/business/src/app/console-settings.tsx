import { formatDate, heldValues, isDefault, SETTING_GROUPS } from '@mela/i18n';
import { ErrorState } from '@mela/native/ui/empty-state';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';

import { settingsQuery } from '../features/console/platform-queries';
import { useCurrentSession } from '../shared/session';

/** At most this many of a setting's values under its name; the rest are a tap away. */
const SHOWN = 3;

/**
 * Mela's own settings (decision 1032), the dashboard's groups as sections: each setting with what
 * it holds and who changed it last, an admin opening one to change it with a reason.
 */
export default function ConsoleSettingsRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const settings = useQuery(settingsQuery);
  const isAdmin = user?.platformRole === 'ADMIN';
  const byKey = new Map((settings.data?.items ?? []).map((setting) => [setting.key, setting]));

  return (
    <>
      <Stack.Screen options={{ title: 'Settings' }} />
      <SettingsPage>
        {settings.data === undefined ? (
          settings.isError ? (
            <ErrorState
              onRetry={() => {
                void settings.refetch();
              }}
              retry="Try again"
              title="The settings couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={8} />
          )
        ) : (
          SETTING_GROUPS.map(({ id, title, note, keys }) => (
            <Section footer={note} key={id} title={title}>
              <ListCard look="inset">
                {keys.map(({ key, title: name }) => {
                  const setting = byKey.get(key);
                  const held = setting === undefined ? [] : heldValues(key, setting.value);
                  const shown = held
                    .slice(0, SHOWN)
                    .map(({ label, value }) => `${label}: ${value}`)
                    .join(' · ');

                  return (
                    <ListRow
                      key={key}
                      onPress={
                        isAdmin && setting !== undefined
                          ? () => {
                              router.push({ pathname: '/console-setting', params: { key } });
                            }
                          : undefined
                      }
                      // What it holds, said as the default where it is; a setting left at a
                      // default holding nothing, such as fees, is "the default" alone.
                      subtitle={
                        shown === ''
                          ? 'The default'
                          : `${shown}${held.length > SHOWN ? ' …' : ''}${
                              setting !== undefined && isDefault(key, setting.value)
                                ? ' · the default'
                                : ''
                            }`
                      }
                      subtitleLines={2}
                      title={name}
                      valueDetail={
                        setting?.updatedAt == null ? undefined : formatDate(setting.updatedAt)
                      }
                    />
                  );
                })}
              </ListCard>
            </Section>
          ))
        )}
      </SettingsPage>
    </>
  );
}
