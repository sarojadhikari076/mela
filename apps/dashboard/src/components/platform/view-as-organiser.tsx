'use client';

import { Eye } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { platformOrganizationPolicyControllerStartView } from '@mela/api-client';
import { VIEW_AS_ORGANIZER_MINUTES } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { ReasonDialog } from './reason-dialog';
import { run } from './use-staff-action';

export type ViewAsOrganiserProps = { id: string; name: string };

/**
 * Opens the organisation's own dashboard, read only, for half an hour (decision 499). Support may
 * too: seeing what the organiser sees is most of helping them.
 */
export function ViewAsOrganiser({ id, name }: ViewAsOrganiserProps) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        onPress={() => {
          setIsAsking(true);
        }}
      >
        <Eye aria-hidden />
        View as organiser
      </Button>
      {isAsking && (
        <ReasonDialog
          body={`You'll see ${name}'s dashboard as an admin of it would, for ${String(VIEW_AS_ORGANIZER_MINUTES)} minutes. Nothing can be changed, and the pages you open are in the platform log.`}
          confirm="Open their dashboard"
          reasonHint="Such as “They say their event page shows no tickets”."
          title={`View ${name} as an organiser?`}
          tone="accent"
          onClose={() => {
            setIsAsking(false);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformOrganizationPolicyControllerStartView({
                client: browserApi,
                path: { id },
                body: { reason },
              }),
            );

            if (!failure) {
              router.push('/');
              router.refresh();
            }

            return failure;
          }}
        />
      )}
    </>
  );
}
