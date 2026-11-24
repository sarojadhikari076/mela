import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { SCROLLS_BELOW_HEADER, Screen } from '../screen';

import { Reveal } from './reveal';

type SettingsPageProps = { children: ReactNode };

/**
 * A page of Settings, as iOS's Settings pushes one (decision 1015): its groups inset on cards, 20
 * apart (decision 1080), under the bar's title, scrolling clear of the keyboard for a field.
 */
export function SettingsPage({ children }: SettingsPageProps) {
  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="grow px-5 pb-3 pt-3"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Reveal className="grow gap-5">{children}</Reveal>
      </ScrollView>
    </Screen>
  );
}
