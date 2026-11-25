'use client';

import { Pencil, Plus } from '@gravity-ui/icons';
import { Button, Chip, Heading, Paragraph } from '@heroui/react';
import { shortPhone } from '@mela/buyer-core';
import type { Occasion, OccasionMember } from '@mela/contracts';
import { ConfirmSheet, FormSheet } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { MemberForm, type MemberValues } from './member-form';
import { ShareLink } from './share-link';
import { useMembers } from './use-members';

type MemberRowProps = { member: OccasionMember; onEdit: () => void };

function MemberRow({ member, onEdit }: MemberRowProps) {
  const t = useTranslations('functions.people');
  const isHost = member.role === 'HOST';
  const can = isHost
    ? null
    : member.permissions.length === 0
      ? t('seeOnly')
      : member.permissions.map((permission) => t(`permission.${permission}`)).join(', ');

  return (
    <li className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Heading className="text-base font-semibold" level={3}>
            {isHost ? t('you') : member.name}
          </Heading>
          {isHost && (
            <Chip size="sm" variant="soft">
              {t('host')}
            </Chip>
          )}
        </div>
        <Paragraph className="text-muted tabular-nums" size="sm">
          {shortPhone(member.phone)}
        </Paragraph>
        {can && (
          <Paragraph className="text-muted" size="sm">
            {can}
          </Paragraph>
        )}
      </div>
      {!isHost && (
        <Button
          isIconOnly
          aria-label={t('edit', { name: member.name })}
          size="sm"
          variant="tertiary"
          onPress={onEdit}
        >
          <Pencil aria-hidden />
        </Button>
      )}
    </li>
  );
}

type Sheet = { kind: 'add' } | { kind: 'edit' | 'remove'; member: OccasionMember } | null;

type PeopleSheetsProps = {
  sheet: Sheet;
  onClose: () => void;
  onSheet: (sheet: Sheet) => void;
  add: (values: MemberValues) => Promise<string | null>;
  change: (member: OccasionMember, values: MemberValues) => Promise<string | null>;
  remove: (member: OccasionMember) => Promise<string | null>;
};

/** Adding a co-host, changing one, and asking once before removing one. */
function PeopleSheets({ sheet, onClose, onSheet, add, change, remove }: PeopleSheetsProps) {
  const t = useTranslations('functions.people');
  const closing =
    <Values,>(work: (values: Values) => Promise<string | null>) =>
    async (values: Values) => {
      const failed = await work(values);

      if (failed === null) {
        onClose();
      }

      return failed;
    };

  if (sheet === null) {
    return null;
  }

  if (sheet.kind === 'add') {
    return (
      <FormSheet title={t('add')} onClose={onClose}>
        <MemberForm submitLabel={t('add')} onSubmit={closing(add)} />
      </FormSheet>
    );
  }

  const { member } = sheet;

  return sheet.kind === 'edit' ? (
    <FormSheet title={t('edit', { name: member.name })} onClose={onClose}>
      <MemberForm
        member={member}
        submitLabel={t('save')}
        onRemove={() => {
          onSheet({ kind: 'remove', member });
        }}
        onSubmit={closing((values: MemberValues) => change(member, values))}
      />
    </FormSheet>
  ) : (
    <ConfirmSheet
      cancel={t('keep')}
      confirm={t('remove')}
      status="danger"
      title={t('removeTitle', { name: member.name })}
      onClose={onClose}
      onConfirm={() => {
        void closing(() => remove(member))(undefined);
      }}
    >
      <Paragraph>{t('removeBody')}</Paragraph>
    </ConfirmSheet>
  );
}

export type PeopleCardProps = { occasion: Occasion; token: string };

/** The host's alone (K1.2): who the function belongs to, and adding, changing or removing them. */
export function PeopleCard({ occasion, token }: PeopleCardProps) {
  const t = useTranslations('functions.people');
  const { members, add, change, remove } = useMembers(occasion.id, token);
  const [sheet, setSheet] = useState<Sheet>(null);

  return (
    <section
      aria-labelledby="people-title"
      className="flex flex-col gap-4 rounded-2xl border border-separator bg-surface p-5 text-surface-foreground sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <Heading className="text-lg font-semibold" id="people-title" level={2}>
            {t('title')}
          </Heading>
          <Button
            className="shrink-0"
            size="sm"
            variant="secondary"
            onPress={() => {
              setSheet({ kind: 'add' });
            }}
          >
            <Plus aria-hidden />
            {t('add')}
          </Button>
        </div>
        <Paragraph className="text-muted" size="sm">
          {t('hint')}
        </Paragraph>
      </div>
      <ul className="flex flex-col divide-y divide-separator">
        {members.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            onEdit={() => {
              setSheet({ kind: 'edit', member });
            }}
          />
        ))}
      </ul>
      {members.length > 1 && <ShareLink occasion={occasion} />}
      <PeopleSheets
        add={add}
        change={change}
        remove={remove}
        sheet={sheet}
        onClose={() => {
          setSheet(null);
        }}
        onSheet={setSheet}
      />
    </section>
  );
}
