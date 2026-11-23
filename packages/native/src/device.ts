import { focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

/**
 * An unknown connection counts as online, so a query is never held back on a guess; one the phone
 * knows reaches no internet, such as a hall's Wi-Fi with no line out, counts as offline.
 */
function isOnline({ isConnected, isInternetReachable }: NetworkState): boolean {
  return isConnected !== false && isInternetReachable !== false;
}

/**
 * Tells TanStack Query what a browser tells it on the web (decision 989). It learns whether the
 * phone has a connection, so queries wait while it's offline and refetch on reconnecting. It
 * learns whether the app is in front, so the data refreshes when someone comes back to it. Called
 * once, as the app starts.
 */
export function connectQueriesToDevice(): void {
  onlineManager.setEventListener((setOnline) => {
    void getNetworkStateAsync().then((state) => {
      setOnline(isOnline(state));
    });
    const subscription = addNetworkStateListener((state) => {
      setOnline(isOnline(state));
    });

    return () => {
      subscription.remove();
    };
  });

  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (status) => {
      setFocused(status === 'active');
    });

    return () => {
      subscription.remove();
    };
  });
}

/**
 * Whether the phone has a connection, as TanStack Query was told above, kept current. For a screen
 * to say it's showing what the phone last knew (decision 994).
 */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
  );
}
