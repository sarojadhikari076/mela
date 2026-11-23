'use client';

import { CircleExclamation } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { attempt, familyAbroadControllerRead, familyControllerView } from '@mela/api-client';
import { familyFailure } from '@mela/buyer-core';
import {
  abroadSettingsSchema,
  familyBookingSchema,
  type AbroadSettings,
  type FamilyBooking,
} from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';

import { Link } from '../../../i18n/navigation';
import { browserApi } from '../../../lib/browser-api';
import { bsDay } from '../../../lib/palace-dates';
import { FamilyGate } from '../../family/family-gate';
import { FamilyLoading } from '../../family/family-page';
import { familyHeaders } from '../../family/family-session';
import { useFamilyData, type FamilyLoaded } from '../../family/use-family-data';
import { useWrittenAt } from '../../gifts/gift-words';

import { AbroadSettingsForm } from './abroad-settings-form';
import { AbroadShare } from './abroad-share';
import { BlessingsReview } from './blessings-review';
import { SagunQr } from './sagun-qr';

const SECTION = 'flex flex-col gap-3 rounded-2xl border border-separator p-4';

type Loaded = { booking: FamilyBooking; settings: AbroadSettings };

type ViewProps = { loaded: Loaded; token: string };

function AbroadHostView({ loaded, token }: ViewProps) {
  const t = useTranslations('abroad.host');
  const { language } = useWrittenAt();
  const { booking } = loaded;
  // Each save answers with the whole page, so the screen follows it without loading again.
  const [settings, setSettings] = useState(loaded.settings);
  const waiting = settings.blessings.filter(({ status }) => status === 'PENDING').length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Paragraph className="text-muted" size="sm">
          {booking.venueName}
          {booking.date && ` · ${bsDay(booking.date, language)}`}
        </Paragraph>
        <Heading className="text-2xl font-bold" level={1}>
          {t('title', { family: booking.familyName })}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('intro')}
        </Paragraph>
      </div>
      <section aria-labelledby="abroad-settings" className={SECTION}>
        <Heading className="text-lg font-semibold" id="abroad-settings" level={2}>
          {t('settings')}
        </Heading>
        <AbroadSettingsForm
          bookingId={booking.id}
          settings={settings}
          token={token}
          onSaved={setSettings}
        />
        {settings.key && settings.isOpen && (
          <AbroadShare booking={booking} pageKey={settings.key} />
        )}
      </section>
      <section aria-labelledby="abroad-qr" className={SECTION}>
        <Heading className="text-lg font-semibold" id="abroad-qr" level={2}>
          {t('qr.title')}
        </Heading>
        {settings.key ? (
          <SagunQr bookingId={booking.id} settings={settings} token={token} onSaved={setSettings} />
        ) : (
          <Paragraph className="text-muted" size="sm">
            {t('qr.saveFirst')}
          </Paragraph>
        )}
      </section>
      <section aria-labelledby="abroad-blessings" className={SECTION}>
        <Heading className="text-lg font-semibold" id="abroad-blessings" level={2}>
          {t('blessings.title')}
        </Heading>
        <Paragraph size="sm">{t('blessings.waiting', { count: waiting })}</Paragraph>
        <BlessingsReview
          blessings={settings.blessings}
          bookingId={booking.id}
          token={token}
          onSaved={setSettings}
        />
      </section>
      <Link className="text-sm" href={`/f/${booking.id}`}>
        {t('back')}
      </Link>
    </div>
  );
}

/**
 * The host's page from abroad (doc 22, P2e; decisions 958 to 963), at `/ne/f/<booking>/abroad`:
 * opening the public page, its stream and how to send sagun, the family's QR image, the link to
 * share and the hall's screen, and every blessing to let through or hide. The host's alone.
 */
export function AbroadHostPage() {
  const t = useTranslations('abroad.host');
  const { bookingId } = useParams<{ bookingId: string }>();
  const [isNotHost, setNotHost] = useState(false);
  const load = useCallback(
    async (token: string): Promise<FamilyLoaded<Loaded>> => {
      const headers = familyHeaders(token);
      const [booking, settings] = await Promise.all([
        attempt(() => familyControllerView({ client: browserApi, path: { bookingId }, headers })),
        attempt(() =>
          familyAbroadControllerRead({ client: browserApi, path: { bookingId }, headers }),
        ),
      ]);

      if (!booking.ok) {
        return { state: familyFailure(booking.status) };
      }

      if (!settings.ok) {
        setNotHost(settings.code === 'NOT_THE_HOST');

        return { state: familyFailure(settings.status) };
      }

      return {
        state: 'ready',
        data: {
          booking: familyBookingSchema.parse(booking.data),
          settings: abroadSettingsSchema.parse(settings.data),
        },
      };
    },
    [bookingId],
  );
  const { token, loaded, proved } = useFamilyData(load);

  switch (loaded.state) {
    case 'loading':
      return <FamilyLoading />;
    case 'gate':
      return (
        <div className="flex flex-col gap-6">
          <Heading className="text-2xl font-bold" level={1}>
            {t('gateTitle')}
          </Heading>
          <FamilyGate onProved={proved} />
        </div>
      );
    case 'missing':
    case 'unreachable':
      return (
        <EmptyState
          action={
            <Link className="text-sm" href={`/f/${bookingId}`}>
              {t('back')}
            </Link>
          }
          icon={CircleExclamation}
          title={isNotHost ? t('notHost') : t('unreachable')}
        />
      );
    case 'ready':
      return <AbroadHostView loaded={loaded.data} token={token ?? ''} />;
  }
}
