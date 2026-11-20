import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderScreen } from '../../../test/render';

import { ComingScreen } from './coming-screen';

describe('a tab still to come (decision 995)', () => {
  it('says so, and opens the same page on the dashboard', async () => {
    const onOpenDashboard = jest.fn();

    await renderScreen(
      <ComingScreen
        header={<Text>Calendar</Text>}
        onOpenDashboard={onOpenDashboard}
        section="Calendar"
      />,
    );

    expect(
      screen.getByText('Calendar comes to the app next. Until then, it’s on the dashboard.'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Open on the dashboard'));

    expect(onOpenDashboard).toHaveBeenCalled();
  });
});
