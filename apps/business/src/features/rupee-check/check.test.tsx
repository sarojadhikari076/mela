import { describe, expect, it, jest } from '@jest/globals';
import type { OrganizerCheck } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { fileProblem } from './check-files';
import { CheckScreen, type CheckScreenProps } from './check-screen';

const DRAFT: OrganizerCheck = {
  status: 'DRAFT',
  kind: 'INDIVIDUAL',
  legalName: 'Asha Shrestha',
  panNumber: '123456789',
  registrationNumber: '',
  address: 'Lalitpur',
  phone: '9841000001',
  bankName: 'Nabil Bank',
  bankBranch: 'Pulchowk',
  accountName: 'Asha Shrestha',
  accountNumberLast4: '4321',
  documents: [
    {
      id: '019a0000-0000-7000-8000-000000000001',
      kind: 'PAN_CERTIFICATE',
      fileName: 'pan.pdf',
      contentType: 'application/pdf',
      sizeBytes: 120_000,
      uploadedAt: '2026-11-20T09:00:00.000Z',
    },
  ],
  missing: ['IDENTITY', 'BANK_PROOF'],
  reviewNote: '',
  submittedAt: null,
  reviewedAt: null,
  canBePaid: false,
  version: 3,
};

async function openCheck(overrides: Partial<CheckScreenProps> = {}) {
  const props: CheckScreenProps = {
    check: DRAFT,
    canEdit: true,
    timeZone: 'Asia/Kathmandu',
    uploading: null,
    onSave: jest.fn<CheckScreenProps['onSave']>((input) =>
      Promise.resolve({ saved: { ...DRAFT, ...input } }),
    ),
    onAddDocument: jest.fn(),
    isSending: false,
    onSend: jest.fn(),
    ...overrides,
  };

  await renderScreen(<CheckScreen {...props} />);

  return props;
}

describe('the rupee payouts check', () => {
  it('lists the documents a person needs, adds one, and holds sending while any is missing', async () => {
    const props = await openCheck();

    await fireEvent.press(screen.getByText('Citizenship certificate or passport'));
    await fireEvent.press(screen.getByText('Send to Mela for checking'));

    expect(screen.getByText(/^pan\.pdf, added /)).toBeTruthy();
    expect(props.onAddDocument).toHaveBeenCalledWith('IDENTITY');
    expect(props.onSend).not.toHaveBeenCalled();
    expect(
      screen.getByText('2 things still to fill in or add before you can send this.'),
    ).toBeTruthy();
  });

  it('saves changed details, never refilling the account number', async () => {
    const props = await openCheck();

    expect(screen.getByText('Saved, ending 4321. Type a new one only to change it')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Branch'), 'Jawalakhel');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(props.onSave).toHaveBeenCalledWith(
        expect.objectContaining({ bankBranch: 'Jawalakhel' }),
      );
    });
    expect(props.onSave).toHaveBeenCalledWith(
      expect.not.objectContaining({ accountNumber: expect.anything() }),
    );
  });

  it('sends a complete check', async () => {
    const props = await openCheck({ check: { ...DRAFT, missing: [] } });

    await fireEvent.press(screen.getByText('Send to Mela for checking'));

    expect(props.onSend).toHaveBeenCalled();
  });

  it('shows the details to anyone but the owner, the account by its last four', async () => {
    await openCheck({ canEdit: false, check: { ...DRAFT, status: 'SUBMITTED' } });

    expect(screen.getByText('••••4321')).toBeTruthy();
    expect(screen.queryByText('Send to Mela for checking')).toBeNull();
  });

  it('refuses a file of the wrong type or over 10 MB before uploading', () => {
    expect(fileProblem({ uri: 'x', name: 'a.heic', type: 'image/heic', size: 1 })).toBe(
      'wrongType',
    );
    expect(fileProblem({ uri: 'x', name: 'a.pdf', type: 'application/pdf', size: 11e6 })).toBe(
      'tooBig',
    );
    expect(fileProblem({ uri: 'x', name: 'a.pdf', type: 'application/pdf', size: 1e6 })).toBeNull();
  });
});
