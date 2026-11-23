import { describe, expect, it } from 'vitest';

import { appleAppSiteAssociationResponse, assetLinksResponse } from './app-links';

const FINGERPRINT = Array.from({ length: 32 }, () => '0F').join(':');

describe('the files that let the storefront’s links open Mela (decision 1040)', () => {
  it('names Mela by its team once the team is set, and is Not found before', async () => {
    const response = appleAppSiteAssociationResponse('ABCDE12345');
    const file = (await response.json()) as { applinks: { details: { appIDs: string[] }[] } };

    expect(file.applinks.details[0]?.appIDs).toEqual(['ABCDE12345.com.melatickets.app']);
    expect(appleAppSiteAssociationResponse('').status).toBe(404);
  });

  it('lets Android open the links for Mela’s certificates only', async () => {
    const response = assetLinksResponse(FINGERPRINT);
    const [link] = (await response.json()) as { target: { package_name: string } }[];

    expect(link?.target.package_name).toBe('com.melatickets.app');
    expect(assetLinksResponse('AB:CD').status).toBe(404);
  });
});
