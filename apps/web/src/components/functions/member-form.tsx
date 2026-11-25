'use client';

import { Button, FieldError, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import {
  MEMBER_NAME_MAX_LENGTH,
  OCCASION_PERMISSIONS,
  phoneSchema,
  type OccasionMember,
  type OccasionPermission,
} from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

const isPermission = (value: unknown): value is OccasionPermission =>
  (OCCASION_PERMISSIONS as readonly unknown[]).includes(value);

export type MemberValues = { name: string; phone: string; permissions: OccasionPermission[] };

type PermissionsFieldProps = {
  value: OccasionPermission[];
  onChange: (permissions: OccasionPermission[]) => void;
};

/** What a co-host may do, several at once in the space of one field (decision 1106). */
function PermissionsField({ value, onChange }: PermissionsFieldProps) {
  const t = useTranslations('functions.people');

  return (
    <Select
      fullWidth
      placeholder={t('seeOnly')}
      selectionMode="multiple"
      value={value}
      onChange={(chosen) => {
        onChange(Array.isArray(chosen) ? chosen.filter(isPermission) : []);
      }}
    >
      <Label>{t('permissions')}</Label>
      <Select.Trigger>
        {/* By comma in the page's language: React Aria's own list joins with an English "and". */}
        <Select.Value>
          {({ isPlaceholder, defaultChildren }) =>
            isPlaceholder
              ? defaultChildren
              : value.map((permission) => t(`permission.${permission}`)).join(', ')
          }
        </Select.Value>
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox selectionMode="multiple">
          {OCCASION_PERMISSIONS.map((permission) => (
            <ListBox.Item
              key={permission}
              id={permission}
              textValue={t(`permission.${permission}`)}
            >
              {t(`permission.${permission}`)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export type MemberFormProps = {
  /** A co-host being changed: their number is theirs and stays. */
  member?: OccasionMember;
  submitLabel: string;
  /** Says what went wrong, or null once it is saved. */
  onSubmit: (values: MemberValues) => Promise<string | null>;
  onRemove?: () => void;
};

/** A co-host as the host adds them: their name, the mobile they prove, what they may do. */
export function MemberForm({ member, submitLabel, onSubmit, onRemove }: MemberFormProps) {
  const t = useTranslations('functions.people');
  const gate = useTranslations('functions.gate');
  const [name, setName] = useState(member?.name ?? '');
  const [phone, setPhone] = useState('');
  const [permissions, setPermissions] = useState<OccasionPermission[]>(
    member ? [...member.permissions] : [],
  );
  const [isChecked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const isNameMissing = name.trim() === '';
  const isPhoneWrong = !member && !phoneSchema.safeParse(phone).success;

  async function submit() {
    setChecked(true);
    setProblem(null);

    if (isNameMissing || isPhoneWrong) {
      return;
    }

    setPending(true);
    setProblem(await onSubmit({ name: name.trim(), phone, permissions }));
    setPending(false);
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          isInvalid={isChecked && isNameMissing}
          isRequired
          maxLength={MEMBER_NAME_MAX_LENGTH}
          value={name}
          onChange={setName}
        >
          <Label>{t('name')}</Label>
          <Input autoComplete="off" />
          <FieldError />
        </TextField>
        {!member && (
          <TextField
            isInvalid={isChecked && isPhoneWrong}
            isRequired
            value={phone}
            onChange={setPhone}
          >
            <Label>{t('phone')}</Label>
            <Input autoComplete="off" inputMode="tel" type="tel" />
            <FieldError>{gate('phoneError')}</FieldError>
          </TextField>
        )}
      </div>
      <PermissionsField value={permissions} onChange={setPermissions} />
      {problem && <Problem message={problem} />}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {onRemove ? (
          <Button variant="danger-soft" onPress={onRemove}>
            {t('remove')}
          </Button>
        ) : (
          <span />
        )}
        <Button isPending={isPending} type="submit">
          {submitLabel}
        </Button>
      </div>
    </Form>
  );
}
