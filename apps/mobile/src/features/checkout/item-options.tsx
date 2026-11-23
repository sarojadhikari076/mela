import { EMPTY_ANSWER, type Answer, type ItemAnswers } from '@mela/buyer-core';
import { MAX_ANSWER_LENGTH, type PublicTicket } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import * as Haptics from 'expo-haptics';
import { cn, Input, TextField } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChoiceSelect, type ChoiceWords } from './choice-select';

type Option = PublicTicket['options'][number];

/** The select's words in the reader's language: HeroUI draws its list outside the app's own. */
function useChoiceWords(): ChoiceWords {
  const t = useTranslations('picker');

  return {
    placeholder: t('selectPlaceholder'),
    none: t('noAnswer'),
    more: (first, others) => t('andMore', { first, others }),
    soldOut: t('soldOutChoice'),
  };
}

type OptionChoiceProps = {
  option: Pick<Option, 'name' | 'type' | 'isRequired' | 'choices'>;
  answer: Answer;
  isInvalid: boolean;
  onAnswer: (answer: Answer) => void;
  isOnCard?: boolean;
};

/** An option's choices as one field: one to pick, or several, each dearer one saying by how much. */
export function OptionChoice({
  option,
  answer,
  isInvalid,
  onAnswer,
  isOnCard = false,
}: OptionChoiceProps) {
  return (
    <ChoiceSelect
      choices={option.choices.map((choice) => ({
        id: choice.id,
        name: choice.name,
        isAvailable: choice.isAvailable,
        ...(choice.priceChange.amountMinor > 0 && {
          detail: `+${formatMoney(choice.priceChange)}`,
        }),
      }))}
      isInvalid={isInvalid}
      isMultiple={option.type === 'MULTIPLE_CHOICE'}
      isOnCard={isOnCard}
      isRequired={option.isRequired}
      label={option.name}
      onChange={(choiceIds) => {
        void Haptics.selectionAsync();
        onAnswer({ ...answer, choiceIds });
      }}
      selected={answer.choiceIds}
      words={useChoiceWords()}
    />
  );
}

type ItemOptionsProps = {
  ticket: PublicTicket;
  /** Which of this ticket's items, from 1, when there's more than one. */
  position: number | null;
  item: ItemAnswers;
  /** The question still waiting for an answer here, once Continue has been pressed. */
  missingOptionId: string | null;
  onAnswer: (optionId: string, answer: Answer) => void;
};

/**
 * What's asked of one item when it's bought (decision 1039), such as a T-shirt's size: two
 * T-shirts can be two sizes, so each item has its own. Health questions say who sees them.
 */
export function ItemOptions({
  ticket,
  position,
  item,
  missingOptionId,
  onAnswer,
}: ItemOptionsProps) {
  const t = useTranslations('picker');

  return (
    <View className="gap-4 rounded-2xl bg-default/50 p-4" style={{ borderCurve: 'continuous' }}>
      {position !== null && (
        <Text className="text-sm font-semibold text-muted">
          {t('item', { name: ticket.name, position })}
        </Text>
      )}
      {ticket.options.map((option) => {
        const answer = item[option.id] ?? EMPTY_ANSWER;
        const isMissing = missingOptionId === option.id;

        return (
          <View className="gap-2" key={option.id}>
            <View className="gap-0.5">
              <Text
                className={cn(
                  'text-base font-medium',
                  isMissing ? 'text-danger' : 'text-foreground',
                )}
              >
                {option.name}
                {!option.isRequired && <Text className="text-muted"> · {t('optional')}</Text>}
              </Text>
              {(option.description !== '' || option.isSensitive) && (
                <Text className="text-sm text-muted">
                  {[option.description, option.isSensitive ? t('sensitive') : '']
                    .filter(Boolean)
                    .join(' ')}
                </Text>
              )}
            </View>
            {option.type === 'TEXT' ? (
              <TextField isInvalid={isMissing}>
                <Input
                  accessibilityLabel={option.name}
                  maxLength={MAX_ANSWER_LENGTH}
                  onChangeText={(text) => {
                    onAnswer(option.id, { ...answer, text });
                  }}
                  placeholder={t('answer')}
                  value={answer.text}
                />
              </TextField>
            ) : (
              <OptionChoice
                answer={answer}
                isInvalid={isMissing}
                isOnCard
                onAnswer={(next) => {
                  onAnswer(option.id, next);
                }}
                option={option}
              />
            )}
            {isMissing && <Text className="text-sm text-danger">{t('needed')}</Text>}
          </View>
        );
      })}
    </View>
  );
}
