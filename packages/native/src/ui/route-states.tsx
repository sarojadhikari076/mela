import { View } from 'react-native';

import { Screen } from '../screen';

import { EmptyState } from './empty-state';

export type RouteErrorProps = {
  /** Expo Router's: draws the screen again. */
  retry: () => Promise<void>;
  title: string;
  description: string;
  retryLabel: string;
};

/**
 * What a screen shows when it throws while drawing (decision 1064): one sentence and the way to
 * try again, inside the app's own bar and tabs, which stay. Without it, a fault in one screen
 * showed Expo's red error in development and a white screen in a release, with no way back but
 * closing the app.
 */
export function RouteError({ title, description, retry, retryLabel }: RouteErrorProps) {
  return (
    <Screen>
      <View className="flex-1 justify-center">
        <EmptyState
          action={{
            label: retryLabel,
            onPress: () => {
              void retry();
            },
            icon: 'refresh',
          }}
          description={description}
          icon="alert"
          title={title}
        />
      </View>
    </Screen>
  );
}

export type RouteMissingProps = {
  title: string;
  description: string;
  home: string;
  onHome: () => void;
};

/**
 * A link to a screen the app doesn't have (decision 1064), such as one from a newer version or a
 * mistyped address: what happened, and the one way on, to the app's start.
 */
export function RouteMissing({ title, description, home, onHome }: RouteMissingProps) {
  return (
    <Screen>
      <View className="flex-1 justify-center">
        <EmptyState
          action={{ label: home, onPress: onHome, icon: 'home' }}
          description={description}
          icon="search"
          title={title}
        />
      </View>
    </Screen>
  );
}
