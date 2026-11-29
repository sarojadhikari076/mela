import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { GuestsTab } from '../../../../../../../components/me/functions/function-tabs';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.tabs');

  return { title: t('guests') };
}

/** The households invited, their answers, and sending their invitations (ADR 0015). */
export default function FunctionGuestsPage() {
  return <GuestsTab />;
}
