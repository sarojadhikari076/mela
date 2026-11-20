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

export type FamilyPageShareProps = { link: string; family: string; venue: string };

/**
 * Sends the family the link to their own page (doc 22, P2a; decision 925) from the manager's own
 * phone, into WhatsApp or Viber, at no cost (rule 6), in Nepali whatever the dashboard's language
 * (decision 912): one menu of Copy link, WhatsApp and Viber, as a receipt's is (decision 823). The link opens nothing by itself; the family proves their
 * mobile with a code first, and what they see there the venue never does (rule 4).
 */
export function FamilyPageShare({ link, family, venue }: FamilyPageShareProps) {
  const t = useTranslations('bookings.booking');
  const share = useTranslations('share');
  const message = encodeURIComponent(familyWords('pageText', { family, venue, link }));

  return (
    <DropdownRoot>
      <Button size="sm" variant="secondary">
        <PaperPlane aria-hidden />
        {t('familyPageShare')}
        <ChevronDown aria-hidden />
      </Button>
      <DropdownPopover placement="bottom start">
        <DropdownMenu
          aria-label={t('familyPageShare')}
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
