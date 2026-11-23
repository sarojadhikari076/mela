import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { InvalidImageError } from '../domain/media-errors.js';

import { reencodeImage } from './image-processor.js';

const LIMITS = { maxWidth: 800, maxHeight: 800 };

const solid = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#2d6a9f' } });

describe('reencodeImage', () => {
  it.each([
    ['JPEG', () => solid(40, 20).jpeg().toBuffer()],
    ['PNG', () => solid(40, 20).png().toBuffer()],
    ['WebP', () => solid(40, 20).webp().toBuffer()],
  ])('turns a %s into WebP', async (_name, make) => {
    const image = await reencodeImage(await make(), LIMITS);

    expect((await sharp(image.data).metadata()).format).toBe('webp');
    expect(image).toMatchObject({ width: 40, height: 20 });
  });

  it('removes metadata, so a photo can’t give away where it was taken', async () => {
    const input = await solid(40, 20)
      .withExif({ IFD0: { Make: 'SecretCamera' }, IFD3: { GPSLatitudeRef: 'N' } })
      .jpeg()
      .toBuffer();

    expect(input.includes('SecretCamera')).toBe(true);

    const { data } = await reencodeImage(input, LIMITS);

    expect(data.includes('SecretCamera')).toBe(false);
    expect((await sharp(data).metadata()).exif).toBeUndefined();
  });

  it('shrinks a large image to fit, keeping its shape', async () => {
    expect(await reencodeImage(await solid(1600, 800).png().toBuffer(), LIMITS)).toMatchObject({
      width: 800,
      height: 400,
    });
  });

  it('never enlarges a small image', async () => {
    expect(await reencodeImage(await solid(100, 50).png().toBuffer(), LIMITS)).toMatchObject({
      width: 100,
      height: 50,
    });
  });

  it('turns a sideways phone photo the right way up', async () => {
    const sideways = await solid(40, 20).withMetadata({ orientation: 6 }).jpeg().toBuffer();

    expect((await sharp(sideways).metadata()).orientation).toBe(6);

    expect(await reencodeImage(sideways, LIMITS)).toMatchObject({ width: 20, height: 40 });
  });

  it('keeps transparency, which logos need', async () => {
    const seeThrough = await sharp({
      create: { width: 40, height: 20, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.5 } },
    })
      .png()
      .toBuffer();
    const { data } = await reencodeImage(seeThrough, LIMITS);

    expect((await sharp(data).metadata()).hasAlpha).toBe(true);
  });

  it.each([
    ['text with an image name', () => Promise.resolve(Buffer.from('<html>not an image</html>'))],
    ['an empty file', () => Promise.resolve(Buffer.alloc(0))],
    [
      'an SVG, which can carry scripts',
      () => Promise.resolve(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ],
    ['a GIF', () => solid(10, 10).gif().toBuffer()],
    ['a truncated JPEG', async () => (await solid(400, 400).jpeg().toBuffer()).subarray(0, 300)],
  ])('refuses %s', async (_name, make) => {
    await expect(reencodeImage(await make(), LIMITS)).rejects.toBeInstanceOf(InvalidImageError);
  });

  it('refuses a small file that would unpack into a huge image', async () => {
    const bomb = await sharp({
      create: { width: 8_000, height: 8_000, channels: 3, background: '#000' },
    })
      .png({ compressionLevel: 9 })
      .toBuffer();

    expect(bomb.length).toBeLessThan(1024 * 1024);
    await expect(reencodeImage(bomb, LIMITS)).rejects.toBeInstanceOf(InvalidImageError);
    // Compressing 64 million black pixels takes seconds, more with every suite running at once in
    // the commit hook; the time is the fixture's, not the refusal's.
  }, 30_000);
});
