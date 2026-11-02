import { randomUUID } from 'node:crypto';

import { orderTicketsSchema } from '@ticketpulse/contracts';
import QRCode from 'qrcode';

import { expect, STORAGE_STATE, test, type Page } from './support';

const STOREFRONT = 'http://localhost:3000';
const API = 'http://localhost:4000/v1';

/** A real free order, with what its ticket's QR code really holds. */
async function buyTicket(page: Page) {
  const buyer = await page.context().newPage();

  await buyer.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

  const tickets = buyer.getByRole('region', { name: 'Tickets' });

  await tickets.getByRole('button', { name: 'One more Free Pre-show Talk' }).click();
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await buyer.getByLabel('First name').fill('Door');
  await buyer.getByLabel('Last name').fill('Tester');
  await buyer
    .getByLabel('Email', { exact: true })
    .fill(`door-${randomUUID().slice(0, 8)}@example.com`);
  await buyer.getByLabel('Phone').fill('07700 900123');
  await buyer.getByLabel('Address', { exact: true }).fill('1 Clifton Road');
  await buyer.getByLabel('Town or city').fill('Bristol');
  await buyer.getByLabel('Postcode').fill('BS1 5TR');
  await buyer.getByRole('button', { name: 'Get tickets' }).click();
  await buyer.getByRole('link', { name: 'View your tickets' }).click();
  await expect(buyer).toHaveURL(/\/orders\/TP-/);

  const { pathname, hash } = new URL(buyer.url());
  const code = pathname.split('/').pop() ?? '';
  const order = await expect
    .poll(async () => {
      const response = await fetch(`${API}/orders/${code}`, {
        headers: { 'x-order-token': hash.slice(1) },
      });
      const body = orderTicketsSchema.parse(await response.json());

      return body.tickets.length;
    })
    .toBe(1)
    .then(async () =>
      orderTicketsSchema.parse(
        await (
          await fetch(`${API}/orders/${code}`, { headers: { 'x-order-token': hash.slice(1) } })
        ).json(),
      ),
    );

  await buyer.close();

  const ticket = order.tickets[0];

  return { credential: ticket?.credential ?? '', manualCode: ticket?.manualCode ?? '' };
}

/** Puts a QR code in front of the "camera", so the real reader decodes real frames. */
async function pointCameraAt(page: Page, credential: string) {
  const image = await QRCode.toDataURL(credential, { width: 480, margin: 4 });

  await page.addInitScript((source) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');

      canvas.width = 640;
      canvas.height = 640;

      const picture = new Image();

      picture.src = source;
      await picture.decode();

      const draw = () => {
        const context = canvas.getContext('2d');

        context?.drawImage(picture, 80, 80);
        requestAnimationFrame(draw);
      };

      draw();

      return canvas.captureStream(10);
    };
  }, image);
}

test.describe('door scanner', () => {
  test.use({ storageState: STORAGE_STATE });

  test('a camera scan lets a ticket in once, and a second scan is refused', async ({ page }) => {
    const { credential } = await buyTicket(page);

    await pointCameraAt(page, credential);
    await page.goto('/scan');
    await page.getByRole('link', { name: 'Moonlight Jazz Night' }).click();

    await expect(page.getByRole('button').getByRole('alert')).toContainText('Let them in', {
      timeout: 15_000,
    });
    await expect(page.getByRole('button').getByRole('alert')).toContainText('Door Tester');
    await expect(page.getByRole('button').getByRole('alert')).toBeHidden({ timeout: 5000 });

    await expect(page.getByRole('button').getByRole('alert')).toContainText('Already used', {
      timeout: 15_000,
    });
    await expect(page.getByRole('button').getByRole('alert')).toContainText('Let in');
  });

  test('search finds a guest, lets them in, and undoes it', async ({ page }) => {
    const { manualCode } = await buyTicket(page);

    await page.goto('/scan');
    await page.getByRole('link', { name: 'Moonlight Jazz Night' }).click();
    await page.getByRole('button', { name: 'Search' }).click();
    await page.getByLabel('Name, door code, order code or email').fill(manualCode);

    const guest = page.getByRole('listitem').filter({ hasText: 'Door Tester' });

    await guest.getByRole('button', { name: 'Let in' }).click();
    await expect(page.getByRole('button').getByRole('alert')).toContainText('Let them in');
    await expect(page.getByRole('button').getByRole('alert')).toBeHidden({ timeout: 5000 });

    await guest.getByRole('button', { name: 'Undo' }).click();
    await expect(guest.getByRole('button', { name: 'Let in' })).toBeVisible();
  });

  test('the dashboard installs as the scanner', async ({ page }) => {
    const response = await page.request.get('/manifest.webmanifest');

    expect(await response.json()).toMatchObject({ start_url: '/scan', display: 'standalone' });
  });
});
