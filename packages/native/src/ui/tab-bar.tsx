import { useColorScheme } from 'react-native';

import { useBrandTabColours } from '../brand';

/**
 * How both apps' native tab bars look (doc 04). iOS takes the tint and keeps its own glass. On
 * Android, Material's bar labels only the tab in use by default, which leaves four of Mela's five
 * as icons alone (a ticket, a party popper and a face read as nothing at a glance), so every tab
 * keeps its name; and its pill and ripple are the accent rather than Material's lilac. The accent
 * is the brand colour in use (decision 1080): Mela's red, or the organisation's own in Mela
 * Business. Uniwind sets the system's colour scheme with the app's theme, so the pill follows it.
 */
export function useTabBarLook() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { tint, indicator } = useBrandTabColours(scheme);

  return {
    tintColor: tint,
    indicatorColor: indicator,
    rippleColor: tint.replace('rgb(', 'rgba(').replace(')', ', 0.2)'),
    labelVisibilityMode: 'labeled',
  } as const;
}
