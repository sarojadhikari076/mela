'use client';

import { Paragraph } from '@heroui/react';
import { ConfirmSheet } from '@mela/ui';

export type SignOutDialogProps = {
  unsent: number;
  onConfirm: () => void;
  onClose: () => void;
};

/**
 * Signing out wipes the phone, so anything unsent would be lost. It says so first.
 *
 * The door app is a phone held at a gate, so this is always the bottom sheet: thumb-reachable, and
 * swipeable away. It carries the status mark every other question in the suite has -- red when
 * there are scans to lose, the plain accent mark when there is nothing at stake.
 */
export function SignOutDialog({ unsent, onConfirm, onClose }: SignOutDialogProps) {
  const isRisky = unsent > 0;

  return (
    <ConfirmSheet
      cancel="Stay signed in"
      confirm={isRisky ? 'Delete them and sign out' : 'Sign out'}
      status={isRisky ? 'danger' : 'accent'}
      title={isRisky ? `${String(unsent)} scans haven’t been sent` : 'Sign out?'}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      <Paragraph size="sm">
        {isRisky
          ? 'Signing out deletes them, and the server won’t know those people are in. Find signal and wait for them to send, unless you’re sure.'
          : 'This removes every event’s guest list from this phone.'}
      </Paragraph>
    </ConfirmSheet>
  );
}
