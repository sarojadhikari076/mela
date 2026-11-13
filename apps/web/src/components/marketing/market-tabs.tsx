'use client';

import { Tabs } from '@heroui/react';
import { useBrowserValue } from '@mela/ui';
import { useState, type Key, type ReactNode } from 'react';

import { DEFAULT_MARKET, isMarketId, marketForTimeZone, type MarketId } from '../../lib/markets';

/**
 * The market a visitor most likely sells in: the one a link names (`/pricing#gb`, for a post aimed
 * at organisers in the UK), else their timezone's. Read once in the browser; the server renders
 * the default, Nepal (decision 582).
 */
function readHint(): MarketId | null {
  const named = window.location.hash.slice(1);

  if (isMarketId(named)) {
    return named;
  }

  return marketForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export type MarketTabsProps = {
  label: string;
  markets: readonly { id: MarketId; label: string }[];
  /** Each market's plans and calculator, drawn on the server. */
  panels: Readonly<Record<MarketId, ReactNode>>;
};

/**
 * One tab per market. Choosing one puts it in the address, so the page can be shared open at it.
 * HeroUI's Tabs, so the arrow keys, Home and End move between markets as a tab list should.
 */
export function MarketTabs({ label, markets, panels }: MarketTabsProps) {
  const hint = useBrowserValue(readHint, null);
  const [chosen, setChosen] = useState<MarketId | null>(null);
  const selected = chosen ?? hint ?? DEFAULT_MARKET;

  const choose = (key: Key) => {
    const id = String(key);

    if (isMarketId(id)) {
      setChosen(id);
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  return (
    <Tabs className="w-full" selectedKey={selected} onSelectionChange={choose}>
      {/* Seven names don't fit a phone, so the list scrolls sideways inside its own box rather
          than the page doing so. */}
      <Tabs.ListContainer className="w-full max-w-full overflow-x-auto">
        <Tabs.List aria-label={label} className="w-max">
          {markets.map(({ id, label: name }) => (
            <Tabs.Tab key={id} className="whitespace-nowrap" id={id}>
              {name}
              <Tabs.Indicator />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
      {markets.map(({ id }) => (
        <Tabs.Panel key={id} className="px-0 pt-8" id={id}>
          {panels[id]}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}
