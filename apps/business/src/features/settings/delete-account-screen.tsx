import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, Input, Label, TextField } from 'heroui-native';
import { useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { DeletionResult } from '../../shared/accounts';
import { Notice } from '../../shared/form-parts';

export type DeleteAccountScreenProps = {
  /** The account's address, which has to be typed back. */
  email: string;
  onDelete: (confirmEmail: string) => Promise<DeletionResult>;
  onKeep: () => void;
};

/**
 * Deleting the account in use (decisions 767 and 994), as on the dashboard: what goes and what
 * stays, the address typed back before the button works, and the organisations to hand over or
 * close first when the API won't yet. App Store and Play require a way to do this in the app.
 */
export function DeleteAccountScreen({ email, onDelete, onKeep }: DeleteAccountScreenProps) {
  const t = useTranslations('deleteAccount');
  const [typed, setTyped] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [refusal, setRefusal] = useState<Exclude<DeletionResult, { outcome: 'deleted' }> | null>(
    null,
  );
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
      <KeyboardAvoidingView behavior="padding" className="flex-1 gap-8 p-6">
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            {t('question')}
          </Text>
          <Text className="text-base text-muted">{t('body')}</Text>
          <Text className="text-base text-muted">{t('description')}</Text>
        </View>

        {refusal?.outcome === 'blocked' && (
          <Notice status="danger" title={t('blocked')}>
            {refusal.blockedBy.join(' · ')}
          </Notice>
        )}
        {refusal?.outcome === 'failed' && <Notice status="danger" title={t('failed')} />}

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
          <Button
            isDisabled={!matches || isDeleting}
            onPress={() => void remove()}
            variant="danger"
          >
            {t('confirm')}
          </Button>
          <Button isDisabled={isDeleting} onPress={onKeep} variant="tertiary">
            {t('keep')}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
