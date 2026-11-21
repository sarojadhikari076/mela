import { describe, expect, it } from 'vitest';

import { appleAppSiteAssociationResponse, assetLinksResponse } from './app-links';

const FINGERPRINT = Array.from({ length: 32 }, () => '0F').join(':');

describe('the files that let links open Mela Business (decision 1002)', () => {
  it('names the app by its team once the team is set, and is Not found before', async () => {
    const response = appleAppSiteAssociationResponse('ABCDE12345');
    const file = (await response.json()) as { webcredentials: { apps: string[] } };

    expect(response.headers.get('content-type')).toMatch(/^application\/json/);
    expect(file.webcredentials.apps).toEqual(['ABCDE12345.com.melatickets.business']);
    expect(appleAppSiteAssociationResponse('').status).toBe(404);
    expect(appleAppSiteAssociationResponse('not-a-team').status).toBe(404);
  });

  it('lists every signing certificate given, and none that isn’t one', async () => {
    const response = assetLinksResponse(`${FINGERPRINT}, ${FINGERPRINT.replaceAll('0F', 'A1')}`);
    const [link] = (await response.json()) as {
      target: { sha256_cert_fingerprints: string[] };
    }[];

    expect(link?.target.sha256_cert_fingerprints).toHaveLength(2);
    expect(assetLinksResponse('').status).toBe(404);
    expect(assetLinksResponse(`${FINGERPRINT},AB:CD`).status).toBe(404);
  });
});
