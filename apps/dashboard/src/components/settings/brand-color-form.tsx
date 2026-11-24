'use client';

import { Check } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  Description,
  Label,
  Paragraph,
  Radio,
  RadioGroup,
  toast,
} from '@heroui/react';
import { attempt, organizationsControllerUpdate } from '@mela/api-client';
import { BRAND_COLOR_IDS, brandColorId, type BrandColorId } from '@mela/contracts';
import { Form } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { SaveBar } from '../../shared/forms/save-bar';

export type BrandColorFormProps = {
  organizationId: string;
  brandColor: BrandColorId;
};

type BrandValues = { brandColor: BrandColorId };

/**
 * One colour, from ten that are known to be readable, saved with the page's one save bar
 * (decision 842). The preview under the swatches repaints as soon as one is picked, so the choice
 * still shows itself before it is kept; the rest of the dashboard follows once it is saved.
 *
 * The swatch is drawn from `--accent` inside a `data-brand` scope rather than from a hex here, so
 * there is one definition of each colour and the swatch can't drift from the page it stands for.
 */
export function BrandColorForm({ organizationId, brandColor }: BrandColorFormProps) {
  const t = useTranslations('settings.brand');
  const sayProblem = useProblem();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, formState, handleSubmit, reset } = useForm<BrandValues>({
    defaultValues: { brandColor },
  });
  const chosen = useWatch({ control, name: 'brandColor' });

  async function save({ brandColor: next }: BrandValues) {
    setProblem(null);

    const result = await attempt(() =>
      organizationsControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId },
        body: { brandColor: next },
      }),
    );

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    reset({ brandColor: next });
    toast.success(t('saved', { colour: t(`colours.${next}`) }));
    router.refresh();
  }

  return (
    <Form
      className="flex flex-col gap-5"
      validationBehavior="aria"
      onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
    >
      <Controller
        control={control}
        name="brandColor"
        render={({ field }) => (
          // Spaced as every field is: label, the swatches, then the description (decision 902).
          <RadioGroup
            className="gap-1"
            name={field.name}
            value={field.value}
            onChange={(value) => {
              field.onChange(brandColorId(value));
            }}
          >
            <Label>{t('label')}</Label>
            <div className="flex flex-wrap gap-2">
              {BRAND_COLOR_IDS.map((id) => (
                // `Radio` is only the field wrapper. `Radio.Content` is the radio itself, so the
                // swatch has to live inside it or there is nothing to click (doc 04).
                <Radio key={id} className="mt-0" data-brand={id} value={id}>
                  <Radio.Content className="gap-2 rounded-lg border border-border bg-surface py-1.5 pr-3 pl-2 transition-colors data-focus-visible:ring-2 data-focus-visible:ring-focus data-selected:border-accent">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                      {field.value === id && <Check aria-hidden className="size-3" />}
                    </span>
                    {t(`colours.${id}`)}
                  </Radio.Content>
                </Radio>
              ))}
            </div>
            <Description>{t('description')}</Description>
          </RadioGroup>
        )}
      />

      <div className="flex flex-col gap-2" data-brand={chosen}>
        <Paragraph size="xs" className="font-medium text-muted">
          {t('preview')}
        </Paragraph>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-4">
          <Button size="sm">{t('getTickets')}</Button>
          <Button size="sm" variant="secondary">
            {t('share')}
          </Button>
          <Chip color="accent" size="sm" variant="soft">
            {t('onSale')}
          </Chip>
          <span className="text-sm text-accent-soft-foreground">{t('link')}</span>
        </div>
      </div>

      <SaveBar
        formState={formState}
        problem={problem}
        onDiscard={() => {
          setProblem(null);
          reset({ brandColor });
        }}
      />
    </Form>
  );
}
