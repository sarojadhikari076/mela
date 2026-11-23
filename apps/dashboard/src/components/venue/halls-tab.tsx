'use client';

import { Clock, LayoutCells } from '@gravity-ui/icons';
import { venueControllerRemoveHall, venueControllerRemoveShift } from '@mela/api-client';
import {
  languageOf,
  toCurrencyCode,
  type HallView,
  type ShiftView,
  type VenueSetup,
} from '@mela/contracts';
import { endsNextDay } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';
import { clockTime } from '../../lib/venue-format';
import { useVenueCall } from '../../shared/forms/venue-sheet';

import { HallSheet } from './hall-sheet';
import { ShiftPresets } from './shift-presets';
import { ShiftSheet } from './shift-sheet';
import { VenueItems } from './venue-items';

export type HallsTabProps = {
  organizationId: string;
  setup: VenueSetup;
  canEdit: boolean;
};

/**
 * The venue's halls and its shifts: what "is Mangsir 25 evening free in hall B?" is asked about
 * (doc 22). A combined hall names the halls it joins, and a hall its rent for each shift.
 */
export function HallsTab({ organizationId, setup, canEdit }: HallsTabProps) {
  const t = useTranslations('venue');
  const language = languageOf(useLocale());
  const call = useVenueCall();
  const currency = toCurrencyCode(setup.currency);
  const hallNames = new Map(setup.halls.map(({ id, name }) => [id, name]));
  const shiftNames = new Map(setup.shifts.map(({ id, name }) => [id, name]));
  const path = { orgId: organizationId };
  // A shift's times belong to no day and no zone: a clock face, written the same everywhere.
  const time = (minute: number) => clockTime(minute, language);

  function hallDetail({ seatedCapacity, floatingCapacity, partIds, rents }: HallView) {
    const lines = [
      t('hall.capacity', { seated: seatedCapacity, floating: floatingCapacity }),
      partIds.length > 0 &&
        t('hall.combines', { parts: partIds.map((id) => hallNames.get(id) ?? '').join(' + ') }),
      rents.length > 0
        ? rents
            .map(
              // No-break spaces, so a shift and its rent never part at the end of a line.
              ({ shiftId, amountMinor }) =>
                `${shiftNames.get(shiftId) ?? ''} ${formatMoney({ amountMinor, currency })}`.replaceAll(
                  ' ',
                  '\u00a0',
                ),
            )
            .join(' · ')
        : t('hall.noRent'),
    ];

    return lines.filter(Boolean).map((line) => (
      <span key={String(line)} className="block">
        {line}
      </span>
    ));
  }

  const shiftDetail = ({ startMinute, endMinute }: ShiftView) =>
    t(endsNextDay(endMinute) ? 'shift.timesNextDay' : 'shift.times', {
      start: time(startMinute),
      end: time(endMinute),
    });

  return (
    <div className="flex flex-col gap-6">
      <VenueItems
        addLabel={t('hall.add')}
        canEdit={canEdit}
        description={t('hall.description')}
        detail={hallDetail}
        emptyHint={t('hall.emptyHint')}
        emptyTitle={t('hall.empty')}
        icon={LayoutCells}
        items={setup.halls}
        removeBody={t('hall.removeBody')}
        sheet={(hall, close) => (
          <HallSheet
            currency={currency}
            hall={hall}
            halls={setup.halls}
            organizationId={organizationId}
            shifts={setup.shifts}
            onClose={close}
          />
        )}
        title={t('hall.title')}
        onRemove={({ id }) =>
          call(() =>
            venueControllerRemoveHall({ client: browserApi, path: { ...path, hallId: id } }),
          )
        }
      />
      <VenueItems
        addLabel={t('shift.add')}
        canEdit={canEdit}
        description={t('shift.description')}
        detail={shiftDetail}
        emptyAction={<ShiftPresets organizationId={organizationId} />}
        emptyHint={t('shift.emptyHint')}
        emptyTitle={t('shift.empty')}
        icon={Clock}
        items={setup.shifts}
        removeBody={t('shift.removeBody')}
        sheet={(shift, close) => (
          <ShiftSheet organizationId={organizationId} shift={shift} onClose={close} />
        )}
        title={t('shift.title')}
        onRemove={({ id }) =>
          call(() =>
            venueControllerRemoveShift({ client: browserApi, path: { ...path, shiftId: id } }),
          )
        }
      />
    </div>
  );
}
