import { Radio } from '@heroui/react';

/**
 * One radio for each value, named by `labelOf` in the account's language: the shape every choice
 * in the ticket and option forms takes, so they read and behave alike.
 */
export function radioOptions<Value extends string>(
  values: readonly Value[],
  labelOf: (value: Value) => string,
) {
  return values.map((value) => (
    <Radio key={value} value={value}>
      <Radio.Content>
        <Radio.Control>
          <Radio.Indicator />
        </Radio.Control>
        {labelOf(value)}
      </Radio.Content>
    </Radio>
  ));
}
