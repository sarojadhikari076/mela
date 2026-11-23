import { androidAssetLinks, appleAppSiteAssociation } from '@mela/contracts';
import { appLinkResponses } from '@mela/ui/app-links';

/** The dashboard's files, which let its links open Mela Business (decision 1002). */
const files = appLinkResponses({ apple: appleAppSiteAssociation, android: androidAssetLinks });

export const appleAppSiteAssociationResponse = files.appleAppSiteAssociation;
export const assetLinksResponse = files.assetLinks;
