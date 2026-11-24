import { zodResolver } from '@hookform/resolvers/zod';
import {
  organizationProfileSchema,
  PROFILE_LINKS_MAX,
  type OrganizationProfile,
} from '@mela/contracts';
import { Icon } from '@mela/native/ui/icon';
import { Button, LinkButton, PressableFeedback } from 'heroui-native';
import { useState } from 'react';
import { useFieldArray, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, FormGroup, Notice } from '../../shared/form-parts';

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

/**
 * Up to five links, rows of a group each with a way to take it off, and "Add a link" on the
 * group's own heading line, one more at a time (decision 1080).
 */
function Links({ control }: LinksProps) {
  const t = useTranslations('orgProfile');
  const { fields, append, remove } = useFieldArray({ control, name: 'links' });

  return (
    <FormGroup
      action={
        fields.length < PROFILE_LINKS_MAX ? (
          <LinkButton
            onPress={() => {
              append({ url: 'https://' });
            }}
          >
            <LinkButton.Label className="text-sm">{t('addLink')}</LinkButton.Label>
          </LinkButton>
        ) : undefined
      }
      footer={t('linksHint')}
      title={t('links')}
    >
      {fields.map((field, index) => (
        <View className="flex-row items-center pr-2" key={field.id}>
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
            className="size-11 items-center justify-center"
            hitSlop={6}
            onPress={() => {
              remove(index);
            }}
          >
            <Icon name="delete" size={18} tone="danger" />
          </PressableFeedback>
        </View>
      ))}
    </FormGroup>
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
      <FormGroup footer={t('aboutHint')}>
        <FormField control={control} kind="paragraph" label={t('about')} name="about" />
      </FormGroup>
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
