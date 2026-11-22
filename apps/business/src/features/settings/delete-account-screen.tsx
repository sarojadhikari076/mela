import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button, Input, Label, TextField } from 'heroui-native';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { DeletionResult } from '../../shared/accounts';
import { Notice } from '../../shared/form-parts';

export type DeleteAccountScreenProps = {
  /** The account's address, which has to be typed back. */
  email: string;
  onDelete: (confirmEmail: string) => Promise<DeletionResult>;
  onKeep: () => void;
};

type Refusal = Exclude<DeletionResult, { outcome: 'deleted' }>;

type RefusalNoticeProps = { refusal: Refusal | null };

/** Why it wasn't deleted: the organisations to hand over or close first, or no connection. */
function RefusalNotice({ refusal }: RefusalNoticeProps) {
  const t = useTranslations('deleteAccount');

  if (refusal?.outcome === 'blocked') {
    return (
      <Notice status="danger" title={t('blocked')}>
        {refusal.blockedBy.join(' · ')}
      </Notice>
    );
  }

  return refusal?.outcome === 'failed' ? <Notice status="danger" title={t('failed')} /> : null;
}

/**
 * Deleting the account in use (decisions 767 and 994), as on the dashboard: what goes and what
 * stays, the address typed back before the button works, and the organisations to hand over or
 * close first when the API won't yet. App Store and Play require a way to do this in the app. Its
 * one button is the danger colour, the way to keep the account quiet under it.
 */
export function DeleteAccountScreen({ email, onDelete, onKeep }: DeleteAccountScreenProps) {
  const t = useTranslations('deleteAccount');
  const [typed, setTyped] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  async function remove() {
    setIsDeleting(true);
    setRefusal(null);

    const result = await onDelete(typed.trim());

    // Deleted, the account is gone from the phone and this screen with it.
    if (result.outcome !== 'deleted') {
      setRefusal(result);
      setIsDeleting(false);
    }
  }

  return (
    <Screen edges={BELOW_HEADER}>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          contentContainerClassName="gap-7 px-5 pb-10 pt-4"
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
        >
          <View className="gap-4">
            <IconTile name="delete" size="lg" tone="danger" />
            <View className="gap-2">
              <Text
                accessibilityRole="header"
                className="text-[28px] font-bold leading-[35px] text-foreground"
              >
                {t('question')}
              </Text>
              <Text className="text-base text-foreground">{t('body')}</Text>
              <Text className="text-sm text-muted">{t('description')}</Text>
            </View>
          </View>

          <RefusalNotice refusal={refusal} />

          <View className="gap-4">
            <TextField>
              <Label>{t('email')}</Label>
              <Input
                accessibilityLabel={t('email')}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect={false}
                keyboardType="email-address"
                onChangeText={setTyped}
                placeholder={email}
                spellCheck={false}
                value={typed}
              />
            </TextField>
            <View className="gap-2">
              <Button
                isDisabled={!matches || isDeleting}
                onPress={() => void remove()}
                size="lg"
                variant="danger"
              >
                <Icon name="delete" size={18} tone="danger-foreground" />
                <Button.Label>{t('confirm')}</Button.Label>
              </Button>
              <Button isDisabled={isDeleting} onPress={onKeep} size="lg" variant="ghost">
                {t('keep')}
              </Button>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
