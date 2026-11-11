'use client';

import { PersonPlus } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { OrganizationRole } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { InviteDialog } from './invite-dialog';

export type InviteButtonProps = {
  organizationId: string;
  actorRole: OrganizationRole;
};

export function InviteButton({ organizationId, actorRole }: InviteButtonProps) {
  const t = useTranslations('team.invite');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <PersonPlus aria-hidden />
        {t('button')}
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
