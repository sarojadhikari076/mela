import { attempt, platformSettingsControllerUpdate } from '@mela/api-client';
import type { PlatformSettingKey } from '@mela/contracts';
import { SETTING_GROUPS } from '@mela/i18n';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { CONSOLE_KEY } from '../features/console/console-queries';
import { settingsQuery } from '../features/console/platform-queries';
import { SettingForm } from '../features/console/setting-form';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';

/** One platform setting changed (decision 1032): a page sheet, as fees run to a field a currency. */
export default function ConsoleSettingRoute() {
  const { key } = useLocalSearchParams<{ key: PlatformSettingKey }>();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const settings = useQuery(settingsQuery);
  const setting = settings.data?.items.find((item) => item.key === key);
  const title =
    SETTING_GROUPS.flatMap(({ keys }) => keys).find((item) => item.key === key)?.title ?? key;

  return (
    <FormSheet title={title}>
      {setting && (
        <SettingForm
          onSave={async (value, reason) => {
            const result = await attempt(() =>
              platformSettingsControllerUpdate({
                client: api,
                path: { key },
                body: { value, reason },
              }),
            );

            if (!result.ok) {
              return sayProblem(result);
            }

            await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
            toast.show({ variant: 'success', label: `${title}: saved` });
            router.back();

            return null;
          }}
          settingKey={key}
          value={setting.value}
        />
      )}
    </FormSheet>
  );
}
