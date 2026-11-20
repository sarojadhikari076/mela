import type { Language } from '@mela/contracts';
import { Providers } from '@mela/native/providers';
import { render } from '@testing-library/react-native';
import { type ReactElement, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LanguageProvider } from '../src/shared/language';

/** A phone's size and notch, as Jest has no screen to measure. */
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

type WrapperProps = { children: ReactNode };

/** Renders a screen inside what the app's root layout gives it, in the language asked for. */
export function renderScreen(screen: ReactElement, language: Language = 'en') {
  function Wrapper({ children }: WrapperProps) {
    return (
      <SafeAreaProvider initialMetrics={METRICS}>
        <Providers animations="off">
          <LanguageProvider language={language}>{children}</LanguageProvider>
        </Providers>
      </SafeAreaProvider>
    );
  }

  return render(screen, { wrapper: Wrapper });
}
