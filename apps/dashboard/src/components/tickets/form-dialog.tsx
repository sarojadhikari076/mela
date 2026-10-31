'use client';

import {
  ModalBackdrop,
  ModalBody,
  ModalCloseTrigger,
  ModalContainer,
  ModalDialog,
  ModalHeader,
  ModalHeading,
} from '@heroui/react';
import type { ReactNode } from 'react';

export function FormDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <ModalBackdrop
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <ModalContainer scroll="inside" size="md">
        <ModalDialog aria-label={title}>
          <ModalCloseTrigger />
          <ModalHeader>
            <ModalHeading>{title}</ModalHeading>
          </ModalHeader>
          <ModalBody>{children}</ModalBody>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
