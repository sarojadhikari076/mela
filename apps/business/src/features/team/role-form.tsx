import type { InvitableRole } from '@mela/contracts';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormGroup, Notice } from '../../shared/form-parts';
import { SelectField, type SelectOptionItem } from '../../shared/select-field';

export type RoleFormProps = {
  /** Their role now, which the form starts on. */
  role: InvitableRole;
  /** The roles this person may hand out, each with what it may do. */
  roles: readonly (SelectOptionItem & { value: InvitableRole })[];
  /** Null once saved, else why not. */
  onSave: (role: InvitableRole) => Promise<string | null>;
};

/** A member's new role (decision 1018), saved only once it differs from the one they have. */
export function RoleForm({ role: current, roles, onSave }: RoleFormProps) {
  const t = useTranslations('team.changeRole');
  const words = useTranslations('teamApp');
  const [role, setRole] = useState(current);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={words('roleNote')}>
        <SelectField
          label={t('role')}
          onChange={(next) => {
            const chosen = roles.find(({ value }) => value === next);

            if (chosen) {
              setRole(chosen.value);
            }
          }}
          options={roles}
          value={role}
        />
      </FormGroup>
      <Button
        isDisabled={isSaving || role === current}
        onPress={() => {
          setIsSaving(true);
          setProblem(null);
          void onSave(role).then((answer) => {
            setProblem(answer);
            setIsSaving(false);
          });
        }}
      >
        {t('submit')}
      </Button>
    </View>
  );
}
