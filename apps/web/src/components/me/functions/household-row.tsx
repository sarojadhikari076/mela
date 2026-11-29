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
import { languageOf, type HouseholdView } from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { IconButton } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';

import { shareLinks } from '../../../lib/share';

export type HouseholdRowProps = {
  household: HouseholdView;
  /** The message its link is sent in. */
  shareText: string;
  /** Whether Mela texts links for this function: a palace's, on the venue's plan (1121). */
  canText: boolean;
  isBusy: boolean;
  onText: () => void;
  onCopied: () => void;
  onRemove: () => void;
};

/** "3 of 4 coming", "Not coming" or "Not answered": a household's answer in a few words. */
function useAnswerText() {
  const t = useTranslations('family.guests');
  const language = languageOf(useLocale());

  return ({ rsvp, invited }: HouseholdView) => {
    if (rsvp === null) {
      return t('notAnswered');
    }

    return rsvp.count === 0
      ? t('notComing')
      : t('answer', {
          count: rsvp.count,
          invited,
          shownCount: digitsIn(rsvp.count, language),
          shownInvited: digitsIn(invited, language),
        });
  };
}

type SentChipProps = { household: HouseholdView };

/**
 * How Mela sent the household its link (ADR 0015): in the Mela app, by email or by text, or not
 * yet. A palace's function texted before ADR 0015 says "Texted".
 */
function SentChip({ household: { sent, textedAt } }: SentChipProps) {
  const t = useTranslations('family.guests');

  if (sent !== null) {
    return (
      <Chip size="sm" variant="soft">
        {t(`sentVia.${sent.via}`)}
      </Chip>
    );
  }

  return (
    <Chip size="sm" variant={textedAt === null ? 'tertiary' : 'soft'}>
      {textedAt === null ? t('notSent') : t('texted')}
    </Chip>
  );
}

/**
 * One invitation on the family's list: its answer, how it was sent, and one Send menu (WhatsApp,
 * Viber, Copy link, and Text where the venue texts), so a row stays one line on a phone.
 */
export function HouseholdRow({
  household,
  shareText,
  canText: textsLinks,
  isBusy,
  onText,
  onCopied,
  onRemove,
}: HouseholdRowProps) {
  const t = useTranslations('family.guests');
  const language = languageOf(useLocale());
  const answerText = useAnswerText();
  const links = shareLinks(shareText, household.link);
  const canText = textsLinks && household.phone !== null && household.sent === null;

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="flex min-w-0 grow flex-col gap-1">
        <span className="font-medium">{household.name}</span>
        <span className="text-sm text-muted">
          {answerText(household)}
          {household.rsvp === null &&
            ` · ${t('invitedOnly', { invited: household.invited, shownInvited: digitsIn(household.invited, language) })}`}
        </span>
        <span className="flex flex-wrap gap-1">
          <SentChip household={household} />
          {household.hasPass && (
            <Chip color="success" size="sm" variant="soft">
              {t('hasPass')}
            </Chip>
          )}
        </span>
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
              href={links.whatsapp}
              id="whatsapp"
              rel="noreferrer"
              target="_blank"
              textValue={t('whatsapp')}
            >
              <PaperPlane aria-hidden />
              <Label>{t('whatsapp')}</Label>
            </DropdownItem>
            <DropdownItem href={links.viber} id="viber" textValue={t('viber')}>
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
