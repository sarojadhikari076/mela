import { Sheet } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Stack, useRouter } from 'expo-router';
import { CloseButton } from 'heroui-native';
import { useRef, type ReactNode } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useTranslations } from 'use-intl';

import { SheetCancel } from './sheet-cancel';
import { SheetToTopContext } from './sheet-to-top';

type SheetPageProps = { title: string; children: ReactNode };

/**
 * A page sheet's frame (decision 996), for a form longer than a phone's half: its title and
 * Cancel in the system's bar, and a page that scrolls clear of the keyboard, keeping a tap on a
 * button while a field has it, and putting the keyboard away as it's dragged.
 */
export function SheetPage({ title, children }: SheetPageProps) {
  const scroll = useRef<ScrollViewInstance>(null);
  const toTop = () => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  return (
    <SheetToTopContext value={toTop}>
      <Stack.Screen options={{ title }} />
      <SheetCancel />
      <ScrollView
        ref={scroll}
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-5 px-5 pb-3 pt-4"
        contentInsetAdjustmentBehavior="automatic"
        // A drag puts the keyboard away, as the number pads have no Return key to.
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </SheetToTopContext>
  );
}

/**
 * A short form's sheet (decision 1015): as tall as what it holds, as iOS sizes a sheet to its
 * content (`fitToContents` in the root layout), rather than a whole page for a field or two. Its
 * title and a close button sit at its top, since Android's sheets draw no bar of their own.
 */
export function FormSheet({ title, children }: SheetPageProps) {
  const t = useTranslations('slot');
  const router = useRouter();

  return (
    <Sheet className="gap-5 px-5 pb-5 pt-6">
      <View className="flex-row items-center gap-3">
        <Text
          accessibilityRole="header"
          className="flex-1 text-lg font-semibold text-foreground"
          numberOfLines={1}
        >
          {title}
        </Text>
        <CloseButton
          accessibilityLabel={t('cancel')}
          onPress={() => {
            router.back();
          }}
        />
      </View>
      {children}
    </Sheet>
  );
}
