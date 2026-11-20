'use client';

import { Checkbox, CheckboxGroup, Label } from '@heroui/react';
import { DELEGATE_PERMISSIONS, type DelegatePermission } from '@mela/contracts';
import { useTranslations } from 'next-intl';

export type DelegatePermissionsProps = {
  value: readonly DelegatePermission[];
  onChange: (permissions: DelegatePermission[]) => void;
  label: string;
  isDisabled?: boolean;
  className?: string;
};

const isPermission = (value: string): value is DelegatePermission =>
  (DELEGATE_PERMISSIONS as readonly string[]).includes(value);

/**
 * What a delegate may do beyond seeing the function (decision 924): one box a permission, in the
 * order `DELEGATE_PERMISSIONS` lists them, so a permission a later slice adds appears here with
 * only its words to write (`family.delegates.permission`).
 */
export function DelegatePermissions({
  value,
  onChange,
  label,
  isDisabled = false,
  className,
}: DelegatePermissionsProps) {
  const t = useTranslations('family.delegates.permission');

  return (
    <CheckboxGroup
      aria-label={label}
      className={className}
      isDisabled={isDisabled}
      value={[...value]}
      onChange={(chosen) => {
        onChange(chosen.filter(isPermission));
      }}
    >
      {DELEGATE_PERMISSIONS.map((permission) => (
        <Checkbox key={permission} value={permission}>
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>{t(permission)}</Label>
          </Checkbox.Content>
        </Checkbox>
      ))}
    </CheckboxGroup>
  );
}
