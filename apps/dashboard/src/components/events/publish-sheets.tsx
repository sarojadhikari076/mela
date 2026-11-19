'use client';

import { ArrowDownToLine, Persons, Rocket } from '@gravity-ui/icons';
import {
  Button,
  buttonVariants,
  Input,
  Label,
  Paragraph,
  SheetBody,
  SheetClose,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  TextField,
} from '@heroui/react';
import type { EventView } from '@mela/contracts';
import { eventWhen } from '@mela/i18n';
import { ConfirmSheet, SheetPanel } from '@mela/ui';
import NextLink from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { ShareButtons } from '../../shared/share-buttons';

/** Where buyers find the event on the storefront. */

type PublishConfirmProps = {
  event: EventView;
  publicUrl: string;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** A last look before tickets go on sale (decision 410's question shape). */
export function PublishConfirm({
  event,
  publicUrl,
  isPending,
  onConfirm,
  onClose,
}: PublishConfirmProps) {
  const t = useTranslations('publish');

  return (
    <ConfirmSheet
      cancel={t('notYet')}
      confirm={
        <>
          <Rocket aria-hidden />
          {t('confirm')}
        </>
      }
      isPending={isPending}
      status="accent"
      title={t('title', { event: event.name })}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      <Paragraph className="break-words">
        {t('body', { link: publicUrl.replace(/^https?:\/\//, '') })}
      </Paragraph>
      {event.isListed && <Paragraph className="text-muted">{t('review')}</Paragraph>}
    </ConfirmSheet>
  );
}

type PublishedSheetProps = { event: EventView; publicUrl: string; onClose: () => void };

/** What to do with a live event first: copy or send its link, print its QR, bring in the door. */
export function PublishedSheet({ event, publicUrl, onClose }: PublishedSheetProps) {
  const t = useTranslations('publish');
  const language = useLocale();
  const link = publicUrl;
  const [qr, setQr] = useState<string | null>(null);
  const date = eventWhen(event.startsAt, { timeZone: event.timezone, language }).text;
  const title = t('onSale', { event: event.name });

  useEffect(() => {
    void QRCode.toDataURL(link, { margin: 2, width: 512 }).then(setQr, () => {
      setQr(null);
    });
  }, [link]);

  return (
    <SheetPanel label={title} width="md" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-5">
        <TextField fullWidth isReadOnly value={link}>
          <Label>{t('link')}</Label>
          <Input />
        </TextField>
        <ShareButtons
          link={link}
          text={t('shareText', { event: event.name, date, venue: event.venueName, link })}
        />
        {qr && (
          <div className="flex items-center gap-4">
            {/* A data URL drawn here, so next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={t('qr', { event: event.name })}
              className="size-28 rounded-lg border border-border bg-white"
              src={qr}
            />
            <a
              className={buttonVariants({ size: 'sm', variant: 'secondary' })}
              download={`${event.slug}-qr.png`}
              href={qr}
            >
              <ArrowDownToLine aria-hidden />
              {t('downloadQr')}
            </a>
          </div>
        )}
        <div className="flex flex-col gap-2 border-t border-separator pt-4">
          <Paragraph className="text-muted" size="sm">
            {t('next')}
          </Paragraph>
          <NextLink
            className={`${buttonVariants({ variant: 'secondary' })} self-start`}
            href="/settings/team"
          >
            <Persons aria-hidden />
            {t('inviteDoor')}
          </NextLink>
        </div>
      </SheetBody>
      <SheetFooter>
        <SheetClose>
          <Button>{t('done')}</Button>
        </SheetClose>
      </SheetFooter>
    </SheetPanel>
  );
}
