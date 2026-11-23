import { SCROLLS_BELOW_HEADER, Screen } from '@mela/native/screen';
import { Reveal } from '@mela/native/ui/reveal';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

type SettingsPageProps = { children: ReactNode };

/**
 * A page of Settings, as iOS's Settings pushes one (decision 1015): its groups inset on cards, 24
 * apart, under the bar's title, scrolling clear of the keyboard for a field.
 */
export function SettingsPage({ children }: SettingsPageProps) {
  return (
    <Screen edges={SCROLLS_BELOW_HEADER}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="px-5 pb-3 pt-4"
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Reveal className="gap-6">{children}</Reveal>
      </ScrollView>
    </Screen>
  );
}
