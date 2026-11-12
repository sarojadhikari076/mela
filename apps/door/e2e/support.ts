import { randomUUID } from 'node:crypto';

import { orderTicketsSchema } from '@mela/contracts';
import { test as base, expect, type Page } from '@playwright/test';
import QRCode from 'qrcode';

export { expect };
export type { Page };

/**
 * Where the apps are. `pnpm test:e2e` sets these to its own port block, so a run can sit beside a
 * `pnpm dev`. The defaults are the dev stack's, which `pnpm test:e2e:dev` drives.
 */
const STOREFRONT = process.env.WEB_URL ?? 'http://localhost:3000';
export const DOOR_APP = process.env.DOOR_URL ?? 'http://localhost:3002';
export const API = `${process.env.API_URL ?? 'http://localhost:4000'}/v1`;

/** From `pnpm db:seed`: on Riverside at the Main gate, and on Moonlight at any gate. */
export const DOOR = { email: 'door@mela.com', password: 'Admin@123', name: 'Dee Door' };

/**
 * Stands in for the camera with a canvas showing whatever `window.showQr` was last given, so the
 * real reader decodes real frames. Each page gets it before any of the app's code runs.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      const canvas = document.createElement('canvas');
      let picture: HTMLImageElement | null = null;

      canvas.width = 640;
      canvas.height = 640;
      Object.assign(window, {
        showQr: async (source: string | null) => {
          if (!source) {
            picture = null;
            return;
          }

          const next = new Image();

          next.src = source;
          await next.decode();
          picture = next;
        },
      });

      const draw = () => {
        const context = canvas.getContext('2d');

        if (context) {
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);

          if (picture) {
            context.drawImage(picture, 80, 80);
          }
        }

        requestAnimationFrame(draw);
      };

      draw();
      navigator.mediaDevices.getUserMedia = () => Promise.resolve(canvas.captureStream(10));
    });
    await provide(page);
  },
});

/** Puts a ticket in front of the camera. Null clears it, so the same code can be shown again. */
export async function showTicket(page: Page, credential: string | null) {
  const image = credential ? await QRCode.toDataURL(credential, { width: 480, margin: 4 }) : null;

  await page.evaluate(async (source) => {
    await (window as unknown as { showQr: (value: string | null) => Promise<void> }).showQr(source);
  }, image);
}

/** A real free order on Moonlight Jazz Night, and what its ticket's QR code holds. */
export async function buyTicket(page: Page) {
  const buyer = await page.context().newPage();
  const name = `Guest ${randomUUID().slice(0, 6)}`;

  await buyer.goto(`${STOREFRONT}/e/moonlight-jazz-night`);

  const tickets = buyer.getByRole('region', { name: 'Tickets' });

  await tickets.getByRole('button', { name: 'One more Free Pre-show Talk' }).click();
  await tickets.getByRole('button', { name: 'Continue' }).click();
  await buyer.getByLabel('First name').fill(name.split(' ')[0] ?? 'Guest');
  await buyer.getByLabel('Last name').fill(name.split(' ')[1] ?? 'One');
  await buyer
    .getByLabel('Email', { exact: true })
    .fill(`door-${randomUUID().slice(0, 8)}@example.com`);
  await buyer.getByLabel('Phone').fill('07700 900123');
  await buyer.getByLabel('Address', { exact: true }).fill('1 Clifton Road');
  await buyer.getByLabel('Town or city').fill('Bristol');
  await buyer.getByLabel('Postcode').fill('BS1 5TR');
  // The event is 18+, which every ticket in it now asks for, whatever the ticket's own age (553).
  await buyer.getByText(/Everyone in this order will be 18 or over/).click();
  await buyer.getByRole('button', { name: 'Get tickets' }).click();
  await buyer.getByRole('link', { name: 'View your tickets' }).click();
  await expect(buyer).toHaveURL(/\/orders\/ME-/);

  const { pathname, hash } = new URL(buyer.url());
  const code = pathname.split('/').pop() ?? '';
  // A busy machine answers with a problem before the order exists, so only a 200 is read, and
  // anything else is waited out rather than parsed.
  const read = async () => {
    const response = await fetch(`${API}/orders/${code}`, {
      headers: { 'x-order-token': hash.slice(1) },
    });

    return response.ok ? orderTicketsSchema.parse(await response.json()) : null;
  };

  await expect.poll(async () => (await read())?.tickets.length).toBe(1);

  const ticket = (await read())?.tickets[0];

  await buyer.close();

  return {
    name,
    credential: ticket?.credential ?? '',
    manualCode: ticket?.manualCode ?? '',
    ticketId: ticket?.id ?? '',
  };
}

export async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email').fill(DOOR.email);
  await page.getByLabel('Password').fill(DOOR.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Which event are you scanning?' })).toBeVisible();
}

/** Opens Moonlight and waits until its guest list is on the phone. */
export async function openMoonlight(page: Page) {
  await page.getByRole('button', { name: /Moonlight Jazz Night/ }).click();
  await expect(page.getByRole('status').filter({ hasText: /Up to date/ })).toBeVisible({
    timeout: 20_000,
  });
}

/** The full-screen answer, not Next's route announcer, which is also an alert. */
export const resultOf = (page: Page) => page.getByRole('button').getByRole('alert');
