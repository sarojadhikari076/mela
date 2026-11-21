import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { SheetCancel } from './sheet-cancel';

type SheetPageProps = { title: string; children: ReactNode };

/**
 * A page sheet's frame (decision 996): its title and Cancel in the system's bar, and a page that
 * scrolls clear of the keyboard, keeping a tap on a button while a field has it.
 */
export function SheetPage({ title, children }: SheetPageProps) {
  return (
    <>
      <Stack.Screen options={{ title }} />
      <SheetCancel />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-6 p-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </>
  );
}
