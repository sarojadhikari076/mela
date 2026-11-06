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
import { attempt, organizationsControllerUpdate } from '@ticketpulse/api-client';
import { BRAND_COLORS, BRAND_COLOR_IDS, type BrandColorId } from '@ticketpulse/contracts';
import { Problem } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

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
      toast.success(`Brand colour set to ${BRAND_COLORS[next].label}`);
      router.refresh();
    } else {
      setChosen(previous);
      setError(result.message);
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
        <Label>Brand colour</Label>
        <Description>
          Accents your event pages, your emails and this dashboard. Every colour here is checked for
          readability, so buyers can always read the button.
        </Description>
        <div className="flex flex-wrap gap-2">
          {BRAND_COLOR_IDS.map((id) => (
            // `Radio` is only the field wrapper. `Radio.Content` is the radio itself, so the
            // swatch has to live inside it or there is nothing to click (doc 04).
            <Radio key={id} data-brand={id} value={id}>
              <Radio.Content className="gap-2 rounded-lg border border-border bg-surface py-1.5 pr-3 pl-2 transition-colors data-focus-visible:ring-2 data-focus-visible:ring-focus data-selected:border-accent">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  {chosen === id && <Check aria-hidden className="size-3" />}
                </span>
                {BRAND_COLORS[id].label}
              </Radio.Content>
            </Radio>
          ))}
        </div>
      </RadioGroup>

      <div className="flex flex-col gap-2" data-brand={chosen}>
        <Paragraph size="xs" className="font-medium text-muted">
          Preview
        </Paragraph>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-4">
          <Button size="sm">Get tickets</Button>
          <Button size="sm" variant="secondary">
            Share
          </Button>
          <Chip color="accent" size="sm" variant="soft">
            On sale
          </Chip>
          <span className="text-sm text-accent-soft-foreground">A link in a sentence</span>
        </div>
      </div>
    </div>
  );
}
