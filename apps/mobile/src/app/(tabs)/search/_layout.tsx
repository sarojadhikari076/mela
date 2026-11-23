import { Stack } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { Platform } from 'react-native';

/**
 * Search's own stack (decision 1038), for iOS's search field in its header: on iOS 26 the tab
 * stands apart at the end of the bar, and choosing it puts the cursor in the field.
 */
export default function SearchLayout() {
  const [background, foreground, accent] = useThemeColor(['background', 'foreground', 'accent']);

  return (
    <Stack
      screenOptions={{
        // Android draws Search's own head, with its field always in view (decision 1053).
        headerShown: Platform.OS === 'ios',
        contentStyle: { backgroundColor: background },
        headerLargeTitle: true,
        headerLargeTitleShadowVisible: false,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: background },
        headerTintColor: accent,
        headerTitleStyle: { color: foreground },
        headerLargeTitleStyle: { color: foreground },
      }}
    />
  );
}
