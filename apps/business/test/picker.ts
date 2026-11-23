import { fireEvent, screen } from '@testing-library/react-native';

/** Opens a picker by its label and chooses an answer, as a thumb would (decision 1015). */
export async function pick(label: string, answer: string) {
  await fireEvent.press(screen.getByLabelText(label));
  await fireEvent.press(await screen.findByText(answer));
}
