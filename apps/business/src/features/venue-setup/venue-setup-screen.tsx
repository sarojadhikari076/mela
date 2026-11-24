import type { VenueSetup } from '@mela/contracts';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import type { IconName } from '@mela/native/ui/icon';
import { Notice } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import type { RowMenu } from '@mela/native/ui/row-actions';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useTranslations } from 'use-intl';

import { useVenueDetails } from './venue-details';

/** A part of the venue that is a list of things, each opening its own form. */
export type VenuePart = 'hall' | 'shift' | 'package' | 'addOn' | 'peak';

/** What a row names to be removed. */
export type RemovedItem = { id: string; name: string };

export type VenueSetupScreenProps = {
  /** Undefined while read. */
  setup: VenueSetup | undefined;
  failed: boolean;
  onRetry: () => void;
  /** An owner or an admin, who change it (decision 671); anyone else reads it. */
  canEdit: boolean;
  /** Opens a thing's form, or a new one's when there's no id. */
  onOpen: (part: VenuePart, id?: string) => void;
  /** Removes a thing after asking, from its row's menu. */
  onRemove: (part: VenuePart, item: RemovedItem, body: string) => void;
  onOpenTerms: () => void;
  /** Morning, Whole day and Evening in one press, for a venue with no shifts yet (827). */
  onAddUsualShifts: () => void;
};

type Item = { id: string; name: string };

type PartSectionProps<Thing extends Item> = {
  part: VenuePart;
  icon: IconName;
  items: readonly Thing[];
  detail: (item: Thing) => string;
  canEdit: boolean;
  onOpen: VenueSetupScreenProps['onOpen'];
  onRemove: VenueSetupScreenProps['onRemove'];
  /** The first step offered while there are none, such as the usual shifts in one press. */
  firstStep?: { label: string; onPress: () => void };
};

/** Where each part's words live: `venue.hall`, `venue.shift`, … */
const WORDS = {
  hall: 'hall',
  shift: 'shift',
  package: 'package',
  addOn: 'addOn',
  peak: 'peak',
} as const satisfies Record<VenuePart, string>;

/**
 * One part of the venue as a titled list (decision 1020): its Add on the heading's line, each thing
 * a row that opens its form, and what's still missing as an empty state with the first step.
 */
