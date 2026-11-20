'use client';

import { ChevronDown, Copy, PaperPlane, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
} from '@heroui/react';
import type { FamilyBooking, HouseholdView } from '@mela/contracts';
import { IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';

export type HouseholdRowProps = {
  booking: FamilyBooking;
  household: HouseholdView;
  isBusy: boolean;
  onText: () => void;
  onCopied: () => void;
  onRemove: () => void;
};

/** "3 of 4 coming", "Not coming" or "Not answered": a household's answer in a few words. */
function useAnswerText() {
  const t = useTranslations('family.guests');

  return ({ rsvp, invited }: HouseholdView) => {
    if (rsvp === null) {
      return t('notAnswered');
    }

    return rsvp.count === 0 ? t('notComing') : t('answer', { count: rsvp.count, invited });
  };
}

/**
 * One invitation on the family's list: its answer, and one Send menu (WhatsApp, Viber, Copy link,
 * and Text when there is a number not yet texted), so a row stays one line on a phone.
 */
export function HouseholdRow({
  booking,
  household,
  isBusy,
  onText,
  onCopied,
  onRemove,
}: HouseholdRowProps) {
  const t = useTranslations('family.guests');
  const answerText = useAnswerText();
  const message = encodeURIComponent(
    t('shareText', { family: booking.familyName, link: household.link }),
  );
  const canText = household.phone !== null && household.textedAt === null;

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="flex min-w-0 grow flex-col gap-1">
        <span className="font-medium">{household.name}</span>
        <span className="text-sm text-muted">
          {answerText(household)}
          {household.rsvp === null && ` · ${t('invitedOnly', { invited: household.invited })}`}
        </span>
        {(household.textedAt !== null || household.hasPass) && (
          <span className="flex flex-wrap gap-1">
            {household.textedAt !== null && (
              <Chip size="sm" variant="soft">
                {t('texted')}
              </Chip>
            )}
            {household.hasPass && (
              <Chip color="success" size="sm" variant="soft">
                {t('hasPass')}
              </Chip>
            )}
          </span>
        )}
      </div>
      <DropdownRoot>
        <Button isDisabled={isBusy} size="sm" variant="secondary">
          <PaperPlane aria-hidden />
          <span className="sr-only">{t('send', { name: household.name })}</span>
          <ChevronDown aria-hidden />
        </Button>
        <DropdownPopover placement="bottom end">
          <DropdownMenu
            aria-label={t('send', { name: household.name })}
            onAction={(key) => {
              if (key === 'copy') {
                void navigator.clipboard.writeText(household.link).then(onCopied, () => undefined);
              }

              if (key === 'text') {
                onText();
              }
            }}
          >
            <DropdownItem
              href={`https://wa.me/?text=${message}`}
              id="whatsapp"
              rel="noreferrer"
              target="_blank"
              textValue={t('whatsapp')}
            >
              <PaperPlane aria-hidden />
              <Label>{t('whatsapp')}</Label>
            </DropdownItem>
            <DropdownItem
              href={`viber://forward?text=${message}`}
              id="viber"
              textValue={t('viber')}
            >
              <PaperPlane aria-hidden />
              <Label>{t('viber')}</Label>
            </DropdownItem>
            <DropdownItem id="copy" textValue={t('copy')}>
              <Copy aria-hidden />
              <Label>{t('copy')}</Label>
            </DropdownItem>
            {canText ? (
              <DropdownItem id="text" textValue={t('text')}>
                <PaperPlane aria-hidden />
                <Label>{t('text')}</Label>
              </DropdownItem>
            ) : null}
          </DropdownMenu>
        </DropdownPopover>
      </DropdownRoot>
      <IconButton
        icon={TrashBin}
        isDisabled={isBusy}
        label={t('remove', { name: household.name })}
        size="sm"
        variant="tertiary"
        onPress={onRemove}
      />
    </li>
  );
}
