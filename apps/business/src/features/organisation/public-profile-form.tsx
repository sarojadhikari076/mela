import { zodResolver } from '@hookform/resolvers/zod';
import {
  organizationProfileSchema,
  PROFILE_LINKS_MAX,
  type OrganizationProfile,
} from '@mela/contracts';
import { Icon } from '@mela/native/ui/icon';
import { Button, Description, Label, PressableFeedback } from 'heroui-native';
import { useState } from 'react';
import { useFieldArray, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

/** Links as objects, which is what a field array keeps track of; the API takes plain strings. */
const formSchema = z.strictObject({
  about: organizationProfileSchema.shape.about,
  links: z
    .array(z.object({ url: organizationProfileSchema.shape.links.element }))
    .max(PROFILE_LINKS_MAX),
});

type ProfileValues = z.infer<typeof formSchema>;

const RESOLVER = zodResolver(formSchema);

export type PublicProfileFormProps = {
  profile: OrganizationProfile;
  /** Null once saved, else why not. */
  onSave: (profile: OrganizationProfile) => Promise<string | null>;
};

type LinksProps = { control: Control<ProfileValues> };

/** Up to five links, each its own field with a way to take it off, and one more added at a time. */
function Links({ control }: LinksProps) {
  const t = useTranslations('orgProfile');
  const { fields, append, remove } = useFieldArray({ control, name: 'links' });

  return (
    <View className="gap-3">
      <Label>{t('links')}</Label>
      {fields.map((field, index) => (
        <View className="flex-row items-start gap-2" key={field.id}>
          <View className="flex-1">
            <FormField
              control={control}
              kind="address"
              label={t('link', { number: index + 1 })}
              name={`links.${index}.url`}
            />
          </View>
          <PressableFeedback
            accessibilityLabel={t('removeLink', { number: index + 1 })}
            accessibilityRole="button"
            className="mt-8 size-11 items-center justify-center"
            hitSlop={6}
            onPress={() => {
              remove(index);
            }}
          >
            <Icon name="delete" size={18} tone="danger" />
          </PressableFeedback>
        </View>
      ))}
      <Description>{t('linksHint')}</Description>
      {fields.length < PROFILE_LINKS_MAX && (
        <Button
          className="self-start"
          onPress={() => {
            append({ url: 'https://' });
          }}
          size="sm"
          variant="secondary"
        >
          <Icon name="add" size={15} tone="accent-soft-foreground" />
          <Button.Label>{t('addLink')}</Button.Label>
        </Button>
      )}
    </View>
  );
}

/**
 * Settings › Organisation › Public profile (decision 1021): a few lines about the organisation and
 * up to five links, as the dashboard's, shown on its page once something it sells is listed.
 */
export function PublicProfileForm({ profile, onSave }: PublicProfileFormProps) {
  const t = useTranslations('orgProfile');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<ProfileValues>({
    resolver: RESOLVER,
    defaultValues: { about: profile.about, links: profile.links.map((url) => ({ url })) },
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async ({ about, links }) => {
    setProblem(null);

    const next = { about, links: links.map(({ url }) => url) };
    const answer = await onSave(next);

    if (answer === null) {
      reset({ about, links });
    } else {
      setProblem(answer);
    }
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        control={control}
        description={t('aboutHint')}
        kind="paragraph"
        label={t('about')}
        name="about"
      />
      <Links control={control} />
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void submit();
        }}
      >
        {t('save')}
      </Button>
    </View>
  );
}
