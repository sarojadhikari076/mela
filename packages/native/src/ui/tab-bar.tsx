import { useColorScheme } from 'react-native';

/** Mela red, what you press (doc 04's house red), for the tab in use. */
const HOUSE_RED = '#e50914';

/** The house red softened over the bar, for the pill under the tab in use on Android. */
const INDICATOR = { light: '#fde3e4', dark: '#4a1518' } as const;

/**
 * How both apps' native tab bars look (doc 04). iOS takes the tint and keeps its own glass. On
 * Android, Material's bar labels only the tab in use by default, which leaves four of Mela's five
 * as icons alone (a ticket, a party popper and a face read as nothing at a glance), so every tab
 * keeps its name; and its pill and ripple are the house red rather than Material's lilac. Uniwind
 * sets the system's colour scheme with the app's theme, so the pill follows it.
 */
export function useTabBarLook() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';

  return {
    tintColor: HOUSE_RED,
    indicatorColor: INDICATOR[scheme],
    rippleColor: `${HOUSE_RED}33`,
    labelVisibilityMode: 'labeled',
  } as const;
}
