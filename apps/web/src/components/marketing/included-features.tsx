import {
  ArrowDownToLine,
  Calendar,
  CircleQuestion,
  Envelope,
  Layers,
  ListCheck,
  Lock,
  PersonPlus,
  Persons,
  ShieldCheck,
  Tag,
  Ticket,
} from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import type { ComponentType, SVGProps } from 'react';

import { Container, SectionHeading } from './layout';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const INCLUDED = [
  { key: 'promo', icon: Tag },
  { key: 'addOns', icon: Layers },
  { key: 'releases', icon: Ticket },
  { key: 'guests', icon: PersonPlus },
  { key: 'emails', icon: Envelope },
  { key: 'roles', icon: Persons },
  { key: 'audit', icon: ListCheck },
  { key: 'scheduled', icon: Calendar },
  { key: 'exports', icon: ArrowDownToLine },
  { key: 'issues', icon: CircleQuestion },
  { key: 'private', icon: Lock },
  { key: 'noGates', icon: ShieldCheck },
] as const satisfies readonly { key: string; icon: Icon }[];

export function IncludedFeatures() {
  const t = useTranslations('marketing.included');

  return (
    <section aria-labelledby="included-title" className="border-b border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading eyebrow={t('eyebrow')} id="included-title" title={t('title')}>
          {t('lead')}
        </SectionHeading>
        <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map(({ key, icon: ItemIcon }) => (
            <li key={key} className="reveal flex gap-4">
              <ItemIcon aria-hidden className="mt-1 size-5 shrink-0 text-accent" />
              <div className="flex flex-col gap-1">
                <Heading level={3} className="font-semibold">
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
