import { HeroUINativeProvider, type HeroUINativeConfig } from 'heroui-native';
import { useMemo, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

type ProvidersProps = {
  children: ReactNode;
  /**
   * Off in tests: Jest runs Reanimated's web code (decision 983), whose layout animations measure
   * a DOM that Jest doesn't have, so HeroUI Native's are switched off there as a whole.
   */
  animations?: 'on' | 'off';
};

/** What every screen sits inside, in the app and in its tests: gestures, then HeroUI Native. */
export function Providers({ children, animations = 'on' }: ProvidersProps) {
  const config = useMemo<HeroUINativeConfig>(
    () => ({
      // HeroUI Native's console reminder of how its styles combine, which the team has read.
      devInfo: { stylingPrinciples: false },
      ...(animations === 'off' && { animation: 'disable-all' }),
    }),
    [animations],
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider config={config}>{children}</HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}
