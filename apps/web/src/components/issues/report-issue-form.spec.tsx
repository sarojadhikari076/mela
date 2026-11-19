import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '../../../test/msw';
import { render } from '../../../test/render';

import { ReportIssueForm } from './report-issue-form';

const REPORT = '*/v1/events/:slug/issues';

function form() {
  return render(
    <ReportIssueForm
      emergencyNumber="999"
      eventName="Riverside Festival 2027"
      orderCode={undefined}
      organiserName="Riverside Events"
      slug="riverside-festival-2027"
    />,
  );
}

/** Decision 870: five fields, with what happened split into the summary and details the team reads. */
describe('the problem report', () => {
  it('asks five things, and sends what happened as a summary and its details', async () => {
    const sent: Record<string, unknown>[] = [];

    server.use(
      http.post(REPORT, async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>);

        return HttpResponse.json({ reference: 'IR-7KQ2M9' }, { status: 201 });
      }),
    );

    const screen = await form();

    await screen.getByText('Lost something').click();
    await screen
      .getByLabelText(/What happened\?/)
      .fill('Lost a blue rucksack\nBy the main stage bar, about 9pm');
    await screen.getByLabelText(/Your name/).fill('Ada Byron');
    await screen.getByLabelText(/^Email/).fill('ada@example.com');
    await screen.getByRole('button', { name: 'Send report' }).click();

    await expect.element(screen.getByText(/IR-7KQ2M9/)).toBeVisible();
    expect(sent[0]).toMatchObject({
      kind: 'LOST_ITEM',
      summary: 'Lost a blue rucksack',
      details: 'Lost a blue rucksack\nBy the main stage bar, about 9pm',
      name: 'Ada Byron',
      email: 'ada@example.com',
    });
    expect(sent[0]).not.toHaveProperty('location');
    expect(sent[0]).not.toHaveProperty('when');
  });

  it('makes the emergency line the loudest thing on the page for a safety report', async () => {
    const screen = await form();

    await screen.getByText('Safety concern').click();

    await expect
      .element(screen.getByRole('alert').getByText(/In danger\? Call 999 now/))
      .toBeVisible();
  });

  it('says what is missing, without sending anything', async () => {
    const screen = await form();

    await screen.getByRole('button', { name: 'Send report' }).click();

    await expect.element(screen.getByText('Choose what this is about')).toBeVisible();
    await expect.element(screen.getByText('Say in a few words what happened')).toBeVisible();
  });
});
