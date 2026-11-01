'use client';

import { Button } from '@heroui/react';
import type { OrganizationRole } from '@ticketpulse/contracts';
import { useState } from 'react';

import { InviteDialog } from './invite-dialog';

export function InviteButton({
  organizationId,
  actorRole,
}: {
  organizationId: string;
  actorRole: OrganizationRole;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        onPress={() => {
          setIsOpen(true);
        }}
      >
        Invite someone
      </Button>
      {isOpen && (
        <InviteDialog
          actorRole={actorRole}
          organizationId={organizationId}
          onClose={() => {
            setIsOpen(false);
          }}
        />
      )}
    </>
  );
}
