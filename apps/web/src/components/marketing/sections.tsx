import { Heading, Paragraph } from '@heroui/react';
import type { ComponentType, ReactNode, SVGProps } from 'react';

import { Container, Eyebrow, SecondaryLink, SectionHeading, StartLink } from './layout';

/**
 * The sections the organiser pages are built from, so the steps on three pages, or the details on
 * two, are one piece of markup each and can't drift apart (decision 581).
 */

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

export type PageHeroProps = {
  eyebrow: string;
  title: string;
  lead: string;
  /** The second button, beside Start selling. */
  secondary: { href: string; label: string };
  visual: ReactNode;
};

/**
 * The top of an organiser page below the overview: shorter than the front doors' hero and with no
 * field, because the visitor has already arrived, but the same glow, type and pair of buttons.
 */
export function PageHero({ eyebrow, title, lead, secondary, visual }: PageHeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-separator">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 h-[30rem] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--accent)_22%,transparent),transparent_65%)]"
      />
      <Container className="relative grid grid-cols-1 items-center gap-14 py-16 sm:py-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col items-start gap-7">
          <Eyebrow>{eyebrow}</Eyebrow>
          {/* A step below the overview's 7xl: these headlines are longer, and the overview is the
              front door. */}
          <Heading level={1} className="text-5xl leading-[0.95] text-balance sm:text-6xl">
            {title}
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">{lead}</Paragraph>
          <div className="flex flex-wrap gap-3">
            <StartLink />
            <SecondaryLink href={secondary.href}>{secondary.label}</SecondaryLink>
          </div>
        </div>
        {visual}
      </Container>
    </section>
  );
}

export type Step = { title: string; text: string };

export type StepListProps = {
  id: string;
  eyebrow: string;
  title: string;
  steps: readonly Step[];
};

