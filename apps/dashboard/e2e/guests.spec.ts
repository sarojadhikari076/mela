import { createEvent, expect, STORAGE_STATE, test, type Page } from './support';

test.use({ storageState: STORAGE_STATE });

const CSV = [
  'First name,Last name,Email,Ticket,Quantity,Note',
  'Billie,Holiday,,Crew Pass,2,Support act',
  'Nina,Simone,,,1,Duplicate of the hand-added guest',
  '=cmd,,,,,',
  'Count,Basie,,Backstage,1,',
].join('\n');

/** A new event with one entry ticket, which is all a guest needs. */
async function eventWithTicket(page: Page, name: string) {
  await createEvent(page, name);

  const eventPath = new URL(page.url()).pathname;

  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Gig or club night' }).click();
  await page.getByRole('button', { name: 'Add ticket to Tickets' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add to Tickets' });

  await drawer.getByRole('textbox', { name: 'Name' }).fill('Crew Pass');
  await drawer.getByLabel('Price (£)').fill('20');
  await drawer.getByLabel('Quantity').fill('10');
  await drawer.getByRole('button', { name: 'Add ticket' }).click();
  await expect(drawer).toBeHidden();

  return eventPath;
}

test('adds guests by hand and by CSV, and takes one off', async ({ page }) => {
  const eventPath = await eventWithTicket(page, `E2E Guests ${String(Date.now())}`);

  await page.goto(`${eventPath}/guests`);
  await expect(page.getByRole('heading', { name: 'No guests yet' })).toBeVisible();

  await page.getByRole('button', { name: 'Add guest' }).click();

  const add = page.getByRole('dialog', { name: 'Add a guest' });

  await add.getByRole('textbox', { name: 'First name' }).fill('Nina');
  await add.getByRole('textbox', { name: 'Last name' }).fill('Simone');
  await add.getByRole('textbox', { name: 'Note' }).fill('+1 from the band');
  await add.getByRole('button', { name: 'Add guest' }).click();
  await expect(add).toBeHidden();
  await expect(page.getByRole('rowheader', { name: /Nina Simone/ })).toBeVisible();
  await expect(page.getByText('1 place given')).toBeVisible();

  await page.getByRole('button', { name: 'Upload CSV' }).click();

  const upload = page.getByRole('dialog', { name: 'Upload guests' });

  await upload.locator('input[type=file]').setInputFiles({
    name: 'band.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(CSV),
  });
  await expect(upload.getByText('1 guest ready')).toBeVisible();
  await expect(upload.getByText('1 already listed')).toBeVisible();
  await expect(upload.getByText('2 rows with problems')).toBeVisible();
  await expect(upload.getByText("The first name can't start with = or @")).toBeVisible();
  await expect(upload.getByText(/No ticket called "Backstage"/)).toBeVisible();
  await expect(upload.getByText('Crew Pass: 2 places needed, 9 left.')).toBeVisible();
  await upload.getByRole('button', { name: 'Add 1 guest' }).click();
  await expect(upload).toBeHidden();

  const billie = page.getByRole('row', { name: /Billie Holiday/ });

  await expect(billie).toContainText('band.csv');
  await expect(page.getByText('3 places given')).toBeVisible();

  await billie.getByRole('button', { name: 'Actions for Billie Holiday' }).click();
  await page.getByRole('menuitem', { name: 'Take off the list' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Take off the list' }).click();
  await expect(billie).toContainText('Revoked');
  await expect(page.getByText('1 place given')).toBeVisible();

  await page.goto(`${eventPath}/attendees`);
  await expect(page.getByRole('row', { name: /Nina Simone/ })).toContainText('Guest');
});
