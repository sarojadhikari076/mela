import { Button, Dialog, Input, Label, TextField } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

export type TypedConfirmProps = {
  isOpen: boolean;
  title: string;
  description: string;
  /** What must be typed, exactly, before the answer is taken: an event's name, as the web asks. */
  phrase: string;
  label: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onClose: () => void;
};

/**
 * A yes that has to be typed (decision 1063), for what can't be taken back and reaches many
 * people, such as cancelling an event: the same rule as the dashboard's dialog, so the phone is
 * never the easier place to do it by mistake.
 */
export function TypedConfirm({
  isOpen,
  title,
  description,
  phrase,
  label,
  confirm,
  cancel,
  onConfirm,
  onClose,
}: TypedConfirmProps) {
  const [typed, setTyped] = useState('');
  const close = () => {
    setTyped('');
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="gap-4">
          <View className="gap-1.5">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Description>{description}</Dialog.Description>
          </View>
          <TextField>
            <Label>{label}</Label>
            <Input
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setTyped}
              placeholder={phrase}
              value={typed}
            />
          </TextField>
          <View className="gap-2">
            <Button
              isDisabled={typed.trim() !== phrase}
              onPress={() => {
                setTyped('');
                onConfirm();
              }}
              variant="danger"
            >
              {confirm}
            </Button>
            <Button onPress={close} variant="secondary">
              {cancel}
            </Button>
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}
