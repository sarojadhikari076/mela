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
import { BRAND_COLOR_IDS, type BrandColorId } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

export type BrandColorFormProps = {
  organizationId: string;
  brandColor: BrandColorId;
  canEdit: boolean;
};

/**
 * One colour, from ten that are known to be readable. It saves as soon as it's picked, because
 * the whole dashboard repaints in it: the choice shows itself, so a Save button would only put a
 * step between the organiser and the answer they're looking for.
 *
 * The swatch is drawn from `--accent` inside a `data-brand` scope rather than from a hex here, so
 * there is one definition of each colour and the swatch can't drift from the page it stands for.
 */
export function BrandColorForm({ organizationId, brandColor, canEdit }: BrandColorFormProps) {
  const t = useTranslations('settings.brand');
  const sayProblem = useProblem();
  const router = useRouter();
  const [chosen, setChosen] = useState<BrandColorId>(brandColor);
  const [error, setError] = useState<string | null>(null);

  async function choose(next: BrandColorId) {
    const previous = chosen;

    setChosen(next);
    setError(null);

    const result = await attempt(() =>
      organizationsControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId },
        body: { brandColor: next },
      }),
    );

    if (result.ok) {
      toast.success(t('saved', { colour: t(`colours.${next}`) }));
      router.refresh();
    } else {
      setChosen(previous);
      setError(sayProblem(result));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Problem message={error} />}
      <RadioGroup
        className="gap-3"
        isDisabled={!canEdit}
        value={chosen}
        onChange={(value) => void choose(value as BrandColorId)}
      >
        <Label>{t('label')}</Label>
        <Description>{t('description')}</Description>
        <div className="flex flex-wrap gap-2">
          {BRAND_COLOR_IDS.map((id) => (
            // `Radio` is only the field wrapper. `Radio.Content` is the radio itself, so the
            // swatch has to live inside it or there is nothing to click (doc 04).
            <Radio key={id} data-brand={id} value={id}>
              <Radio.Content className="gap-2 rounded-lg border border-border bg-surface py-1.5 pr-3 pl-2 transition-colors data-focus-visible:ring-2 data-focus-visible:ring-focus data-selected:border-accent">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  {chosen === id && <Check aria-hidden className="size-3" />}
                </span>
                {t(`colours.${id}`)}
              </Radio.Content>
            </Radio>
          ))}
        </div>
      </RadioGroup>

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
    </div>
  );
}
