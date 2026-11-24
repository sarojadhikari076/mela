import { FormGroup, SwitchRow, useIsInFormGroup } from '@mela/native/ui/form-group';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

type SwitchFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  label: string;
  /** What turning it on does, such as what an email carries. */
  description: string;
};

/**
 * A yes or no a form asks, such as emailing the tickets, with what saying yes does: a row of its
 * group, or a card of its own where it stands alone (decision 1080).
 */
export function SwitchField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  description,
}: SwitchFieldProps<Values, Output>) {
  const isInGroup = useIsInFormGroup();
  const {
    field: { value, onChange },
  } = useController({ control, name });
  const row = (
    <SwitchRow description={description} label={label} onChange={onChange} value={value === true} />
  );

  return isInGroup ? row : <FormGroup>{row}</FormGroup>;
}
