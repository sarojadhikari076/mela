import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { SheetCancel } from './sheet-cancel';

type SheetPageProps = { title: string; children: ReactNode };

/**
 * A page sheet's frame (decision 996): its title and Cancel in the system's bar, and a page that
 * scrolls clear of the keyboard, keeping a tap on a button while a field has it, and putting the
 * keyboard away as it's dragged.
 */
export function SheetPage({ title, children }: SheetPageProps) {
  return (
    <>
      <Stack.Screen options={{ title }} />
      <SheetCancel />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-6 px-5 pb-10 pt-4"
        contentInsetAdjustmentBehavior="automatic"
        // A drag puts the keyboard away, as the number pads have no Return key to.
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </>
  );
}
