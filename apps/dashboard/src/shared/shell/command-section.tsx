'use client';

import { Header, KbdContent, KbdRoot, Label, ListBox, ListBoxSection } from '@heroui/react';
import type { ReactNode } from 'react';

import type { NavIcon } from '../../lib/navigation';

export type CommandItem = {
  id: string;
  label: string;
  /** Extra text to match on, such as an event's city. */
  keywords?: string;
  detail?: string;
  icon: NavIcon;
};

export type CommandSectionProps = { title: string; items: CommandItem[] };

export function CommandSection({ title, items }: CommandSectionProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <ListBoxSection>
      <Header>{title}</Header>
      {items.map(({ id, label, keywords, detail, icon: Icon }) => (
        <ListBox.Item key={id} id={id} textValue={`${label} ${keywords ?? ''}`}>
          <Icon aria-hidden className="size-4 shrink-0 text-muted" />
          <Label className="min-w-0 flex-1 truncate">{label}</Label>
          {detail && <span className="shrink-0 text-xs text-muted">{detail}</span>}
        </ListBox.Item>
      ))}
    </ListBoxSection>
  );
}

export type HintProps = { keys: string; children: ReactNode };

export function Hint({ keys, children }: HintProps) {
  return (
    <span className="flex items-center gap-1.5">
      <KbdRoot>
        <KbdContent>{keys}</KbdContent>
      </KbdRoot>
      {children}
    </span>
  );
}
