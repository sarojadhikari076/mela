import { Text } from '@mela/native/text';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { LiveState } from './use-live';

type LiveLineProps = { live: LiveState };

/** "Live", or why not: a screen that follows the organisation as it changes, while it's open. */
export function LiveLine({ live }: LiveLineProps) {
  const t = useTranslations('live');

  return (
    <View accessible className="flex-row items-center gap-2">
      <View
        className={
          live === 'live'
            ? 'size-2 rounded-full bg-success'
            : live === 'connecting'
              ? 'size-2 rounded-full bg-warning'
              : 'size-2 rounded-full bg-muted'
        }
      />
      <Text className="text-sm text-muted">{t(live)}</Text>
    </View>
  );
}
