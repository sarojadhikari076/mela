import { Logo } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { InvitationPanel } from '../../../components/team/invitation-panel';
import { getCurrentUser } from '../../../lib/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('invite');

  return { title: `${t('metaTitle')} · Mela` };
}

/** Outside the app group, because someone new has no organisation yet and would be sent to setup. */
export default async function InvitePage() {
  const user = await getCurrentUser();

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12" id="main">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Logo />
        <InvitationPanel signedInEmail={user?.email ?? null} />
      </div>
    </main>
  );
}
