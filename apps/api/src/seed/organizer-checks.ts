import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import type { PrismaClient } from '@mela/db';
import sharp from 'sharp';

import { accountSealRing } from '../modules/payouts/domain/account-seal-ring.js';
import { lastFour } from '../modules/payouts/domain/organizer-check.js';
import { seal } from '../modules/payouts/domain/sealed-text.js';

const UPLOADS_BUCKET = process.env.STORAGE_UPLOADS_BUCKET ?? '';
const RUPEE_ORGANISER_SLUG = 'dhun-live';
/** Invented: a PAN and an account that belong to nobody. */
const ACCOUNT_NUMBER = '00101234567890';

const DOCUMENTS = [
  { kind: 'IDENTITY', fileName: 'citizenship-certificate.png', label: 'Citizenship certificate' },
  { kind: 'PAN_CERTIFICATE', fileName: 'pan-certificate.png', label: 'PAN certificate' },
  { kind: 'BANK_PROOF', fileName: 'cheque.png', label: 'Cheque' },
] as const;

/** A plain card naming the document, so a reviewer opening it sees what a real one would be. */
function placeholder(label: string): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500">
    <rect width="100%" height="100%" fill="#f4f1ea"/>
    <rect x="24" y="24" width="752" height="452" fill="none" stroke="#9a8f7a" stroke-width="4"/>
    <text x="400" y="230" font-family="sans-serif" font-size="40" text-anchor="middle" fill="#3d3a33">${label}</text>
    <text x="400" y="290" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#6b6556">Seeded stand-in · Pemba Lama</text>
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

/**
 * Decision 464: Dhun Live has sent its identity check again after changing it, so the console's
 * queue has one to review, approve or send back, and its Settings show a check being looked at. Safe to repeat: once the
 * check exists, whatever happened to it on screen is left alone.
 */
export async function seedOrganizerChecks(prisma: PrismaClient, storage: S3Client) {
  const organization = await prisma.organization.findUnique({
    where: { slug: RUPEE_ORGANISER_SLUG },
  });
  const secret = process.env.BETTER_AUTH_SECRET;

  if (
    !organization ||
    !secret ||
    (await prisma.organizerVerification.count({ where: { organizationId: organization.id } })) > 0
  ) {
    return;
  }

  const sentAt = new Date(Date.now() - 26 * 3_600_000);

  await prisma.organizerVerification.create({
    data: {
      organizationId: organization.id,
      status: 'SUBMITTED',
      kind: 'INDIVIDUAL',
      legalName: 'Pemba Lama',
      panNumber: '301234567',
      address: 'Jhamsikhel Road, Lalitpur 3',
      phone: '+9779812345678',
      bankName: 'Nabil Bank',
      bankBranch: 'Pulchowk',
      accountName: 'Pemba Lama',
      // Sealed as `AccountSeal` seals, so a seeded number opens as a real one does.
      accountNumberSealed: seal(
        accountSealRing(secret, process.env.PAYOUT_SEAL_KEYS),
        ACCOUNT_NUMBER,
        organization.id,
      ),
      accountNumberLast4: lastFour(ACCOUNT_NUMBER),
      submittedAt: sentAt,
      // Approved once, before the Pokhara payout (`payouts.ts`); sent again after a change.
      approvedAt: new Date('2026-10-20T08:00:00.000Z'),
    },
  });

  for (const { kind, fileName, label } of DOCUMENTS) {
    const body = await placeholder(label);
    const storageKey = `organizer-checks/${organization.id}/seed-${kind.toLowerCase()}`;

    await storage.send(
      new PutObjectCommand({
        Bucket: UPLOADS_BUCKET,
        Key: storageKey,
        Body: body,
        ContentType: 'image/png',
      }),
    );
    await prisma.verificationDocument.create({
      data: {
        organizationId: organization.id,
        kind,
        fileName,
        contentType: 'image/png',
        sizeBytes: body.length,
        storageKey,
        uploadedAt: sentAt,
      },
    });
  }
}
