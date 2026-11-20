import type { ReactNode } from 'react';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

/**
 * `SafeAreaView` isn't one of React Native's own components, so Uniwind ignores its `className`
 * until told otherwise. Without this, `flex-1` never reaches it, the screen shrinks to its padding,
 * and centred content falls off the top (found on the first Android run, decision 989).
 */
const StyledSafeAreaView = withUniwind(SafeAreaView);

const EVERY_EDGE: readonly Edge[] = ['top', 'right', 'bottom', 'left'];

/**
 * Below a navigation header, which already clears the status bar. iOS counts the header as unsafe
 * too, so guarding the top there would leave its height empty twice (decision 990).
 */
export const BELOW_HEADER: readonly Edge[] = ['right', 'bottom', 'left'];

type ScreenProps = {
  children: ReactNode;
  /** The edges kept clear: all four, or `BELOW_HEADER` on a screen with a header. */
  edges?: readonly Edge[];
};

/** Every screen's outer frame: the whole screen, clear of the notch and the home bar, on the theme. */
export function Screen({ children, edges = EVERY_EDGE }: ScreenProps) {
  return (
    <StyledSafeAreaView className="flex-1 bg-background" edges={edges}>
      {children}
    </StyledSafeAreaView>
  );
}

type SheetProps = { children: ReactNode; className?: string };

/**
 * A sheet that sizes itself to what it holds (a form sheet with `fitToContents`), which can't
 * fill the screen as `Screen` does. It keeps clear of the home bar only where the sheet meets it:
 * measured natively, as a floating iOS sheet already clears it and an Android one doesn't (991).
 */
export function Sheet({ children, className }: SheetProps) {
  return (
    <StyledSafeAreaView className={className} edges={['bottom']}>
      {children}
    </StyledSafeAreaView>
  );
}
