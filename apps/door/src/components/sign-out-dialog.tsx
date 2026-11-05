'use client';

import {
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContainer,
  AlertDialogDialog,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  Button,
} from '@heroui/react';

export type SignOutDialogProps = {
  unsent: number;
  onConfirm: () => void;
  onClose: () => void;
};

/** Signing out wipes the phone, so anything unsent would be lost. It says so first. */
export function SignOutDialog({ unsent, onConfirm, onClose }: SignOutDialogProps) {
  return (
    <AlertDialogBackdrop
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <AlertDialogContainer>
        <AlertDialogDialog aria-label="Sign out">
          <AlertDialogHeader>
            <AlertDialogHeading>
              {unsent > 0 ? `${String(unsent)} scans haven’t been sent` : 'Sign out?'}
            </AlertDialogHeading>
          </AlertDialogHeader>
          <AlertDialogBody>
            {unsent > 0
              ? 'Signing out deletes them, and the server won’t know those people are in. Find signal and wait for them to send, unless you’re sure.'
              : 'This removes every event’s guest list from this phone.'}
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button variant="tertiary" onPress={onClose}>
              Stay signed in
            </Button>
            <Button variant={unsent > 0 ? 'danger' : 'primary'} onPress={onConfirm}>
              {unsent > 0 ? 'Delete them and sign out' : 'Sign out'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogDialog>
      </AlertDialogContainer>
    </AlertDialogBackdrop>
  );
}
