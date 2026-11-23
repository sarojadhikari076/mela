import { CloseButton } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Sheet } from '../screen';
import { Text } from '../text';

type FormSheetProps = {
  title: string;
  /** The close button's name for VoiceOver and TalkBack, in the app's words. */
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * A short form's sheet (decision 1015): as tall as what it holds, as iOS sizes a sheet to its
 * content (`fitToContents` in an app's root layout), rather than a whole page for a field or two.
 * Its title and a close button sit at its top, since Android's sheets draw no bar of their own.
 */
export function FormSheet({ title, closeLabel, onClose, children }: FormSheetProps) {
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
        <CloseButton accessibilityLabel={closeLabel} onPress={onClose} />
      </View>
      {children}
    </Sheet>
  );
}
