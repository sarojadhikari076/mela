import type { CurrencyCode, PlatformOverview } from '@mela/contracts';
import { ATTENTION_LABELS, describeChange, formatCount, formatMoney } from '@mela/i18n';
import { ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { StatGroup, type StatGroupItem } from '@mela/native/ui/stat';
import type { Href } from 'expo-router';

import { Choice } from '../../shared/choice';

import { attentionHref, consoleGroups } from './console-pages';

export type ConsoleHomeProps = {
  /** Undefined until the API has answered. */
  overview: PlatformOverview | undefined;
  failed: boolean;
  onRetry: () => void;
  onCurrency: (currency: CurrencyCode) => void;
  onOpen: (href: Href) => void;
};

/** The four figures the dashboard's overview leads with, each against the 30 days before. */
function figures({ last30Days, previous30Days, counts }: PlatformOverview): StatGroupItem[] {
  const paid = formatMoney(last30Days.gross);
  const fees = formatMoney(last30Days.platformFee);
  const paidChange = describeChange(
    last30Days.gross.amountMinor,
    previous30Days.gross.amountMinor,
    'en',
  );
  const feesChange = describeChange(
    last30Days.platformFee.amountMinor,
    previous30Days.platformFee.amountMinor,
    'en',
  );
  const ordersChange = describeChange(last30Days.orders, previous30Days.orders, 'en');

  return [
    {
      label: 'Buyers paid',
      value: paid,
      icon: 'money',
      change: paidChange,
      accessibilityLabel: `Buyers paid, ${paid} in 30 days`,
    },
    {
      label: 'Our fees',
      value: fees,
      icon: 'percent',
      change: feesChange,
      accessibilityLabel: `Our fees, ${fees} in 30 days`,
    },
    {
      label: 'Orders',
      value: formatCount(last30Days.orders),
      icon: 'orders',
      change: ordersChange,
      accessibilityLabel: `Orders, ${formatCount(last30Days.orders)} in 30 days`,
    },
    {
      label: 'Selling',
      value: formatCount(counts.activeOrganizations),
      icon: 'organisations',
      accessibilityLabel: `${formatCount(counts.activeOrganizations)} of ${formatCount(counts.organizations)} organisations sold in 30 days`,
    },
  ];
}

type AttentionProps = Pick<ConsoleHomeProps, 'onOpen'> & {
  items: PlatformOverview['attention'];
};

/** What needs someone now, each opening where it's dealt with; or that nothing does. */
function Attention({ items, onOpen }: AttentionProps) {
  return (
    <Section title="Needs attention">
      <ListCard inset="leading" look="inset">
        {items.length === 0 ? (
          <ListRow
            leading={<IconTile name="checkCircle" tone="success" />}
            title="Nothing needs anyone right now"
          />
        ) : (
          items.map(({ kind, count }) => {
            const href = attentionHref(kind);

            return (
              <ListRow
                key={kind}
                leading={<IconTile name="alert" tone="warning" />}
                onPress={
                  href === null
                    ? undefined
                    : () => {
                        onOpen(href);
                      }
                }
                title={ATTENTION_LABELS[kind](count)}
                titleLines={2}
              />
            );
          })
        )}
      </ListCard>
    </Section>
  );
}

/**
 * Mela's console (decision 1029), the dashboard's `/platform` on a phone, in English as on the
 * web: the last 30 days across every organisation in one currency at a time, what needs someone,
 * and the console's pages in the sidebar's sections.
 */
export function ConsoleHome({ overview, failed, onRetry, onCurrency, onOpen }: ConsoleHomeProps) {
  if (overview === undefined) {
    return (
      <SettingsPage>
        {failed ? (
          <ErrorState onRetry={onRetry} retry="Try again" title="The console couldn’t be read." />
        ) : (
          <RowsSkeleton rows={6} />
        )}
      </SettingsPage>
    );
  }

  return (
    <SettingsPage>
      {overview.currencies.length > 1 && (
        <Choice
          label="Currency"
          onChange={onCurrency}
          options={overview.currencies.map((value) => ({ value, label: value }))}
          value={overview.currency}
        />
      )}
      <StatGroup items={figures(overview)} />
      <Attention items={overview.attention} onOpen={onOpen} />
      {consoleGroups().map(({ title, pages }) => (
        <Section key={title} title={title}>
          <ListCard inset="leading" look="inset">
            {pages.map((page) => (
              <ListRow
                key={page.id}
                leading={<IconTile name={page.icon} />}
                onPress={() => {
                  onOpen(page.href);
                }}
                title={page.title}
              />
            ))}
          </ListCard>
        </Section>
      ))}
    </SettingsPage>
  );
}
