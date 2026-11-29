import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MoneyTab } from '../../../../../../../components/me/functions/function-tabs';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.tabs');

  return { title: t('money') };
}

/** The vendors the family added, and what was agreed and paid (K1.6). */
export default function FunctionMoneyPage() {
  return <MoneyTab />;
}