function PartSection<Thing extends Item>({
  part,
  icon,
  items,
  detail,
  canEdit,
  onOpen,
  onRemove,
  firstStep,
}: PartSectionProps<Thing>) {
  const t = useTranslations(`venue.${WORDS[part]}`);
  const itemWords = useTranslations('venue.items');
  const cancel = useTranslations('slot');
  /** Change or remove, from a long press (decision 1082); a page of settings has no swipes. */
  const menuOf = (item: Thing): RowMenu => ({
    title: item.name,
    cancel: cancel('cancel'),
    actions: [
      {
        label: itemWords('editShort'),
        icon: 'edit',
        onPress: () => {
          onOpen(part, item.id);
        },
      },
      {
        label: itemWords('removeShort'),
        icon: 'delete',
        isDestructive: true,
        onPress: () => {
          onRemove(part, item, t('removeBody'));
        },
      },
    ],
  });

  return (
    <Section
      action={
        canEdit
          ? {
              label: t('add'),
              icon: 'add',
              onPress: () => {
                onOpen(part);
              },
            }
          : undefined
      }
      footer={t('description')}
      title={t('title')}
    >
      {items.length === 0 ? (
        <EmptyState
          action={canEdit ? firstStep : undefined}
          description={t('emptyHint')}
          icon={icon}
          isInline
          title={t('empty')}
        />
      ) : (
        <ListCard look="inset">
          {items.map((item) => (
            <ListRow
              key={item.id}
              menu={canEdit ? menuOf(item) : undefined}
              onPress={
                canEdit
                  ? () => {
                      onOpen(part, item.id);
                    }
                  : undefined
              }
              subtitle={detail(item)}
              subtitleLines={2}
              title={item.name}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}

type TermsSectionProps = Pick<VenueSetupScreenProps, 'canEdit' | 'onOpenTerms'> & {
  setup: VenueSetup;
};

/** The terms every booking copies: its money and dates, and what a cancellation keeps. */
function TermsSection({ setup, canEdit, onOpenTerms }: TermsSectionProps) {
  const t = useTranslations('venue.terms');
  const words = useTranslations('venueApp');
  const details = useVenueDetails(setup);
  const onPress = canEdit ? onOpenTerms : undefined;

  return (
    <Section footer={t('description')} title={t('title')}>
      <ListCard look="inset">
        {setup.terms === null ? (
          <ListRow
            onPress={onPress}
            subtitle={words('termsNotSaved')}
            subtitleTone="warning"
            title={t('money')}
          />
        ) : (
          <>
            <ListRow
              onPress={onPress}
              subtitle={details.terms(setup.terms)}
              subtitleLines={2}
              title={t('money')}
            />
            <ListRow
              onPress={onPress}
              subtitle={details.tiers(setup.terms)}
              subtitleLines={2}
              title={t('cancellation')}
            />
          </>
        )}
      </ListCard>
    </Section>
  );
}

type SetupStepsProps = { setup: VenueSetup };

/** A new venue's three steps (decision 765): what's still to do, until halls, prices and terms are in. */
function SetupSteps({ setup }: SetupStepsProps) {
  const t = useTranslations('venue.setup');
  const words = useTranslations('venueApp');
  const isDone = {
    halls: setup.halls.length > 0,
    prices: setup.packages.length > 0,
    terms: setup.terms !== null,
  };
  const left = (['halls', 'prices', 'terms'] as const).filter((step) => !isDone[step]);

  if (left.length === 0) {
    return null;
  }

  return (
    <Notice
      description={words('stillToDo', { steps: left.map((step) => t(`steps.${step}`)).join(', ') })}
      icon="hall"
      title={t('title', { done: 3 - left.length, total: 3 })}
      tone="accent"
    />
  );
}

/**
 * Settings › Halls and prices (decision 1020), the dashboard's `/venue` on a phone: the halls and
 * the shifts they're let for, the price card every quote is priced from (packages, add-ons, peak
 * prices), and the booking terms, one page of short lists. Only owners and admins change it.
 */
export function VenueSetupScreen(props: VenueSetupScreenProps) {
  const words = useTranslations('venueApp');

  if (props.setup === undefined) {
    return (
      <SettingsPage>
        {props.failed ? (
          <ErrorState onRetry={props.onRetry} retry={words('retry')} title={words('failed')} />
        ) : (
          <RowsSkeleton rows={6} />
        )}
      </SettingsPage>
    );
  }

  return <VenueSetupLists {...props} setup={props.setup} />;
}

type VenueSetupListsProps = VenueSetupScreenProps & { setup: VenueSetup };

/** The venue once read, part by part. */
function VenueSetupLists(props: VenueSetupListsProps) {
  const t = useTranslations('venue');
  const details = useVenueDetails(props.setup);
  const { setup, canEdit, onOpen } = props;
  const shared = { canEdit, onOpen, onRemove: props.onRemove };

  return (
    <SettingsPage>
      {canEdit ? (
        <SetupSteps setup={setup} />
      ) : (
        <Notice icon="info" isQuiet title={t('readOnly')} />
      )}
      <PartSection {...shared} detail={details.hall} icon="hall" items={setup.halls} part="hall" />
      <PartSection
        {...shared}
        detail={details.shift}
        firstStep={{ label: t('shift.presets'), onPress: props.onAddUsualShifts }}
        icon="clock"
        items={setup.shifts}
        part="shift"
      />
      <PartSection
        {...shared}
        detail={details.package}
        icon="food"
        items={setup.packages}
        part="package"
      />
      <PartSection
        {...shared}
        detail={details.addOn}
        icon="gift"
        items={setup.addOns}
        part="addOn"
      />
      <PartSection
        {...shared}
        detail={details.peak}
        icon="sparkles"
        items={setup.peakPrices}
        part="peak"
      />
      <TermsSection canEdit={canEdit} onOpenTerms={props.onOpenTerms} setup={setup} />
    </SettingsPage>
  );
}
