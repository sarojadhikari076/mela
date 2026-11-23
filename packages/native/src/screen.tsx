import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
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

/**
 * A page that scrolls, below a navigation header. On iOS the scroll view's automatic insets keep
 * its end clear of the home indicator while its content still scrolls under it, so guarding the
 * bottom as well would leave that strip empty twice, a band the page never fills (decision 1015).
 * Android has no automatic insets, so there the bottom is guarded.
 */
export const SCROLLS_BELOW_HEADER: readonly Edge[] =
  Platform.OS === 'ios' ? ['right', 'left'] : ['right', 'bottom', 'left'];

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
 * iOS floats a form sheet clear of the home bar, yet still reports the bar's inset inside it, so
 * keeping clear of it there added 34 empty points under every sheet and, since the sheet had
 * already measured its height, cut its last row short (decision 1015). An Android sheet meets the
 * screen's edge, so it keeps clear of the navigation bar itself (991).
 */
const SHEET_EDGES: readonly Edge[] = Platform.OS === 'ios' ? [] : ['bottom'];

/**
 * A sheet that sizes itself to what it holds (a form sheet with `fitToContents`), which can't
 * fill the screen as `Screen` does. On iOS the sheet adds the home bar's inset under what it
 * measured, so its content reaches that far into the inset, and a sheet's padding then reads the
 * same at its foot as at its sides (decision 1015).
 */
export function Sheet({ children, className }: SheetProps) {
  const { bottom } = useSafeAreaInsets();

  return (
    <StyledSafeAreaView edges={SHEET_EDGES}>
      <View className={className} style={{ marginBottom: Platform.OS === 'ios' ? -bottom : 0 }}>
        {children}
      </View>
    </StyledSafeAreaView>
  );
}
