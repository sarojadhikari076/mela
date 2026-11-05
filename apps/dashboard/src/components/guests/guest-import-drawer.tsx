'use client';

import { ArrowDownToLine, ArrowUpFromLine, FileText, PersonPlus } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Paragraph,
  Spinner,
  Table,
  toast,
} from '@heroui/react';
import {
  attempt,
  guestsControllerConfirmImport,
  guestsControllerPreview,
  guestsControllerTemplate,
} from '@ticketpulse/api-client';
import {
  GUEST_IMPORT_MAX_BYTES,
  guestImportPreviewSchema,
  type GuestImportPreview,
  type GuestImportRow,
} from '@ticketpulse/contracts';
import { formatCount } from '@ticketpulse/i18n';
import { useEffect, useState } from 'react';
import { DropZone, FileTrigger, isFileDropItem } from 'react-aria-components';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';
import { FormError } from '../../shared/forms/form-error';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';
import { SideDrawer } from '../../shared/side-drawer';

import type { GuestTicket } from './guest-drawer';

const CSV_TYPES = ['text/csv', 'text/plain', 'application/vnd.ms-excel'];

const ROW_STATUS: Record<
  GuestImportRow['status'],
  { label: string; color: 'success' | 'default' | 'danger' }
> = {
  READY: { label: 'Ready', color: 'success' },
  DUPLICATE: { label: 'Skipped', color: 'default' },
  ERROR: { label: 'Problem', color: 'danger' },
};

type Choices = { ticketTypeId: string; sendEmail: boolean };
type Upload = { name: string; text: string };

const plural = (count: number, one: string, many: string) =>
  `${formatCount(count)} ${count === 1 ? one : many}`;

export type SummaryProps = { preview: GuestImportPreview };

function Summary({ preview }: SummaryProps) {
  const short = preview.capacity.filter(({ needed, available }) => needed > available);

  return (
    <div className="flex flex-col gap-2" role="status">
      <div className="flex flex-wrap gap-2">
        <Chip color="success" size="sm" variant="soft">
          {plural(preview.ready, 'guest ready', 'guests ready')}
        </Chip>
        <Chip size="sm" variant="soft">
          {plural(preview.duplicates, 'already listed', 'already listed')}
        </Chip>
        <Chip color={preview.errors > 0 ? 'danger' : 'default'} size="sm" variant="soft">
          {plural(preview.errors, 'row with a problem', 'rows with problems')}
        </Chip>
      </div>
      {preview.capacity.map(({ ticketTypeId, ticketName, needed, available }) => (
        <Paragraph
          key={ticketTypeId}
          size="sm"
          className={needed > available ? 'text-danger' : 'text-muted'}
        >
          {ticketName}: {plural(needed, 'place', 'places')} needed,{' '}
          {formatCount(Math.max(available, 0))} left.
        </Paragraph>
      ))}
      {short.length > 0 && (
        <Paragraph size="sm" className="text-danger">
          Nothing is added until every ticket has room. Raise its capacity, or take rows out.
        </Paragraph>
      )}
      {preview.errors + preview.duplicates > 0 && preview.ready > 0 && short.length === 0 && (
        <Paragraph size="sm" className="text-muted">
          Only ready rows are added. Fix the rest in your file and upload it again: anyone already
          added is skipped.
        </Paragraph>
      )}
    </div>
  );
}

export type RowsProps = { rows: GuestImportRow[] };

function Rows({ rows }: RowsProps) {
  return (
    <Table className="max-h-[50vh]">
      <Table.ScrollContainer className="overflow-auto">
        <Table.Content aria-label="Rows in the file">
          <Table.Header>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">Line</Table.Column>
            <Table.Column isRowHeader className="sticky top-0 z-10 bg-surface-secondary">
              Guest
            </Table.Column>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">Ticket</Table.Column>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">Status</Table.Column>
          </Table.Header>
          <Table.Body>
            {rows.map((row) => (
              <Table.Row key={row.line} id={String(row.line)}>
                <Table.Cell className="tabular-nums text-muted">{row.line}</Table.Cell>
                <Table.Cell>
                  <span className="font-medium">
                    {`${row.firstName} ${row.lastName}`.trim() || 'No name'}
                  </span>
                  {row.email && (
                    <span className="block text-xs break-all text-muted">{row.email}</span>
                  )}
                  {row.note && <span className="block text-xs text-muted">{row.note}</span>}
                </Table.Cell>
                <Table.Cell>
                  <span className="whitespace-normal">
                    {row.quantity} × {row.ticketName || '—'}
                  </span>
                </Table.Cell>
                <Table.Cell>
                  <Chip color={ROW_STATUS[row.status].color} size="sm" variant="soft">
                    {ROW_STATUS[row.status].label}
                  </Chip>
                  {row.problems.map((text) => (
                    <span key={text} className="block text-xs whitespace-normal text-muted">
                      {text}
                    </span>
                  ))}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}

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
  const [upload, setUpload] = useState<Upload | null>(null);
  const [preview, setPreview] = useState<GuestImportPreview | null>(null);
  const [clientKey, setClientKey] = useState(() => crypto.randomUUID());
  const [isChecking, setIsChecking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!upload) {
      return;
    }

    let isCurrent = true;

    async function check(file: Upload) {
      setIsChecking(true);
      setProblem(null);

      const result = await attempt(() =>
        guestsControllerPreview({
          client: browserApi,
          path,
          body: { csv: file.text, fileName: file.name, ticketTypeId: ticketTypeId || null },
        }),
      );

      if (!isCurrent) {
        return;
      }

      setIsChecking(false);

      if (result.ok) {
        setPreview(guestImportPreviewSchema.parse(result.data));
      } else {
        setPreview(null);
        setProblem(result.message);
      }
    }

    void check(upload);

    return () => {
      isCurrent = false;
    };
    // The path is rebuilt each render from props that don't change while it's open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upload, ticketTypeId]);

  async function pick(file: File) {
    setPreview(null);

    if (file.size > GUEST_IMPORT_MAX_BYTES) {
      setUpload(null);
      setProblem('Keep the file under 512 KB, or split it in two.');
      return;
    }

    setClientKey(crypto.randomUUID());
    setUpload({ name: file.name, text: await file.text() });
  }

  async function confirm() {
    if (!upload) {
      return;
    }

    setIsSaving(true);
    setProblem(null);

    const result = await attempt(() =>
      guestsControllerConfirmImport({
        client: browserApi,
        path,
        body: {
          csv: upload.text,
          fileName: upload.name,
          ticketTypeId: getValues('ticketTypeId') || null,
          clientKey,
          sendEmail: getValues('sendEmail'),
        },
      }),
    );

    setIsSaving(false);

    if (!result.ok) {
      setProblem(result.message);
      return;
    }

    const added = result.data?.guests ?? 0;

    toast.success(`${plural(added, 'guest', 'guests')} added from ${upload.name}`);
    onSaved();
  }

  const canConfirm =
    preview !== null && preview.fileProblem === null && preview.ready > 0 && preview.fits;

  return (
    <SideDrawer label="Upload guests" width="lg" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>Upload guests</DrawerHeading>
      </DrawerHeader>
      <DrawerBody className="flex flex-col gap-4">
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
        {preview?.fileProblem && <FormError message={preview.fileProblem} />}
        {preview && !preview.fileProblem && !isChecking && (
          <>
            <Summary preview={preview} />
            <Rows rows={preview.rows} />
          </>
        )}
        {problem && <FormError message={problem} />}
      </DrawerBody>
      <DrawerFooter>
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
      </DrawerFooter>
    </SideDrawer>
  );
}
