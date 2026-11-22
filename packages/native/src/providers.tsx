import { HeroUINativeProvider, type HeroUINativeConfig } from 'heroui-native';
import { useMemo, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { MotionProvider } from './ui/motion';

type ProvidersProps = {
  children: ReactNode;
  /**
   * Off in tests: Jest runs Reanimated's web code (decision 983), whose layout animations measure
   * a DOM that Jest doesn't have, so HeroUI Native's and Mela's own are switched off there as a
   * whole (decision 1015).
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
      <HeroUINativeProvider config={config}>
        <MotionProvider value={animations === 'on'}>{children}</MotionProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}
