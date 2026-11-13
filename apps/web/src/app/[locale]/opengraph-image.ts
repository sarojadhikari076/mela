import { shareCard } from '../../components/marketing/share-card';

/**
 * The home page's card, and every page's that has none of its own. Next adds a file like this
 * only to its own segment's metadata, and a page that sets `openGraph` drops what it added, so
 * the layout, `pageAddresses` and the event page name it themselves (`siteShareImage`).
 */
const card = shareCard('home');

export const { alt, size, contentType, generateStaticParams } = card;
export default card.Image;
