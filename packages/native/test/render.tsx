import type { Language } from '@mela/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook } from '@testing-library/react-native';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Providers } from '../src/providers';

/** A phone's size and notch, as Jest has no screen to measure. */
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

type WrapperProps = { children: ReactNode };

type LanguageProviderProps = { language: Language; children: ReactNode };

/** A query cache that gives up at once, so a test sees a failure rather than waiting on retries. */
export function testQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

/**
 * Renders a screen or runs a hook inside what an app's root layout gives it (decision 980): the
 * safe area, the shared providers with animations off, and the app's own words.
 */
export function testRenderers(LanguageProvider: ComponentType<LanguageProviderProps>) {
  function renderScreen(screen: ReactElement, language: Language = 'en') {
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

  function renderAppHook<Result>(
    hook: () => Result,
    queryClient = testQueryClient(),
    language: Language = 'en',
  ) {
    function Wrapper({ children }: WrapperProps) {
      return (
        <SafeAreaProvider initialMetrics={METRICS}>
          <Providers animations="off">
            <QueryClientProvider client={queryClient}>
              <LanguageProvider language={language}>{children}</LanguageProvider>
            </QueryClientProvider>
          </Providers>
        </SafeAreaProvider>
      );
    }

    return renderHook(hook, { wrapper: Wrapper });
  }

  return { renderScreen, renderAppHook };
}
