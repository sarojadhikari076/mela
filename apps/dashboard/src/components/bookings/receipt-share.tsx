'use client';

import { ChevronDown, Copy, PaperPlane } from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  toast,
} from '@heroui/react';
import { useTranslations } from 'next-intl';

import { familyWords } from '../../lib/family-words';

export type ReceiptShareProps = { link: string; venueName: string };

/**
 * Sends the family their receipt's link from the manager's own phone (doc 22's rule 6): one
 * "Share receipt" menu of Copy link, WhatsApp and Viber, so a payment row isn't three buttons wide
 * (decision 823). The SMS went already, when the money was seen; this is for a family who wants it
 * where they talk.
 */
export function ReceiptShare({ link, venueName }: ReceiptShareProps) {
  const t = useTranslations('money.payment');
  const share = useTranslations('share');
  const message = encodeURIComponent(familyWords('receiptText', { venue: venueName, link }));

  return (
    <DropdownRoot>
      <Button size="sm" variant="secondary">
        <PaperPlane aria-hidden />
        {t('share')}
        <ChevronDown aria-hidden />
      </Button>
      <DropdownPopover placement="bottom start">
        <DropdownMenu
          aria-label={t('share')}
          onAction={(key) => {
            if (key === 'copy') {
              void navigator.clipboard.writeText(link).then(
                () => toast.success(share('copied')),
                () => toast.danger(share('copyFailed')),
              );
            }
          }}
        >
          <DropdownItem id="copy" textValue={share('copy')}>
            <Copy aria-hidden />
            <Label>{share('copy')}</Label>
          </DropdownItem>
          <DropdownItem
            href={`https://wa.me/?text=${message}`}
            id="whatsapp"
            rel="noreferrer"
            target="_blank"
            textValue={share('whatsapp')}
          >
            <PaperPlane aria-hidden />
            <Label>{share('whatsapp')}</Label>
          </DropdownItem>
          <DropdownItem
            href={`viber://forward?text=${message}`}
            id="viber"
            textValue={share('viber')}
          >
            <PaperPlane aria-hidden />
            <Label>{share('viber')}</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
