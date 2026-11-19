'use client';

import { ArrowDownToLine, ArrowUpFromLine, FileText, PersonPlus } from '@gravity-ui/icons';
import {
  Button,
  Paragraph,
  SheetBody,
  SheetClose,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  Spinner,
  toast,
} from '@heroui/react';
import { guestsControllerTemplate } from '@mela/api-client';
import { GUEST_IMPORT_MAX_ROWS } from '@mela/contracts';
import { Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { DropZone, FileTrigger, isFileDropItem } from 'react-aria-components';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';
import { useProblem } from '../../lib/browser/use-problem';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

import type { GuestTicket } from './guest-drawer';
import { Rows, Summary } from './guest-import-preview';
import { useGuestImport, type Choices } from './use-guest-import';

const CSV_TYPES = ['text/csv', 'text/plain', 'application/vnd.ms-excel'];

export type GuestImportDrawerProps = {
  organizationId: string;
  eventId: string;
  tickets: GuestTicket[];
  onClose: () => void;
  onSaved: () => void;
};

/**
 * Upload, check, then confirm. The server reads the file each time, so what's shown is exactly
 * what it would do, and the confirm checks it all again.
 */
export function GuestImportDrawer({
  organizationId,
  eventId,
  tickets,
  onClose,
  onSaved,
}: GuestImportDrawerProps) {
  const t = useTranslations('guest.import');
  const tCommon = useTranslations('common');
  const sayProblem = useProblem();
  const path = { orgId: organizationId, eventId };
  const { control, getValues } = useForm<Choices>({
    defaultValues: { ticketTypeId: tickets[0]?.id ?? '', sendEmail: false },
  });
  const ticketTypeId = useWatch({ control, name: 'ticketTypeId' });
  const { upload, preview, isChecking, isSaving, problem, pick, confirm } = useGuestImport({
    organizationId,
    eventId,
    ticketTypeId,
    getValues,
    onSaved,
  });

  const canConfirm =
    preview !== null && preview.fileProblem === null && preview.ready > 0 && preview.fits;

  return (
    <SheetPanel label={t('title')} width="lg" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{t('title')}</SheetHeading>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Paragraph size="sm" className="text-muted">
            {t('intro')}
          </Paragraph>
          <div>
            <Button
              size="sm"
              variant="tertiary"
              onPress={() => {
                void downloadCsv(
                  'guest-list-template',
                  () => guestsControllerTemplate({ client: browserApi, path, parseAs: 'text' }),
                  sayProblem,
                ).then((failure) => {
                  if (failure) {
                    toast.danger(failure);
                  }
                });
              }}
            >
              <ArrowDownToLine aria-hidden />
              {t('template')}
            </Button>
          </div>
        </div>

        <DropZone
          aria-label={t('drop')}
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-separator p-6 text-center data-[drop-target]:border-accent"
          getDropOperation={(types) =>
            CSV_TYPES.some((type) => types.has(type)) ? 'copy' : 'cancel'
          }
          onDrop={({ items }) => {
            void items
              .find(isFileDropItem)
              ?.getFile()
              .then((file) => pick(file));
          }}
        >
          <FileText aria-hidden className="text-muted" />
          <Paragraph size="sm" className="text-muted">
            {upload ? upload.name : t('dragHere', { count: GUEST_IMPORT_MAX_ROWS })}
          </Paragraph>
          <FileTrigger
            acceptedFileTypes={['.csv', ...CSV_TYPES]}
            onSelect={(files) => {
              const file = files?.[0];

              if (file) {
                void pick(file);
              }
            }}
          >
            <Button size="sm" variant="secondary">
              <ArrowUpFromLine aria-hidden />
              {upload ? t('chooseAnother') : t('choose')}
            </Button>
          </FileTrigger>
        </DropZone>

        <FormSelectField
          control={control}
          description={t('ticketHint')}
          label={t('ticketLabel')}
          name="ticketTypeId"
          options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
        />
        <FormSwitch
          control={control}
          description={t('sendHint')}
          label={t('send')}
          name="sendEmail"
        />

        {isChecking && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Spinner size="sm" />
            {t('checking')}
          </div>
        )}
        {preview?.fileProblem && <Problem message={preview.fileProblem} />}
        {preview && !preview.fileProblem && !isChecking && (
          <>
            <Summary preview={preview} />
            <Rows rows={preview.rows} />
          </>
        )}
      </SheetBody>
      <SheetFooter className="flex-col items-stretch">
        {/* Above the buttons, because a long form can scroll its top out of view (doc 04). */}
        {problem && <Problem message={problem} />}
        <div className="flex justify-end gap-2">
          {/* Through the sheet's own close, so Cancel animates out like every other way out. */}
          <SheetClose>
            <Button variant="tertiary">{tCommon('cancel')}</Button>
          </SheetClose>
          <Button
            isDisabled={!canConfirm || isChecking}
            isPending={isSaving}
            onPress={() => void confirm()}
          >
            <PersonPlus aria-hidden />
            {preview && preview.ready > 0
              ? t('addCount', { count: preview.ready })
              : t('addGuests')}
          </Button>
        </div>
      </SheetFooter>
    </SheetPanel>
  );
}