/** Numbered steps in one bordered row, two by two on a tablet and stacked on a phone. */
export function StepList({ id, eyebrow, title, steps }: StepListProps) {
  const columns = steps.length === 3 ? 'lg:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4';

  return (
    <section aria-labelledby={id} className="border-b border-separator">
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading eyebrow={eyebrow} id={id} title={title} />
        <ol
          className={`reveal grid gap-px overflow-hidden rounded-xl border border-separator bg-separator ${columns}`}
        >
          {steps.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-3 bg-background p-6 sm:p-8">
              <span className="font-mono text-sm text-accent tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <Heading level={3} className="text-lg font-semibold">
                {step.title}
              </Heading>
              <Paragraph size="sm" className="text-pretty text-muted">
                {step.text}
              </Paragraph>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

export type Detail = { term: string; text: string };

export type DetailListProps = {
  id: string;
  eyebrow: string;
  title: string;
  details: readonly Detail[];
  /** Terms that are figures, such as "1 of 100", set large so they carry the section. */
  figures?: boolean;
};

/** A heading on the left and short definitions on the right, for what a page's feature does. */
export function DetailList({ id, eyebrow, title, details, figures = false }: DetailListProps) {
  return (
    <section aria-labelledby={id} className="border-b border-separator">
      <Container className="grid grid-cols-1 gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <SectionHeading eyebrow={eyebrow} id={id} title={title} />
        <dl className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2">
          {details.map(({ term, text }) => (
            <div key={term} className="reveal flex flex-col gap-1 border-t border-separator pt-4">
              <dt
                className={
                  figures ? 'text-3xl font-semibold tracking-tight tabular-nums' : 'font-semibold'
                }
              >
                {term}
              </dt>
              <dd className="text-sm text-pretty text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}

export type Fact = { value: string; label: string };

export type FactRowProps = { label: string; facts: readonly Fact[] };

/** Four figures with a line each, ruled between them: two by two on a phone. */
export function FactRow({ label, facts }: FactRowProps) {
  return (
    <section aria-label={label} className="border-b border-separator">
      <Container>
        <dl className="grid grid-cols-2 lg:grid-cols-4">
          {facts.map(({ value, label: text }, index) => (
            <div
              key={text}
              className={`reveal flex flex-col gap-2 py-8 pr-6 ${index > 0 ? 'lg:border-l lg:border-separator lg:pl-8' : ''} ${index % 2 === 1 ? 'border-l border-separator pl-6 lg:pl-8' : ''} ${index > 1 ? 'border-t border-separator lg:border-t-0' : ''}`}
            >
              <dt className="order-2 text-sm text-pretty text-muted">{text}</dt>
              <dd className="order-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}

export type Card = {
  title: string;
  text: string;
  icon?: Icon;
  /** A small label in the corner, such as Coming soon. */
  tag?: string;
  /** A list under the text, such as the ways to pay in one place. */
  items?: readonly string[];
};

export type CardGridProps = {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
  cards: readonly Card[];
  /** Two, three or four across on a wide screen. */
  columns?: 2 | 3 | 4;
  className?: string;
};

const COLUMNS = {
  2: 'sm:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
} as const;

/** Cards on borders, with no shadow (doc 04's Elevation): who it's for, ways to pay, what's next. */
export function CardGrid({
  id,
  eyebrow,
  title,
  lead,
  cards,
  columns = 4,
  className = '',
}: CardGridProps) {
  return (
    <section aria-labelledby={id} className={`border-b border-separator ${className}`}>
      <Container className="flex flex-col gap-12 py-16 sm:py-24">
        <SectionHeading eyebrow={eyebrow} id={id} title={title}>
          {lead}
        </SectionHeading>
        <ul className={`grid grid-cols-1 gap-4 ${COLUMNS[columns]}`}>
          {cards.map(({ title: cardTitle, text, icon: CardIcon, tag, items }) => (
            <li
              key={cardTitle}
              className="reveal flex flex-col gap-3 rounded-xl border border-separator bg-surface p-6 text-surface-foreground"
            >
              {(CardIcon !== undefined || tag !== undefined) && (
                <div className="flex items-start justify-between gap-3">
                  {CardIcon !== undefined && (
                    <span className="grid size-10 place-items-center rounded-lg bg-accent/12 text-accent">
                      <CardIcon aria-hidden className="size-5" />
                    </span>
                  )}
                  {tag !== undefined && (
                    <span className="chip ml-auto rounded-full border border-separator px-2 py-0.5 text-xs text-muted">
                      {tag}
                    </span>
                  )}
                </div>
              )}
              <Heading level={3} className="text-lg font-semibold text-balance">
                {cardTitle}
              </Heading>
              {items !== undefined && (
                <ul className="flex flex-col gap-1.5 text-sm font-medium">
                  {items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              <Paragraph size="sm" className="text-pretty text-muted">
                {text}
              </Paragraph>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export type SplitSectionProps = {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
  /** A figure beside the prose. Without one, the heading sits beside the prose instead. */
  visual?: ReactNode;
  flip?: boolean;
};

/** Prose beside a figure, as the feature rows are, for a page's own deeper sections. */
export function SplitSection({
  id,
  eyebrow,
  title,
  children,
  visual,
  flip = false,
}: SplitSectionProps) {
  const prose = (
    <div className="flex max-w-xl flex-col gap-4 text-lg text-pretty text-muted">{children}</div>
  );

  if (visual === undefined) {
    return (
      <section aria-labelledby={id} className="border-b border-separator">
        <Container className="grid grid-cols-1 gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
          <SectionHeading eyebrow={eyebrow} id={id} title={title} />
          <div className="reveal self-end">{prose}</div>
        </Container>
      </section>
    );
  }

  return (
    <section aria-labelledby={id} className="border-b border-separator">
      <Container className="grid grid-cols-1 items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
        <div className={`flex flex-col gap-5 ${flip ? 'lg:order-2' : ''}`}>
          <SectionHeading eyebrow={eyebrow} id={id} title={title} />
          {prose}
        </div>
        <div className={`reveal ${flip ? 'lg:order-1' : ''}`}>{visual}</div>
      </Container>
    </section>
  );
}
