'use client';

import { QrCode, ShoppingCart } from '@gravity-ui/icons';
import { Tabs } from '@heroui/react';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

export type DoorMode = 'scan' | 'sell';

const MODES = [
  { id: 'scan', icon: QrCode },
  { id: 'sell', icon: ShoppingCart },
] as const;

export type ModeTabsProps = {
  mode: DoorMode;
  onChange: (mode: DoorMode) => void;
  /** The open mode's screen. Only it is drawn; the other mode's flow takes over on a change. */
  children: ReactNode;
};

/**
 * Scanning and selling, for someone who works the gate and the box office: the scanner's own
 * bottom bar, at the bottom where a thumb reaches it and as big as the scanner's for gloves.
 */
export function ModeTabs({ mode, onChange, children }: ModeTabsProps) {
  const t = useTranslations('mode');

  return (
    <Tabs
      className="flex min-h-0 flex-1 flex-col gap-0"
      selectedKey={mode}
      onSelectionChange={(key) => {
        const chosen = MODES.find(({ id }) => id === key);

        if (chosen) {
          onChange(chosen.id);
        }
      }}
    >
      {/* First, as React Aria needs the tabs before their panel, and drawn last by `order`. */}
      <Tabs.ListContainer className="order-last pb-[env(safe-area-inset-bottom)]">
        <Tabs.List aria-label={t('label')} className="w-full">
          {MODES.map(({ id, icon: Icon }) => (
            <Tabs.Tab key={id} className="h-16 flex-1 gap-2 text-lg font-semibold" id={id}>
              <Icon aria-hidden />
              {t(id)}
              <Tabs.Indicator />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel className="flex min-h-0 flex-1 flex-col overflow-y-auto" id={mode}>
        {children}
      </Tabs.Panel>
    </Tabs>
  );
}
