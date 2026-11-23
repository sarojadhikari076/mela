import type {
  AbroadSettings,
  AbroadSettingsInput,
  BlessingView,
  FamilyBooking,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Section } from '@mela/native/ui/section';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { FamilyHeader } from '../../shared/family/family-header';
import { PageScroll } from '../../shared/page-frame';

import { AbroadShare, BlessingsReview, SagunQrSection } from './abroad-host-parts';
import { AbroadSettingsForm } from './abroad-settings-form';

export type AbroadHostScreenProps = {
  booking: FamilyBooking;
  settings: AbroadSettings;
  /** The public page's address, once the host has saved it once. */
  link: string | null;
  isQrBusy: boolean;
  onSave: (input: AbroadSettingsInput) => Promise<string | null>;
  onShare: () => void;
  onView: () => void;
  onShareScreen: () => void;
  onAddQr: () => void;
  onRemoveQr: () => void;
  onOpenBlessing: (blessing: BlessingView) => void;
};

/**
 * The host's page from abroad (doc 22's P2e, decisions 958 to 963) in Mela: opening the public
 * page, its stream and how to send sagun, the family's QR from the phone's photos, the link to
 * share and the hall's screen, and every blessing to let through or hide. The host's alone.
 */
export function AbroadHostScreen(props: AbroadHostScreenProps) {
  const t = useTranslations('abroad.host');
  const { booking, settings, link } = props;

  return (
    <ScreenScroll>
      <FamilyHeader booking={booking} eyebrow={t('eyebrow')}>
        <Text className="text-sm text-muted">{t('intro')}</Text>
      </FamilyHeader>
      <Section title={t('settings')}>
        <AbroadSettingsForm onSave={props.onSave} settings={settings} />
      </Section>
      {link !== null && settings.isOpen && (
        <AbroadShare
          link={link}
          onShare={props.onShare}
          onShareScreen={props.onShareScreen}
          onView={props.onView}
        />
      )}
      <SagunQrSection
        isBusy={props.isQrBusy}
        onAdd={props.onAddQr}
        onRemove={props.onRemoveQr}
        settings={settings}
      />
      <BlessingsReview blessings={settings.blessings} onOpen={props.onOpenBlessing} />
    </ScreenScroll>
  );
}

type ScreenScrollProps = { children: ReactNode };

/** A family page's scroll, clear of the keyboard while a field has it. */
function ScreenScroll({ children }: ScreenScrollProps) {
  return <PageScroll hasFields>{children}</PageScroll>;
}
