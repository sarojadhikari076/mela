'use client';

import { FloppyDisk, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Form, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, organizationsControllerSetProfile } from '@mela/api-client';
import {
  organizationProfileSchema,
  PROFILE_LINKS_MAX,
  type OrganizationProfile,
} from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFieldArray, useForm, type Control } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver } from '../../lib/browser/use-resolver';

/** Links as objects, which is what a field array keeps track of; the API takes plain strings. */
const formSchema = z.strictObject({
  about: organizationProfileSchema.shape.about,
  links: z
    .array(z.object({ url: organizationProfileSchema.shape.links.element }))
    .max(PROFILE_LINKS_MAX),
});

type ProfileValues = z.infer<typeof formSchema>;

const RESOLVER = zodResolver(formSchema);

type ProfileLinksProps = { control: Control<ProfileValues>; canEdit: boolean };

/** Up to five links, each its own field, added and removed one at a time. */
function ProfileLinks({ control, canEdit }: ProfileLinksProps) {
  const t = useTranslations('settings.profile');
  const { fields, append, remove } = useFieldArray({ control, name: 'links' });

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">{t('links')}</legend>
      {fields.map((field, index) => (
        <div key={field.id} className="flex items-end gap-2">
          <FormTextField
            control={control}
            isDisabled={!canEdit}
            label={t('link', { number: index + 1 })}
            name={`links.${index}.url`}
            type="url"
          />
          <Button
            isIconOnly
            aria-label={t('removeLink', { number: index + 1 })}
            className="mb-1"
            isDisabled={!canEdit}
            variant="ghost"
            onPress={() => {
              remove(index);
            }}
          >
            <TrashBin aria-hidden />
          </Button>
        </div>
      ))}
      <Paragraph size="sm" className="text-muted">
        {t('linksHint')}
      </Paragraph>
      <Button
        className="self-start"
        isDisabled={!canEdit || fields.length >= PROFILE_LINKS_MAX}
        variant="secondary"
        onPress={() => {
          append({ url: 'https://' });
        }}
      >
        <Plus aria-hidden />
        {t('addLink')}
      </Button>
    </fieldset>
  );
}

export type OrganizationProfileFormProps = {
  organizationId: string;
  profile: OrganizationProfile;
  canEdit: boolean;
};

/**
 * What buyers read on the organiser's own page (decision 527): a few lines about them, and where
 * else to find them. The page appears once something they sell is listed.
 */
export function OrganizationProfileForm({
  organizationId,
  profile,
  canEdit,
}: OrganizationProfileFormProps) {
  const t = useTranslations('settings.profile');
  const sayProblem = useProblem();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<ProfileValues>({
    resolver: useResolver(RESOLVER),
    defaultValues: { about: profile.about, links: profile.links.map((url) => ({ url })) },
    mode: 'onTouched',
  });

  async function save({ about, links }: ProfileValues) {
    setFormError(null);

    const result = await attempt(() =>
      organizationsControllerSetProfile({
        client: browserApi,
        path: { orgId: organizationId },
        body: { about, links: links.map(({ url }) => url) },
      }),
    );

    if (!result.ok) {
      setFormError(sayProblem(result));
      return;
    }

    reset({ about, links });
    toast.success(t('saved'));
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      {formError && <Problem message={formError} />}
      <FormTextField
        multiline
        control={control}
        description={t('aboutHint')}
        isDisabled={!canEdit}
        isRequired={false}
        label={t('about')}
        name="about"
      />
      <ProfileLinks canEdit={canEdit} control={control} />
      {canEdit && (
        <PendingButton
          icon={FloppyDisk}
          className="self-start"
          isPending={formState.isSubmitting}
          type="submit"
        >
          {t('submit')}
        </PendingButton>
      )}
    </Form>
  );
}
