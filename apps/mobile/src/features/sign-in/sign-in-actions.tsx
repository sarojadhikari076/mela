import { Text } from '@mela/native/text';
import { Button, LinkButton } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { CodeMode } from '../../shared/use-contact-code';

/** The steps of signing in: who, the code sent to them, or a password and its second factor. */
export type Step = 'contact' | 'code' | 'password' | 'twoStep';

type PrimaryActionProps = { step: Step; mode: CodeMode; isBusy: boolean; onPress: () => void };

/** The step's one button, full width under the thumb. */
export function PrimaryAction({ step, mode, isBusy, onPress }: PrimaryActionProps) {
  const t = useTranslations('signIn');
  const sendLabel = mode === 'email' ? t('emailCode') : t('phoneCode');

  return (
    <Button isDisabled={isBusy} onPress={onPress} size="lg">
      {step === 'contact' ? sendLabel : t('submit')}
    </Button>
  );
}

type SecondaryActionProps = {
  step: Step;
  mode: CodeMode;
  onBack: () => void;
  onCancel: () => void;
  onPassword: () => void;
};

/** The way back from a step, or to a password, or out of signing in altogether. */
export function SecondaryAction({
  step,
  mode,
  onBack,
  onCancel,
  onPassword,
}: SecondaryActionProps) {
  const t = useTranslations('signIn');
  const common = useTranslations('common');

  if (step === 'code' || step === 'password' || step === 'twoStep') {
    const back = mode === 'email' ? t('backEmail') : t('backPhone');

    return (
      <Button onPress={onBack} size="lg" variant="ghost">
        {step === 'code' ? back : t('withCode')}
      </Button>
    );
  }

  return (
    <>
      {mode === 'email' && (
        <Button onPress={onPassword} size="lg" variant="ghost">
          {t('withPassword')}
        </Button>
      )}
      <Button onPress={onCancel} size="lg" variant="ghost">
        {common('notNow')}
      </Button>
    </>
  );
}

type TermsProps = { onRead: (page: 'terms' | 'privacy') => void };

/** What signing in agrees to, a tap from each page on the web. */
export function Terms({ onRead }: TermsProps) {
  const t = useTranslations('signIn');

  return (
    <View className="items-center gap-1">
      <Text className="text-center text-sm text-muted">{t('terms')}</Text>
      <View className="flex-row items-center justify-center gap-4">
        <LinkButton
          onPress={() => {
            onRead('terms');
          }}
          size="sm"
        >
          {t('readTerms')}
        </LinkButton>
        <LinkButton
          onPress={() => {
            onRead('privacy');
          }}
          size="sm"
        >
          {t('readPrivacy')}
        </LinkButton>
      </View>
    </View>
  );
}
