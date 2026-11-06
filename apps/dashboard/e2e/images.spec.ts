import path from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { expect, test, createEvent, STORAGE_STATE } from './support';

test.use({ storageState: STORAGE_STATE });

/** A real photo from the repository, which is large enough to show re-encoding works. */
// A real photograph, because this spec checks that an upload is converted to WebP. It used to be
// the sign-in page's artwork doing double duty; that page has no artwork now (decision 318), so
// the file lives here, where its only job is to be uploaded.
const PHOTO = path.resolve(import.meta.dirname, 'fixtures/photo.jpg');

const fileInput = (picker: Locator) => picker.locator('input[type="file"]');

async function openImages(page: Page, name: string) {
  await createEvent(page, name);
  await page.getByRole('link', { name: 'Edit event' }).click();
  await page.getByRole('tab', { name: 'Images' }).click();

  return {
    cover: page.getByRole('group', { name: 'Cover image', exact: true }),
    logo: page.getByRole('group', { name: 'Logo', exact: true }),
  };
}

test('a cover and logo upload, show as WebP, and can be removed', async ({ page }) => {
  const { cover, logo } = await openImages(page, `E2E Images ${String(Date.now())}`);

  await expect(cover).toContainText('Drag an image here');

  await fileInput(cover).setInputFiles(PHOTO);

  const image = cover.getByRole('img', { name: 'Cover image' });

  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('src', /\.webp$/);
  expect(
    await image.evaluate((element) => {
      const photo = element as HTMLImageElement;

      return photo.decode().then(() => photo.naturalWidth);
    }),
  ).toBeGreaterThan(0);

  await fileInput(logo).setInputFiles(PHOTO);
  await expect(logo.getByRole('img', { name: 'Logo' })).toBeVisible();

  await page.reload();
  await expect(cover.getByRole('img', { name: 'Cover image' })).toBeVisible();

  await cover.getByRole('button', { name: 'Remove' }).click();
  await expect(cover).toContainText('Drag an image here');
});

test('a file that isn’t an image is refused, with a reason', async ({ page }) => {
  const { cover } = await openImages(page, `E2E Bad Image ${String(Date.now())}`);

  await fileInput(cover).setInputFiles({
    name: 'not-really.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<html><script>alert(1)</script></html>'),
  });
  await expect(cover.getByRole('alert')).toContainText('isn’t a JPEG, PNG or WebP');

  await fileInput(cover).setInputFiles({
    name: 'notes.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  });
  await expect(cover.getByRole('alert')).toContainText('Use a JPEG, PNG or WebP image');
  await expect(cover).toContainText('Drag an image here');
});

test('a ticket keeps its image, on the board and in the editor', async ({ page }) => {
  await createEvent(page, `E2E Ticket Image ${String(Date.now())}`);
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await page.getByRole('button', { name: 'Gig or club night' }).click();
  await page.getByRole('button', { name: 'Add ticket to Merchandise' }).click();

  const drawer = page.getByRole('dialog', { name: 'Add to Merchandise' });
  const picker = drawer.getByRole('group', { name: 'Image', exact: true });

  await drawer.getByRole('textbox', { name: 'Name' }).fill('Tour T-Shirt');
  await drawer.getByLabel('Price (£)').fill('20');
  await drawer.getByLabel('Quantity').fill('100');
  await fileInput(picker).setInputFiles(PHOTO);
  await expect(picker.getByRole('img', { name: 'Image' })).toBeVisible();
  await drawer.getByRole('button', { name: 'Add ticket' }).click();
  await expect(drawer).toBeHidden();

  await expect(page.getByTestId('ticket-Tour T-Shirt').locator('img')).toHaveAttribute(
    'src',
    /\.webp$/,
  );
});
