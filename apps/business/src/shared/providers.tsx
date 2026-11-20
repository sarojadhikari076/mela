import { HeroUINativeProvider, type HeroUINativeConfig } from 'heroui-native';
import { type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

type ProvidersProps = {
  children: ReactNode;
};

/** HeroUI Native's console reminder of how its styles combine, which the team has read. */
const HEROUI_CONFIG: HeroUINativeConfig = { devInfo: { stylingPrinciples: false } };

/** What every screen sits inside, in the app and in its tests: gestures, then HeroUI Native. */
export function Providers({ children }: ProvidersProps) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider config={HEROUI_CONFIG}>{children}</HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}
