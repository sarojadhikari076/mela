import { CONTACT_TAG_MAX_LENGTH } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FormField } from '@mela/native/ui/form-field';
import { Button, PressableFeedback } from 'heroui-native';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

type TagPickerProps = {
  /** The contact's tags. */
  chosen: readonly string[];
  /** Every tag the account uses already, offered first. */
  known: readonly string[];
  /** The most a contact may have. */
  most: number;
  onChange: (tags: string[]) => void;
};

const sameTag = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/**
 * A contact's tags (decision 1126): the account's own words, picked from those it uses already or
 * written new, each once whatever its case, up to the most a contact holds.
 */
export function TagPicker({ chosen, known, most, onChange }: TagPickerProps) {
  const t = useTranslations('contacts');
  const { control, getValues, reset } = useForm<{ tag: string }>({ defaultValues: { tag: '' } });
  const offered = [...known, ...chosen.filter((tag) => !known.some((each) => sameTag(each, tag)))];
  const isFull = chosen.length >= most;

  const toggle = (tag: string) => {
    onChange(
      chosen.some((each) => sameTag(each, tag))
        ? chosen.filter((each) => !sameTag(each, tag))
        : isFull
          ? [...chosen]
          : [...chosen, tag],
    );
  };

  const addTyped = () => {
    const tag = getValues('tag').trim().slice(0, CONTACT_TAG_MAX_LENGTH);

    if (tag !== '' && !chosen.some((each) => sameTag(each, tag)) && !isFull) {
      onChange([...chosen, tag]);
    }

    reset({ tag: '' });
  };

  return (
    <View className="gap-3">
      <View className="gap-0.5">
        <Text className="text-base font-medium text-foreground">{t('tags')}</Text>
        <Text className="text-sm text-muted">{t('tagsHint')}</Text>
      </View>
      {offered.length > 0 && (
        <View className="flex-row flex-wrap gap-2">
          {offered.map((tag) => {
            const isChosen = chosen.some((each) => sameTag(each, tag));

            return (
              <PressableFeedback
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isChosen }}
                key={tag}
                onPress={() => {
                  toggle(tag);
                }}
              >
                <View
                  className={`h-9 flex-row items-center rounded-full px-4 ${isChosen ? 'bg-accent' : 'bg-surface'}`}
                  style={{ borderCurve: 'continuous' }}
                >
                  <Text
                    className={`text-sm font-medium ${isChosen ? 'text-accent-foreground' : 'text-foreground'}`}
                  >
                    {tag}
                  </Text>
                </View>
              </PressableFeedback>
            );
          })}
        </View>
      )}
      {!isFull && (
        <View className="flex-row items-end gap-3">
          <View className="flex-1">
            <FormField
              control={control}
              kind="name"
              label={t('newTag')}
              name="tag"
              onReturn={{ send: addTyped }}
            />
          </View>
          <Button onPress={addTyped} size="lg" variant="secondary">
            {t('addTag')}
          </Button>
        </View>
      )}
    </View>
  );
}
