import type { Language } from '@mela/contracts';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { render as renderInBrowser } from 'vitest-browser-react';

import en from '../messages/en.json';
import ne from '../messages/ne.json';

const MESSAGES = { en, ne };

type WrapperProps = { children: ReactNode };

/**
 * `render`, inside the messages a page would give it (decision 440): English, unless a test asks
 * for Nepali to see that a component says it in Nepali too. A wrapper rather than a parent, so a
 * `rerender` keeps it.
 */
export function render(ui: ReactNode, { language = 'en' }: { language?: Language } = {}) {
  function Messages({ children }: WrapperProps) {
    return (
      <NextIntlClientProvider locale={language} messages={MESSAGES[language]} timeZone="UTC">
        {children}
      </NextIntlClientProvider>
    );
  }

  return renderInBrowser(ui, { wrapper: Messages });
}
