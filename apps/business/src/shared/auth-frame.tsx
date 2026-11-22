import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Reveal } from '@mela/native/ui/reveal';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import type { Edge } from 'react-native-safe-area-context';

type AuthFrameProps = {
  /** Over the title: Mela's mark, or the step's icon on a tile. */
  mark: ReactNode;
  title: string;
  /** One line under the title on what to do, where the screen has one. */
  lead?: string;
  /** Every edge on a screen of its own; `BELOW_HEADER` under a navigation bar. */
  edges?: readonly Edge[];
  /** The title and lead are news, such as an email on its way, read out as they change. */
  isNews?: boolean;
  children: ReactNode;
};

/**
 * The frame of a screen outside the app (decision 1015): signing in, a new password, an
 * invitation, the steps between. Its mark, title and one-line lead centred over the form, 32 points above its fields
 * and 24 between those and its button, the whole of it centred in the screen and scrolling clear
 * of the keyboard, so a phone of any height keeps its button in reach. Padding on Android too:
 * an Expo 58 app draws edge to edge, so the window no longer shrinks for the keyboard and the
 * fields would sit under it (decision 989).
 */
export function AuthFrame({ mark, title, lead, edges, isNews = false, children }: AuthFrameProps) {
  return (
    <Screen edges={edges}>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          contentContainerClassName="grow justify-center px-5 py-10"
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Reveal className="gap-8">
            <View
              accessibilityLiveRegion={isNews ? 'polite' : 'none'}
              className="items-center gap-5"
            >
              {mark}
              <View className="items-center gap-2">
                <Text
                  accessibilityRole="header"
                  className="text-center text-[34px] font-bold leading-[42px] text-foreground"
                >
                  {title}
                </Text>
                {lead !== undefined && (
                  <Text className="text-center text-base text-muted">{lead}</Text>
                )}
              </View>
            </View>
            <View className="gap-6">{children}</View>
          </Reveal>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
