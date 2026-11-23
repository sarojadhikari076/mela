import { melaAndroidAssetLinks, melaAppleAppSiteAssociation } from '@mela/contracts';
import { appLinkResponses } from '@mela/ui/app-links';

/** The storefront's files, which let its event, order and listing links open Mela (decision 1040). */
const files = appLinkResponses({
  apple: melaAppleAppSiteAssociation,
  android: melaAndroidAssetLinks,
});

export const appleAppSiteAssociationResponse = files.appleAppSiteAssociation;
export const assetLinksResponse = files.assetLinks;
