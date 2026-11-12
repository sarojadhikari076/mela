'use client';

import { CircleExclamation, CircleInfo, TriangleExclamation } from '@gravity-ui/icons';
import { CloseButton, Paragraph } from '@heroui/react';
import { announcementsControllerDismiss, attempt } from '@mela/api-client';
import type { Announcement, AnnouncementSeverity } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

const TONES: Record<AnnouncementSeverity, string> = {
  INFO: 'bg-accent-soft text-accent-soft-foreground',
  WARNING: 'bg-warning-soft text-warning-soft-foreground',
  CRITICAL: 'bg-danger-soft text-danger-soft-foreground',
};

const ICONS = { INFO: CircleInfo, WARNING: TriangleExclamation, CRITICAL: CircleExclamation };

export type AnnouncementBannersProps = { items: Announcement[] };

/**
 * Mela's notices across the top of the dashboard (decision 500), in the person's language. Putting
 * one away is theirs alone and follows them to every device; it goes from the screen at once, and
 * a failed request only means it shows again on the next page.
 */
export function AnnouncementBanners({ items }: AnnouncementBannersProps) {
  const t = useTranslations('announcements');
  const isNepali = useLocale() === 'ne';
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const showing = items.filter(({ id }) => !hidden.has(id));

  if (showing.length === 0) {
    return null;
  }

  return (
    <section aria-label={t('label')}>
      {showing.map(({ id, severity, titleEn, bodyEn, titleNe, bodyNe }) => {
        const Icon = ICONS[severity];

        return (
          <div
            key={id}
            className={`flex items-start gap-2 border-b border-separator px-4 py-2.5 text-sm ${TONES[severity]}`}
            role={severity === 'CRITICAL' ? 'alert' : 'status'}
          >
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
            <Paragraph size="sm" className="min-w-0 flex-1 text-inherit">
              <strong>{isNepali ? titleNe : titleEn}</strong> {isNepali ? bodyNe : bodyEn}
            </Paragraph>
            <CloseButton
              aria-label={t('dismiss')}
              onPress={() => {
                setHidden(new Set([...hidden, id]));
                void attempt(() =>
                  announcementsControllerDismiss({ client: browserApi, path: { id } }),
                );
              }}
            />
          </div>
        );
      })}
    </section>
  );
}
