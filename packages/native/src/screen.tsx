import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

/**
 * `SafeAreaView` isn't one of React Native's own components, so Uniwind ignores its `className`
 * until told otherwise. Without this, `flex-1` never reaches it, the screen shrinks to its padding,
 * and centred content falls off the top (found on the first Android run, decision 989).
 */
const StyledSafeAreaView = withUniwind(SafeAreaView);

type ScreenProps = { children: ReactNode };

/** Every screen's outer frame: the whole screen, clear of the notch and the home bar, on the theme. */
export function Screen({ children }: ScreenProps) {
  return <StyledSafeAreaView className="flex-1 bg-background">{children}</StyledSafeAreaView>;
}
