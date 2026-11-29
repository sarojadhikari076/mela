import { describe, expect, it, jest } from '@jest/globals';
import type { CodeContact, CodeOutcome } from '@mela/native/contact-code';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../test/render';

import { ContactCodeForm } from './contact-code-form';

const went = (): Promise<CodeOutcome> => Promise.resolve({ problem: null });

async function show() {
  const onSend = jest.fn((_contact: CodeContact) => went());
  const onVerify = jest.fn((_contact: CodeContact, _code: string) => went());

  await renderScreen(
    <ContactCodeForm
      icon="search"
      lead="Use the email or mobile you bought with."
      onSend={onSend}
      onVerify={onVerify}
      sentLead={(how, to) => `Sent by ${how} to ${to}`}
      title="Find your tickets"
    />,
  );

  return { onSend, onVerify };
}

describe('an email or a mobile, then its code (decisions 455 and 1033)', () => {
  it('takes an emailed code of letters and digits, in capitals', async () => {
    const { onSend, onVerify } = await show();

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'grace@example.com');
    await fireEvent.press(screen.getByText('Email me a code'));

    expect(onSend).toHaveBeenCalledWith({ email: 'grace@example.com' });
    expect(await screen.findByText('Sent by email to grace@example.com')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Code'), 'good12');
    await fireEvent.press(screen.getByText('Continue'));

    await waitFor(() => {
      expect(onVerify).toHaveBeenCalledWith({ email: 'grace@example.com' }, 'GOOD12');
    });
  });

  it('refuses a code too short to be one, without asking the API', async () => {
    const { onVerify } = await show();

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'grace@example.com');
    await fireEvent.press(screen.getByText('Email me a code'));
    await fireEvent.changeText(await screen.findByLabelText('Code'), '123');
    await fireEvent.press(screen.getByText('Continue'));

    expect(screen.getByText('Enter the 6 characters we sent you')).toBeTruthy();
    expect(onVerify).not.toHaveBeenCalled();
  });

  it('goes back to change the contact, keeping what was typed', async () => {
    await show();

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'grace@example.com');
    await fireEvent.press(screen.getByText('Email me a code'));
    await fireEvent.press(await screen.findByText('Use another email'));

    expect(screen.getByDisplayValue('grace@example.com')).toBeTruthy();
  });
});
