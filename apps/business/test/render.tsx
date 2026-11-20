import { render } from '@testing-library/react-native';
import { type ReactElement } from 'react';

import { Providers } from '../src/shared/providers';

/** Renders a screen inside the providers the app's root layout gives it. */
export function renderScreen(screen: ReactElement) {
  return render(screen, { wrapper: Providers });
}
