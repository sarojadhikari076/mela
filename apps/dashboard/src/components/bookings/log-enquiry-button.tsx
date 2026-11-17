'use client';

import { Plus } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { EnquirySheet } from './booking-sheet';

export type LogEnquiryButtonProps = { organizationId: string };

/** A family on the phone with no date in mind yet: logged in a few taps, held later. */
export function LogEnquiryButton({ organizationId }: LogEnquiryButtonProps) {
  const t = useTranslations('bookings.enquiry');
  const [isOpen, setOpen] = useState(false);

  return (
    <>
      <Button
        onPress={() => {
          setOpen(true);
        }}
      >
        <Plus aria-hidden />
        {t('add')}
      </Button>
      {isOpen && (
        <EnquirySheet
          organizationId={organizationId}
          slot={null}
          then="NOTHING"
          words={{ addTitle: t('title'), add: t('add'), added: t('logged') }}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
