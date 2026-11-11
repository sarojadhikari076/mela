'use client';

import { GlobalErrorDocument, type GlobalErrorProps } from '@mela/ui';

import { MESSAGES, useDeviceLanguage } from '../i18n/language';

import './globals.css';

/** Outside the app's own provider, so it reads the phone's language and its words directly. */
export default function GlobalError({ reset }: GlobalErrorProps) {
  const language = useDeviceLanguage();

  return <GlobalErrorDocument onRetry={reset}>{MESSAGES[language].error.body}</GlobalErrorDocument>;
}
