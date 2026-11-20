import { cn } from 'heroui-native';
import { Text as NativeText, type TextProps } from 'react-native';

/**
 * Text in Inter, as HeroUI Native's own is (decision 994). React Native has no default font to
 * set, so a bare `Text` would draw in the system's: this one starts at `font-normal`, and a
 * weight in its class name takes over from it.
 */
export function Text({ className, ...props }: TextProps) {
  return <NativeText className={cn('font-normal', className)} {...props} />;
}
