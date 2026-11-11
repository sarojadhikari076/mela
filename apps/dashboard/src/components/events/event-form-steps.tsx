'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Card, Form, Paragraph, Tabs } from '@heroui/react';
import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import type { UseFormTrigger } from 'react-hook-form';

import { TabList, type UrlTab } from '../../shared/url-tabs';

import { fieldsIn, NO_FORM_TAB, type EventFormValues } from './event-form-values';

export type TabCardProps = { title: string; children: ReactNode; footer?: ReactNode };

/**
 * One tab's fields, on a card, at a width that's comfortable to read.
 *
 * Saving belongs **on the card**, under a rule at its foot, rather than loose on the page below
 * it: the button acts on these fields, and a control that sits outside the thing it changes reads
 * as belonging to the page. The rule is full-bleed, so it meets both edges of the card instead of
 * stopping short inside the padding.
 *
 * **The card is the width of its fields.** A full-width card with the fields capped inside it
 * puts its right edge far past the last field and leaves Save changes in empty space. A card is
 * the box around a thing, so it is the size of the thing; then a footer button lines up with the
 * fields wherever it sits, and Back and Create event can sit at the end of the row the way a
 * wizard's buttons do.
 */
export function TabCard({ title, children, footer }: TabCardProps) {
  return (
    <Card className="max-w-3xl gap-5 p-5">
      <Paragraph size="sm" className="text-muted">
        {title}
      </Paragraph>
      <div className="flex flex-col gap-4">{children}</div>
      {Boolean(footer) && (
        <div className="-mx-5 -mb-5 flex flex-col gap-4 border-t border-separator px-5 py-4">
          {footer}
        </div>
      )}
    </Card>
  );
}

export type FormGroup = { title: string; body: ReactNode };

export type StepsFormProps = {
  tabs: readonly UrlTab[];
  tab: string;
  selectTab: (id: string) => void;
  groups: Record<string, FormGroup>;
  /** The tab strip's accessible name. */
  label: string;
  problem: ReactNode;
  saveButton: (className: string) => ReactNode;
  trigger: UseFormTrigger<EventFormValues>;
  submit: ComponentProps<typeof Form>['onSubmit'];
};

/**
 * Creating an event, one question at a time.
 *
 * Thirteen fields in two columns is a form someone bounces off. Split, it is three short
 * questions -- what it is, when and where, how it sells -- and the research is consistent that a
 * long form grouped into steps completes better than the same fields on one screen, while a
 * *short* one does worse. This one is long enough to qualify.
 *
 * Two decisions worth keeping:
 *
 * **The steps are the Settings tabs.** Not a new grouping invented for the wizard: the same three
 * ids, labels, icons and field map that `/settings` uses. Someone who created an event here
 * already knows where every field lives when they come back to change it, and the two cannot
 * drift, because `fieldsIn` reads the map the tabs route errors with.
 *
 * **They are navigable, not locked.** A wizard costs clicks, and that cost falls hardest on the
 * organiser creating their tenth event, who knows exactly what they want. The tab strip stays
 * live, so they can jump; Next is for the person who wants to be walked through it. Leaving a
 * step forward validates only that step's fields, which is the real win here -- being told about
 * a problem where you made it, rather than thirteen at the end.
 */
export function StepsForm({
  tabs,
  tab,
  selectTab,
  groups,
  label,
  problem,
  saveButton,
  trigger,
  submit,
}: StepsFormProps) {
  const t = useTranslations('eventForm');
  const stepIds = tabs.filter(({ id }) => id !== NO_FORM_TAB).map(({ id }) => id);
  const index = Math.max(0, stepIds.indexOf(tab));

  async function goNext() {
    const step = stepIds[index];

    if (step && (await trigger(fieldsIn(step)))) {
      selectTab(stepIds[index + 1] ?? step);
    }
  }

  const footerFor = (at: number) => (
    <>
      {problem}
      <div className="flex flex-wrap items-center gap-2">
        <Paragraph size="sm" className="text-muted">
          {t('step', { current: at + 1, total: stepIds.length })}
        </Paragraph>
        <div className="ms-auto flex items-center gap-2">
          {at > 0 && (
            <Button
              variant="secondary"
              onPress={() => {
                selectTab(stepIds[at - 1] ?? 'details');
              }}
            >
              <ArrowLeft aria-hidden />
              {t('back')}
            </Button>
          )}
          {at === stepIds.length - 1 ? (
            saveButton('')
          ) : (
            <Button onPress={() => void goNext()}>
              {t('next')}
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <Form className="flex flex-col gap-4" validationBehavior="aria" onSubmit={submit}>
      <Tabs
        className="w-full"
        selectedKey={tab}
        onSelectionChange={(key) => {
          selectTab(String(key));
        }}
      >
        <TabList label={label} tabs={tabs} />
        {stepIds.map((id, at) => (
          <Tabs.Panel key={id} className="px-0 pt-4" id={id}>
            <TabCard footer={footerFor(at)} title={groups[id]?.title ?? ''}>
              {groups[id]?.body}
            </TabCard>
          </Tabs.Panel>
        ))}
      </Tabs>
    </Form>
  );
}
