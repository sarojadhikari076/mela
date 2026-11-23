import type { AbroadSettings, BlessingView } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Image } from 'expo-image';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

type ShareProps = {
  link: string;
  onShare: () => void;
  onView: () => void;
  onShareScreen: () => void;
};

/**
 * The page's link, sent from the host's phone into WhatsApp or Viber at no cost (rule 6), the page
 * as relatives see it, and the hall's screen for the TV at the function, which stays the web's.
 */
export function AbroadShare({ link, onShare, onView, onShareScreen }: ShareProps) {
  const t = useTranslations('abroad.host');

  return (
    <Section footer={t('screenHint')} title={t('shareTitle')}>
      <Text className="text-sm text-muted" selectable>
        {link}
      </Text>
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="share" tone="accent" />}
          onPress={onShare}
          pressOpens="action"
          title={t('share')}
        />
        <ListRow
          leading={<IconTile name="globe" />}
          onPress={onView}
          pressOpens="page"
          title={t('view')}
        />
        <ListRow
          leading={<IconTile name="live" />}
          onPress={onShareScreen}
          pressOpens="action"
          title={t('screenShare')}
        />
      </ListCard>
    </Section>
  );
}

type QrProps = {
  settings: AbroadSettings;
  isBusy: boolean;
  onAdd: () => void;
  onRemove: () => void;
};

/** The family's own QR relatives scan to send sagun to the family's account (decision 963). */
export function SagunQrSection({ settings, isBusy, onAdd, onRemove }: QrProps) {
  const t = useTranslations('abroad.host.qr');

  return (
    <Section description={t('hint')} title={t('title')}>
      {settings.key === null ? (
        <Text className="text-base text-muted">{t('saveFirst')}</Text>
      ) : (
        <View className="gap-3">
          {settings.sagunQrUrl !== null && (
            <View
              className="size-40 rounded-2xl bg-white p-2"
              style={{ borderCurve: 'continuous' }}
            >
              <Image
                accessibilityLabel={t('alt')}
                contentFit="contain"
                source={settings.sagunQrUrl}
                style={{ flex: 1 }}
              />
            </View>
          )}
          <View className="flex-row gap-2">
            <Button isDisabled={isBusy} onPress={onAdd} variant="secondary">
              {settings.sagunQrUrl === null ? t('upload') : t('replace')}
            </Button>
            {settings.sagunQrUrl !== null && (
              <Button isDisabled={isBusy} onPress={onRemove} variant="ghost">
                {t('remove')}
              </Button>
            )}
          </View>
        </View>
      )}
    </Section>
  );
}

const STATUS_TONES = { PENDING: 'warning', SHOWN: 'success', HIDDEN: 'neutral' } as const;
const STATUS_ICONS = { PENDING: 'clock', SHOWN: 'checkCircle', HIDDEN: 'close' } as const;

type BlessingsProps = {
  blessings: readonly BlessingView[];
  onOpen: (blessing: BlessingView) => void;
};

/**
 * Every blessing guests sent, waiting ones first (decision 961): a tap shows it on the page and
 * the hall's screen, or hides it, and the host can change their mind.
 */
export function BlessingsReview({ blessings, onOpen }: BlessingsProps) {
  const t = useTranslations('abroad.host.blessings');
  const words = useFunctionWords();
  const waiting = blessings.filter(({ status }) => status === 'PENDING').length;

  return (
    <Section description={t('waiting', { count: waiting })} title={t('title')}>
      {blessings.length === 0 ? (
        <Text className="text-base text-muted">{t('none')}</Text>
      ) : (
        <ListCard inset="leading" look="inset">
          {blessings.map((blessing) => (
            <ListRow
              key={blessing.id}
              leading={
                <IconTile
                  name={STATUS_ICONS[blessing.status]}
                  tone={STATUS_TONES[blessing.status]}
                />
              }
              onPress={() => {
                onOpen(blessing);
              }}
              pressOpens="menu"
              subtitle={`${blessing.name} · ${words.dayOf(blessing.createdAt)} · ${t(`status.${blessing.status}`)}`}
              subtitleLines={2}
              title={blessing.message}
              titleLines={2}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}
