import { appPathSchema } from '@mela/contracts';
import { Screen } from '@mela/native/screen';
import { RowsSkeleton, StatsSkeleton } from '@mela/native/ui/skeletons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';

import { useSwitchOrganisation } from '../shared/organisations';

/**
 * A team email's link into a venue page (decision 1002), as the dashboard's `/switch` answers it:
 * the email's organisation becomes the one in use, then its page opens. One the account isn't on
 * says so, in the switch's own message, and opens the venue's day instead.
 */
export default function SwitchRoute() {
  const { org, to } = useLocalSearchParams<{ org?: string; to?: string }>();
  const router = useRouter();
  const switchTo = useSwitchOrganisation();
  const go = useEffectEvent(async () => {
    const page = appPathSchema.safeParse(to).data ?? '/';
    const isSwitched = await switchTo
      .mutateAsync(org ?? '')
      .then(() => true)
      .catch(() => false);

    router.replace((isSwitched ? page : '/') as Href);
  });

  useEffect(() => {
    void go();
  }, []);

  // The shape of the page it's opening, as a tab's first load shows it, rather than a spinner.
  return (
    <Screen>
      <View className="gap-6 px-5 pt-16">
        <StatsSkeleton />
        <RowsSkeleton rows={4} />
      </View>
    </Screen>
  );
}
