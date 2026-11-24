import { describe, expect, it, jest } from '@jest/globals';
import type { AuditEntry } from '@mela/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { ActivityScreen, type ActivityScreenProps } from './activity-screen';
import { BrandingScreen, type BrandingScreenProps } from './branding-screen';
import { PublicProfileForm, type PublicProfileFormProps } from './public-profile-form';

describe('Settings › Organisation › Branding', () => {
  it('saves a colour only once it differs from the one in use', async () => {
    const onSave = jest.fn<BrandingScreenProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<BrandingScreen brandColor="RED" onSave={onSave} />);
    await fireEvent.press(screen.getByText('Save colour'));

    expect(onSave).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Teal'));
    await fireEvent.press(screen.getByText('Save colour'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('TEAL');
    });
  });
});

describe('Settings › Organisation › Public profile', () => {
  it('saves the lines about it and its links, one added and one taken off', async () => {
    const onSave = jest.fn<PublicProfileFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(
      <PublicProfileForm
        onSave={onSave}
        profile={{ about: 'Live music by the river.', links: ['https://riverside.example'] }}
      />,
    );
    await fireEvent.press(screen.getByText('Add a link'));
    await fireEvent.changeText(screen.getByLabelText('Link 2'), 'https://instagram.com/riverside');
    await fireEvent.press(screen.getByLabelText('Remove link 1'));
    await fireEvent.press(screen.getByText('Save profile'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        about: 'Live music by the river.',
        links: ['https://instagram.com/riverside'],
      });
    });
  });

  it('asks for a full address starting https://', async () => {
    const onSave = jest.fn<PublicProfileFormProps['onSave']>(() => Promise.resolve(null));

    await renderScreen(<PublicProfileForm onSave={onSave} profile={{ about: '', links: [] }} />);
    await fireEvent.press(screen.getByText('Add a link'));
    await fireEvent.changeText(screen.getByLabelText('Link 1'), 'riverside.example');
    await fireEvent.press(screen.getByText('Save profile'));

    expect(await screen.findByText('Enter a full address, starting https://')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});

const ROLE_CHANGE: AuditEntry = {
  id: '019a0000-0000-7000-8000-000000000001',
  action: 'MEMBER_ROLE_CHANGED',
  actorName: 'Asha Admin',
  actorEmail: 'admin@mela.com',
  targetId: 'eve',
  targetLabel: 'Eve Manager',
  before: { role: 'event_manager' },
  after: { role: 'admin' },
  ip: null,
  at: '2026-11-23T09:30:00.000Z',
};

describe('Settings › Organisation › Activity', () => {
  it('says what happened, who did it and when, and narrows by area', async () => {
    const props: ActivityScreenProps = {
      search: '',
      onSearch: jest.fn(),
      category: null,
      onCategory: jest.fn(),
      entries: [ROLE_CHANGE],
      timeZone: 'Europe/London',
      failed: false,
      onRetry: jest.fn(),
      hasMore: false,
      onMore: jest.fn(),
      isRefreshing: false,
      onRefresh: jest.fn(),
      total: { total: 12 },
    };

    await renderScreen(<ActivityScreen {...props} />);
    await fireEvent.press(screen.getByText('Team'));

    expect(screen.getByText(/Eve Manager/)).toBeTruthy();
    expect(screen.getByText(/^Asha Admin · 23 Nov, /)).toBeTruthy();
    expect(props.onCategory).toHaveBeenCalledWith('TEAM');
    expect(screen.getByText('12 entries')).toBeTruthy();
  });
});
