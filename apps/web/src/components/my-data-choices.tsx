'use client';

import { ArrowDownToLine, TrashBin } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import type { BuyerDataExport, ErasureResult, LookupContactInput } from '@mela/contracts';
import { Announce, saveBlob } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { DeleteSheet, Erased } from './my-data-delete-step';

const CARD = 'flex flex-col items-start gap-2 rounded-lg border border-border bg-surface p-4';

type ChoiceProps = { title: string; hint: string; children: ReactNode };

/** One of the two things a proved buyer can do with what Mela holds. */
function Choice({ title, hint, children }: ChoiceProps) {
  return (
    <section className={CARD}>
      <Heading className="text-base font-semibold plain-heading" level={2}>
        {title}
      </Heading>
      <Paragraph size="sm" className="text-muted">
        {hint}
      </Paragraph>
      <div className="mt-auto pt-2">{children}</div>
    </section>
  );
}

export type ChoicesProps = {
  contact: LookupContactInput;
  /** Everything held, read when the code was spent, so a download needs no second request. */
  data: BuyerDataExport;
  /** Asks for the erasure half's own code (decision 319). */
  requestErasureCode: () => Promise<string | null>;
};

/**
 * After the code, the choice (spec 4.4, decision 869): a copy, or deletion. Side by side from
 * 600px, stacked on a phone. The copy is built in the browser from what the API answered, so
 * nothing is stored anywhere to be forgotten about later.
 */
export function Choices({ contact, data, requestErasureCode }: ChoicesProps) {
  const t = useTranslations('myData');
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [erased, setErased] = useState<ErasureResult | null>(null);

  if (erased) {
    return <Erased result={erased} />;
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Choice hint={t('downloadHint')} title={t('downloadTitle')}>
          <Button
            onPress={() => {
              saveBlob(
                'my-mela-data.json',
                new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
              );
              setIsDownloaded(true);
            }}
          >
            <ArrowDownToLine aria-hidden />
            {t('download')}
          </Button>
        </Choice>
        <Choice hint={t('deleteHint')} title={t('deleteTitle')}>
          <Button
            variant="danger-soft"
            onPress={() => {
              setIsDeleting(true);
            }}
          >
            <TrashBin aria-hidden />
            {t('delete')}
          </Button>
        </Choice>
      </div>
      {/* A file saving is the one thing on this page with nothing on screen to show it. */}
      <Announce message={isDownloaded ? t('downloaded') : ''} />
      {isDownloaded && (
        <Paragraph size="sm" className="text-success-soft-foreground">
          {t('downloaded')}
        </Paragraph>
      )}
      {isDeleting && (
        <DeleteSheet
          contact={contact}
          requestCode={requestErasureCode}
          onClose={() => {
            setIsDeleting(false);
          }}
          onErased={(result) => {
            setIsDeleting(false);
            setErased(result);
          }}
        />
      )}
    </>
  );
}
