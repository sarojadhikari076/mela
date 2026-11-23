import { cn } from 'heroui-native';
import { Text as NativeText, type TextProps } from 'react-native';

/**
 * Text in Inter, as HeroUI Native's own is (decision 994). React Native has no default font to
 * set, so a bare `Text` would draw in the system's: this one starts at `font-normal`, and a
 * weight in its class name takes over from it.
 *
 * It breaks lines as the platform's own labels do (decision 1039). On iOS that is UIKit's
 * standard strategy, which pushes a word down rather than leave one alone on a paragraph's last
 * line; on Android lines are balanced to even widths. React Native's default does neither, which
 * left "act." on a line of its own under a ticket.
 */
export function Text({ className, ...props }: TextProps) {
  return (
    <NativeText
      lineBreakStrategyIOS="standard"
      textBreakStrategy="balanced"
      className={cn('font-normal', className)}
      {...props}
    />
  );
}
