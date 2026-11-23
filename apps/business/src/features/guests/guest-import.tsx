import {
  GUEST_IMPORT_MAX_ROWS,
  type GuestImportPreview,
  type GuestImportRow,
} from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile, type TileTone } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Card, Chip, Description, Label, Spinner, Surface, Switch } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { Notice } from '../../shared/form-parts';

import type { GuestTicket } from './guest-form';
import type { useGuestImport } from './use-guest-import';

/** Ready rows shown before "and more": every row with a problem is always shown. */
const READY_SHOWN = 20;

/** Each row's mark: ready green, skipped quiet, a problem red; and the chip for the two that aren't ready. */
const ROW_LOOKS = {
  READY: { icon: 'checkCircle', tone: 'success', chip: null },
  DUPLICATE: { icon: 'copy', tone: 'neutral', chip: 'default' },
  ERROR: { icon: 'alert', tone: 'danger', chip: 'danger' },
} as const satisfies Record<
  GuestImportRow['status'],
  { icon: IconName; tone: TileTone; chip: 'default' | 'danger' | null }
>;

type SummaryProps = { preview: GuestImportPreview };

/** What adding would do: who's ready, who's skipped, what's wrong, and whether each ticket has room. */
function Summary({ preview }: SummaryProps) {
  const t = useTranslations('guests.import');

  return (
    <Card className="gap-2 p-5">
      <Text className="text-lg font-semibold text-foreground">
        {t('ready', { count: preview.ready })}
      </Text>
      {preview.duplicates > 0 && (
        <Text className="text-sm text-muted">{t('duplicates', { count: preview.duplicates })}</Text>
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
      <Text className="pt-1 text-sm text-muted">{preview.fits ? t('onlyReady') : t('noRoom')}</Text>
    </Card>
  );
}

type RowsProps = { rows: readonly GuestImportRow[] };

type RowLineProps = { row: GuestImportRow };

/** One row of the file: its line and name, its ticket and email, or what's wrong with it. */
function RowLine({ row }: RowLineProps) {
  const t = useTranslations('guests.import');
  const look = ROW_LOOKS[row.status];
  const hasProblems = row.problems.length > 0;

  return (
    <ListRow
      leading={<IconTile name={look.icon} tone={look.tone} />}
      subtitle={
        hasProblems
          ? row.problems.join(' · ')
          : [row.ticketName, row.quantity > 1 ? `× ${String(row.quantity)}` : '', row.email]
              .filter((part) => part !== '')
              .join(' · ')
      }
      subtitleLines={hasProblems ? 2 : 1}
      subtitleTone={hasProblems ? 'danger' : 'muted'}
      title={`${String(row.line)}. ${`${row.firstName} ${row.lastName}`.trim() || t('noName')}`}
      trailing={
        look.chip ? (
          <Chip color={look.chip} size="sm" variant="soft">
            {t(`rowStatus.${row.status}`)}
          </Chip>
        ) : undefined
      }
    />
  );
}

/** The file's rows: each with a problem, and the first that are ready. */
function Rows({ rows }: RowsProps) {
  const t = useTranslations('guests.import');
  const problems = rows.filter(({ status }) => status !== 'READY');
  const ready = rows.filter(({ status }) => status === 'READY');
  const shown = [...problems, ...ready.slice(0, READY_SHOWN)];

  return (
    <Section title={t('rows')}>
      <ListCard inset="leading" look="inset">
        {shown.map((row) => (
          <RowLine key={row.line} row={row} />
        ))}
      </ListCard>
      {ready.length > READY_SHOWN && (
        <Text className="px-1 text-sm text-muted">
          {t('moreReady', { count: ready.length - READY_SHOWN })}
        </Text>
      )}
    </Section>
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
        <Icon name="upload" size={17} tone="accent-soft-foreground" />
        <Button.Label>{upload ? t('chooseAnother') : t('choose')}</Button.Label>
      </Button>
      {upload && (
        <View className="flex-row items-center gap-2 px-1">
          <Icon name="document" size={15} tone="muted" />
          <Text className="flex-1 text-sm text-muted" numberOfLines={1}>
            {upload.name}
          </Text>
        </View>
      )}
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
