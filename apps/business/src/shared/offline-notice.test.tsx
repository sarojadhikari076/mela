import { afterEach, describe, expect, it } from '@jest/globals';
import { onlineManager } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react-native';

import { renderScreen } from '../../test/render';

import { OfflineNotice } from './offline-notice';

const A_MINUTE_AGO = Date.now() - 60_000;

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('the offline notice (decision 994)', () => {
  it('says nothing while the phone is online', async () => {
    await renderScreen(<OfflineNotice updatedAt={A_MINUTE_AGO} />);

    expect(screen.queryByText("You're offline")).toBeNull();
  });

  it('says so as the connection goes, and from when the answers on screen are', async () => {
    await renderScreen(<OfflineNotice updatedAt={A_MINUTE_AGO} />);

    await act(() => {
      onlineManager.setOnline(false);
    });

    expect(screen.getByText("You're offline")).toBeTruthy();
    expect(screen.getByText(/^Showing what this phone last knew, at \d{2}:\d{2}\.$/)).toBeTruthy();
  });

  it('reads in Nepali, with Nepali digits', async () => {
    onlineManager.setOnline(false);

    await renderScreen(<OfflineNotice updatedAt={A_MINUTE_AGO} />, 'ne');

    expect(screen.getByText('तपाईं अफलाइन हुनुहुन्छ')).toBeTruthy();
    expect(screen.getByText(/^यो फोनले [०-९]{2}:[०-९]{2} मा/)).toBeTruthy();
  });
});
