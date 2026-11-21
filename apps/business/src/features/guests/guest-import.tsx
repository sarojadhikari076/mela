import {
  GUEST_IMPORT_MAX_ROWS,
  type GuestImportPreview,
  type GuestImportRow,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import {
  Button,
  Card,
  Chip,
  Description,
  Label,
  Separator,
  Spinner,
  Surface,
  Switch,
} from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { Notice } from '../../shared/form-parts';

import type { GuestTicket } from './guest-form';
import type { useGuestImport } from './use-guest-import';

/** Ready rows shown before "and more": every row with a problem is always shown. */
const READY_SHOWN = 20;

const ROW_COLORS = { READY: 'success', DUPLICATE: 'default', ERROR: 'danger' } as const;

type SummaryProps = { preview: GuestImportPreview };

/** What adding would do: who's ready, who's skipped, what's wrong, and whether each ticket has room. */
function Summary({ preview }: SummaryProps) {
  const t = useTranslations('guests.import');

  return (
    <Card>
      <Card.Body className="gap-2">
        <Text className="text-lg font-semibold text-foreground">
          {t('ready', { count: preview.ready })}
        </Text>
        {preview.duplicates > 0 && (
          <Text className="text-sm text-muted">
            {t('duplicates', { count: preview.duplicates })}
          </Text>
        )}
        {preview.errors > 0 && (
          <Text className="text-sm text-danger">{t('errors', { count: preview.errors })}</Text>
        )}
        {preview.capacity.map(({ ticketTypeId, ticketName, needed, available }) => (
          <Text
            className={needed > available ? 'text-sm text-danger' : 'text-sm text-muted'}
            key={ticketTypeId}
          >
            {t('capacity', { ticket: ticketName, needed, left: available })}
          </Text>
        ))}
        <Text className="text-sm text-muted">{preview.fits ? t('onlyReady') : t('noRoom')}</Text>
      </Card.Body>
    </Card>
  );
}

type RowsProps = { rows: readonly GuestImportRow[] };

/** The file's rows: each with a problem, and the first that are ready. */
function Rows({ rows }: RowsProps) {
  const t = useTranslations('guests.import');
  const problems = rows.filter(({ status }) => status !== 'READY');
  const ready = rows.filter(({ status }) => status === 'READY');
  const shown = [...problems, ...ready.slice(0, READY_SHOWN)];

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t('rows')}
      </Text>
      <Card>
        <Card.Body className="gap-2">
          {shown.map((row, index) => (
            <Fragment key={row.line}>
              {index > 0 && <Separator />}
              <View accessible className="gap-0.5 py-1">
                <View className="flex-row items-center gap-2">
                  <Text className="flex-1 text-base text-foreground" numberOfLines={1}>
                    {`${String(row.line)}. ${`${row.firstName} ${row.lastName}`.trim() || t('noName')}`}
                  </Text>
                  <Chip color={ROW_COLORS[row.status]} size="sm" variant="soft">
                    {t(`rowStatus.${row.status}`)}
                  </Chip>
                </View>
                <Text className="text-sm text-muted" numberOfLines={1}>
                  {[row.ticketName, row.quantity > 1 ? `× ${String(row.quantity)}` : '', row.email]
                    .filter((part) => part !== '')
                    .join(' · ')}
                </Text>
                {row.problems.map((problem) => (
                  <Text className="text-sm text-danger" key={problem}>
                    {problem}
                  </Text>
                ))}
              </View>
            </Fragment>
          ))}
          {ready.length > READY_SHOWN && (
            <Text className="text-sm text-muted">
              {t('moreReady', { count: ready.length - READY_SHOWN })}
            </Text>
          )}
        </Card.Body>
      </Card>
    </View>
  );
}

export type GuestImportProps = ReturnType<typeof useGuestImport> & {
  tickets: readonly GuestTicket[];
};

/** The file, the ticket for rows without one, and whether each guest is emailed. */
function ImportChoices(props: GuestImportProps) {
  const t = useTranslations('guests.import');
  const { upload, tickets } = props;

  return (
    <>
      <Text className="text-base text-muted">{t('intro', { count: GUEST_IMPORT_MAX_ROWS })}</Text>
      <Button onPress={() => void props.choose()} variant="secondary">
        {upload ? t('chooseAnother') : t('choose')}
      </Button>
      {upload && <Text className="text-sm text-muted">{upload.name}</Text>}
      {tickets.length > 0 && (
        <Choice
          isLabelShown
          label={t('ticketLabel')}
          onChange={props.setTicketTypeId}
          options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
          value={props.ticketTypeId}
        />
      )}
      <Surface className="flex-row items-center gap-4">
        <View className="flex-1 gap-1">
          <Label>{t('send')}</Label>
          <Description>{t('sendHint')}</Description>
        </View>
        <Switch
          accessibilityLabel={t('send')}
          isSelected={props.sendEmail}
          onSelectedChange={props.setSendEmail}
        />
      </Surface>
    </>
  );
}

type OutcomeProps = Pick<GuestImportProps, 'isSaving' | 'confirm'> & {
  preview: GuestImportPreview;
};

/** What the server found, adding the ready rows once every ticket has room, and each row. */
function Outcome({ preview, isSaving, confirm }: OutcomeProps) {
  const t = useTranslations('guests.import');
  const canAdd = preview.ready > 0 && preview.fits;

  return (
    <>
      <Summary preview={preview} />
      <Button isDisabled={!canAdd || isSaving} onPress={() => void confirm()}>
        {preview.ready > 0 ? t('addCount', { count: preview.ready }) : t('addGuests')}
      </Button>
      <Rows rows={preview.rows} />
    </>
  );
}

/**
 * Guests from a spreadsheet saved as CSV, picked from Files (doc 23's M5): the ticket for rows
 * without one, whether each guest is emailed, then what adding would do, row by row, before it
 * adds anyone.
 */
export function GuestImport(props: GuestImportProps) {
  const t = useTranslations('guests.import');
  const { preview, isChecking } = props;
  const fileProblem = preview?.fileProblem ?? null;

  return (
    <View className="gap-5">
      <ImportChoices {...props} />
      {isChecking && (
        <View className="flex-row items-center gap-2">
          <Spinner size="sm" />
          <Text className="text-sm text-muted">{t('checking')}</Text>
        </View>
      )}
      {fileProblem !== null && <Notice status="danger" title={fileProblem} />}
      {props.problem !== null && <Notice status="danger" title={props.problem} />}
      {preview && fileProblem === null && !isChecking && (
        <Outcome confirm={props.confirm} isSaving={props.isSaving} preview={preview} />
      )}
    </View>
  );
}
