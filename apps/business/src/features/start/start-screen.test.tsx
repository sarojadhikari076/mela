import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { StartScreen } from './start-screen';

describe('StartScreen', () => {
  it('names the app', async () => {
    await renderScreen(<StartScreen />);

    expect(screen.getByText('Mela Business')).toBeTruthy();
  });
});
