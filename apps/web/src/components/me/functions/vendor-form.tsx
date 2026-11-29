'use client';

import {
  Button,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  Select,
  TextField,
} from '@heroui/react';
import {
  OCCASION_NOTE_MAX_LENGTH,
  OCCASION_VENDOR_NAME_MAX_LENGTH,
  VENDOR_CATEGORIES,
  type OccasionVendor,
  type VendorCategory,
} from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { rupeesToMinor, typedRupees } from './rupees';

const isCategory = (value: unknown): value is VendorCategory =>
  (VENDOR_CATEGORIES as readonly unknown[]).includes(value);

export type VendorValues = {
  category: VendorCategory;
  name: string;
  phone: string;
  agreedMinor: number | null;
  note: string;
};

type CategoryFieldProps = { value: VendorCategory; onChange: (category: VendorCategory) => void };

function CategoryField({ value, onChange }: CategoryFieldProps) {
  const t = useTranslations('functions.money');

  return (
    <Select
      fullWidth
      value={value}
      onChange={(key) => {
        if (isCategory(key)) {
          onChange(key);
        }
      }}
    >
      <Label>{t('category')}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {VENDOR_CATEGORIES.map((category) => (
            <ListBox.Item key={category} id={category} textValue={t(`categories.${category}`)}>
              {t(`categories.${category}`)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/** The boxes as a vendor fills them: a Nepali mobile without its +977, the sum in rupees. */
function draftOf(vendor: OccasionVendor | undefined) {
  if (!vendor) {
    return { category: 'PANDIT' as VendorCategory, name: '', phone: '', agreed: '', note: '' };
  }

  return {
    category: vendor.category,
    name: vendor.name,
    phone: vendor.phone.replace(/^\+977/, ''),
    agreed: typedRupees(vendor.agreedMinor),
    note: vendor.note,
  };
}

export type VendorFormProps = {
  vendor?: OccasionVendor;
  /** A member without `MONEY` keeps the list but sets no sums. */
  seesMoney: boolean;
  submitLabel: string;
  onSubmit: (values: VendorValues) => Promise<string | null>;
};

/** A vendor as the family knows them: the service, a name, a mobile, what was agreed, a note. */
export function VendorForm({ vendor, seesMoney, submitLabel, onSubmit }: VendorFormProps) {
  const t = useTranslations('functions.money');
  const [start] = useState(() => draftOf(vendor));
  const [category, setCategory] = useState<VendorCategory>(start.category);
  const [name, setName] = useState(start.name);
  const [phone, setPhone] = useState(start.phone);
  const [agreed, setAgreed] = useState(start.agreed);
  const [note, setNote] = useState(start.note);
  const [isChecked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const agreedMinor = rupeesToMinor(agreed);
  const problems = { name: name.trim() === '', agreed: Number.isNaN(agreedMinor) };

  async function submit() {
    setChecked(true);
    setProblem(null);

    if (problems.name || problems.agreed) {
      return;
    }

    setPending(true);
    setProblem(
      await onSubmit({
        category,
        name: name.trim(),
        phone: phone.trim(),
        agreedMinor,
        note: note.trim(),
      }),
    );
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
        <CategoryField value={category} onChange={setCategory} />
        <TextField
          isInvalid={isChecked && problems.name}
          isRequired
          maxLength={OCCASION_VENDOR_NAME_MAX_LENGTH}
          value={name}
          onChange={setName}
        >
          <Label>{t('name')}</Label>
          <Input autoComplete="off" />
          <FieldError />
        </TextField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField value={phone} onChange={setPhone}>
          <Label>{t('phone')}</Label>
          <Input autoComplete="off" inputMode="tel" type="tel" />
        </TextField>
        {seesMoney && (
          <TextField isInvalid={isChecked && problems.agreed} value={agreed} onChange={setAgreed}>
            <Label>{t('agreedField')}</Label>
            <Input inputMode="numeric" />
            <FieldError />
          </TextField>
        )}
      </div>
      <TextField maxLength={OCCASION_NOTE_MAX_LENGTH} value={note} onChange={setNote}>
        <Label>{t('note')}</Label>
        <Input autoComplete="off" />
        <Description>{t('noteHint')}</Description>
      </TextField>
      {problem && <Problem message={problem} />}
      <Button className="self-end" isPending={isPending} type="submit">
        {submitLabel}
      </Button>
    </Form>
  );
}
