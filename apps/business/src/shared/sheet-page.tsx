import { useIsOnline } from '@mela/native/device';
import { EmptyState } from '@mela/native/ui/empty-state';
import { FormSheet as NativeFormSheet } from '@mela/native/ui/form-sheet';
import { useIsFetching } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { SkeletonGroup } from 'heroui-native';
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

/** A short form's fitted sheet (decision 1015), closed with Mela Business's words. */
export function FormSheet({ title, children }: SheetPageProps) {
  const t = useTranslations('slot');
  const router = useRouter();

  return (
    <NativeFormSheet
      closeLabel={t('cancel')}
      onClose={() => {
        router.back();
      }}
      title={title}
    >
      {children}
    </NativeFormSheet>
  );
}

/**
 * What a sheet shows until what it edits is here (decision 1063), where it drew nothing and, with
 * no signal, stayed blank for ever: lines where its fields will be while anything is loading; with
 * nothing loading and no signal, that the phone is offline; otherwise, that what it was opened for
 * isn't here any more. Close is always in reach.
 */
export function SheetWaiting() {
  const t = useTranslations('offline');
  const isLoading = useIsFetching() > 0;
  const isOnline = useIsOnline();
  const router = useRouter();

  return (
    <>
      <SheetCancel />
      <View className="flex-1 px-5 pt-4">
        {isLoading ? (
          <SkeletonGroup className="gap-4" isLoading>
            <SkeletonGroup.Item className="h-12 rounded-xl" />
            <SkeletonGroup.Item className="h-12 rounded-xl" />
            <SkeletonGroup.Item className="h-24 rounded-xl" />
          </SkeletonGroup>
        ) : (
          <EmptyState
            action={{
              label: t('close'),
              onPress: () => {
                router.back();
              },
            }}
            description={isOnline ? undefined : t('sheet')}
            icon={isOnline ? 'search' : 'offline'}
            title={isOnline ? t('gone') : t('title')}
          />
        )}
      </View>
    </>
  );
}
