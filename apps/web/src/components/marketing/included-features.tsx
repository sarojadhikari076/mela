import { Check } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { Container, SectionHeading } from './layout';

const INCLUDED = [
  'live',
  'promo',
  'addOns',
  'releases',
  'guests',
  'emails',
  'roles',
  'audit',
  'scheduled',
  'exports',
  'issues',
  'private',
  'brand',
  'access',
  'noGates',
] as const;

/** One compact checklist, which answers "is X extra?" faster than cards do. */
export function IncludedFeatures() {
  const t = useTranslations('marketing.included');

  return (
    <section aria-labelledby="included-title" className="border-b border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading eyebrow={t('eyebrow')} id="included-title" title={t('title')}>
          {t('lead')}
        </SectionHeading>
        <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map((key) => (
            <li key={key} className="reveal flex gap-3">
              <Check aria-hidden className="mt-1 size-4 shrink-0 text-success" />
              <div className="flex flex-col gap-1">
                <Heading level={3} className="text-base font-semibold">
                  {t(`items.${key}.title`)}
                </Heading>
                <Paragraph size="sm" className="text-pretty text-muted">
                  {t(`items.${key}.text`)}
                </Paragraph>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
