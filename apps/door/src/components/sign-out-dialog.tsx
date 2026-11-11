'use client';

import { Paragraph } from '@heroui/react';
import { ConfirmSheet } from '@mela/ui';
import { useTranslations } from 'use-intl';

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
  const t = useTranslations('signOutDialog');
  const isRisky = unsent > 0;

  return (
    <ConfirmSheet
      cancel={t('stay')}
      confirm={isRisky ? t('confirmRisky') : t('confirm')}
      status={isRisky ? 'danger' : 'accent'}
      title={isRisky ? t('titleRisky', { count: unsent }) : t('title')}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      <Paragraph size="sm">{isRisky ? t('bodyRisky') : t('body')}</Paragraph>
    </ConfirmSheet>
  );
}
