'use client';

import { Label, ListBox, Select } from '@heroui/react';
import { START_PAGES, type StartPage } from '@mela/contracts';
import { ThemeSegment } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { LanguageSegment } from '../../shared/shell/language-segment';

import { useSavePreferences } from './use-save-preferences';

type RowProps = { label: string; note: string; children: ReactNode };

/** A setting's name and what it applies to on the left, its control on the right. */
function Row({ label, note, children }: RowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-sm font-medium">{label}</dt>
        <dd className="text-xs text-muted">{note}</dd>
      </div>
      {children}
    </div>
  );
}

export type PreferencesProps = {
  startPage: StartPage;
  /** The start pages the person's organisations have: Calendar only where one is a venue. */
  startPages: readonly StartPage[];
};

/**
 * How the dashboard reads to this person (decision 845). Language and start page are kept on the
 * account and follow them; the theme is this browser's. Each saves as it changes.
 */
export function Preferences({ startPage, startPages }: PreferencesProps) {
  const t = useTranslations('accountPage.preferences');
  const menu = useTranslations('account');
  const save = useSavePreferences();
  const [chosen, setChosen] = useState<StartPage>(startPage);

  async function choose(next: StartPage) {
    const previous = chosen;

    setChosen(next);

    if (!(await save({ startPage: next }))) {
      setChosen(previous);
    }
  }

  return (
    <dl className="flex flex-col divide-y divide-separator">
      <Row label={menu('language')} note={t('languageNote')}>
        <LanguageSegment />
      </Row>
      <Row label={menu('theme')} note={t('themeNote')}>
        <ThemeSegment
          labels={{
            theme: menu('theme'),
            system: menu('system'),
            light: menu('light'),
            dark: menu('dark'),
          }}
        />
      </Row>
      {startPages.length > 1 && (
        <Row label={t('startPage')} note={t('startPageNote')}>
          <Select
            className="w-44"
            value={chosen}
            onChange={(value) => {
              const next = START_PAGES.find((page) => page === value);

              if (next && next !== chosen) {
                void choose(next);
              }
            }}
          >
            <Label className="sr-only">{t('startPage')}</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {startPages.map((page) => (
                  <ListBox.Item key={page} id={page} textValue={t(`startPages.${page}`)}>
                    {t(`startPages.${page}`)}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </Row>
      )}
    </dl>
  );
}
