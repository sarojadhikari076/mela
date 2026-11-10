'use client';

import { ArrowDownToLine, ArrowUpFromLine, FileText, PersonPlus } from '@gravity-ui/icons';
import {
  Button,
  Paragraph,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  Spinner,
  toast,
} from '@heroui/react';
import { guestsControllerTemplate } from '@mela/api-client';
import { Problem, SheetPanel } from '@mela/ui';
import { DropZone, FileTrigger, isFileDropItem } from 'react-aria-components';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

import type { GuestTicket } from './guest-drawer';
import { plural, Rows, Summary } from './guest-import-preview';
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
    <SheetPanel label="Upload guests" width="lg" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>Upload guests</SheetHeading>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Paragraph size="sm" className="text-muted">
            A CSV with First name, Last name, Email, Ticket, Quantity and Note columns. Only a name
            is needed. You’ll see every row before anything is added.
          </Paragraph>
          <div>
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                void downloadCsv('guest-list-template', () =>
                  guestsControllerTemplate({ client: browserApi, path, parseAs: 'text' }),
                ).then((failure) => {
                  if (failure) {
                    toast.danger(failure);
                  }
                });
              }}
            >
              <ArrowDownToLine aria-hidden />
              Download template
            </Button>
          </div>
        </div>

        <DropZone
          aria-label="Drop a CSV file"
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-separator p-6 text-center data-[drop-target]:border-accent"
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
            {upload ? upload.name : 'Drag a CSV file here, up to 2,000 guests.'}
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
              {upload ? 'Choose another file' : 'Choose CSV file'}
            </Button>
          </FileTrigger>
        </DropZone>

        <FormSelectField
          control={control}
          description="For rows with no Ticket column, or an empty one."
          label="Ticket for rows without one"
          name="ticketTypeId"
          options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
        />
        <FormSwitch
          control={control}
          description="Guests with no email are added without one."
          label="Email the tickets to each guest"
          name="sendEmail"
        />

        {isChecking && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Spinner size="sm" />
            Checking the file
          </div>
        )}
        {preview?.fileProblem && <Problem message={preview.fileProblem} />}
        {preview && !preview.fileProblem && !isChecking && (
          <>
            <Summary preview={preview} />
            <Rows rows={preview.rows} />
          </>
        )}
        {problem && <Problem message={problem} />}
      </SheetBody>
      <SheetFooter>
        <Button variant="tertiary" onPress={onClose}>
          Cancel
        </Button>
        <Button
          isDisabled={!canConfirm || isChecking}
          isPending={isSaving}
          onPress={() => void confirm()}
        >
          <PersonPlus aria-hidden />
          {preview && preview.ready > 0
            ? `Add ${plural(preview.ready, 'guest', 'guests')}`
            : 'Add guests'}
        </Button>
      </SheetFooter>
    </SheetPanel>
  );
}
