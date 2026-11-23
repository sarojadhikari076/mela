import { BRAND_COLOR_IDS, BRAND_COLORS, type BrandColorId } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { SettingsPage } from '@mela/native/ui/settings-page';
import * as Haptics from 'expo-haptics';
import { Button, PressableFeedback } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';

export type BrandingScreenProps = {
  brandColor: BrandColorId;
  /** Null once saved, else why not. */
  onSave: (brandColor: BrandColorId) => Promise<string | null>;
};

type SwatchProps = { id: BrandColorId; isChosen: boolean; onChoose: (id: BrandColorId) => void };

/** One colour, a circle of it, ticked once chosen, named for VoiceOver and TalkBack. */
function Swatch({ id, isChosen, onChoose }: SwatchProps) {
  const t = useTranslations('orgBrand.colours');

  return (
    <PressableFeedback
      accessibilityLabel={t(id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: isChosen }}
      className="items-center gap-1.5"
      onPress={() => {
        void Haptics.selectionAsync();
        onChoose(id);
      }}
    >
      <View
        className={`size-14 items-center justify-center rounded-full border-2 ${isChosen ? 'border-foreground' : 'border-transparent'}`}
      >
        <View
          className="size-11 items-center justify-center rounded-full"
          style={{ backgroundColor: BRAND_COLORS[id].hex }}
        >
          {isChosen && <Icon name="check" size={18} tone="accent-foreground" weight="bold" />}
        </View>
      </View>
      <Text className="text-xs text-muted" numberOfLines={1}>
        {t(id)}
      </Text>
    </PressableFeedback>
  );
}

/**
 * Settings › Organisation › Branding (decision 1021): one colour from ten known to read well on
 * the organiser's pages, tickets and emails, as the dashboard's (decision 842), the preview below
 * repainting as one is picked, saved only once it differs.
 */
export function BrandingScreen({ brandColor, onSave }: BrandingScreenProps) {
  const t = useTranslations('orgBrand');
  const [chosen, setChosen] = useState(brandColor);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const hex = BRAND_COLORS[chosen].hex;

  return (
    <SettingsPage>
      {problem !== null && <Notice status="danger" title={problem} />}
      <Text className="text-[15px] text-muted">{t('description')}</Text>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap justify-between gap-y-4">
        {BRAND_COLOR_IDS.map((id) => (
          <View className="w-1/5" key={id}>
            <Swatch id={id} isChosen={id === chosen} onChoose={setChosen} />
          </View>
        ))}
      </View>
      <View className="gap-3 rounded-3xl bg-surface p-5">
        <Text className="text-[13px] text-muted">{t('preview')}</Text>
        <View className="items-center rounded-full py-3" style={{ backgroundColor: hex }}>
          <Text className="text-[15px] font-semibold text-white">{t('getTickets')}</Text>
        </View>
        <Text className="text-[15px] font-medium" style={{ color: hex }}>
          {t('link')}
        </Text>
      </View>
      <Button
        isDisabled={isSaving || chosen === brandColor}
        onPress={() => {
          setIsSaving(true);
          setProblem(null);
          void onSave(chosen).then((answer) => {
            setProblem(answer);
            setIsSaving(false);
          });
        }}
      >
        {t('save')}
      </Button>
    </SettingsPage>
  );
}
