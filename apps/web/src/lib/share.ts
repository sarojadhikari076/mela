/**
 * Where a link can be sent from the buyer's own apps (decisions 449 and 792): Mela sends nothing,
 * the buyer's app does. `text` already holds the link, as WhatsApp and Viber take one message.
 */
export function shareLinks(text: string, url: string) {
  const message = encodeURIComponent(text);

  const link = encodeURIComponent(url);

  return {
    whatsapp: `https://wa.me/?text=${message}`,
    viber: `viber://forward?text=${message}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${link}`,
    /** Messenger's app, on a phone; its web dialog needs an app id Mela doesn't have. */
    messenger: `fb-messenger://share/?link=${link}`,
  };
}

/** The event's own address with `ref=share`, so an organiser can later see what sharing sold. */
export function sharedUrl(pageUrl: string): string {
  const url = new URL(pageUrl);

  url.search = '';
  url.hash = '';
  url.searchParams.set('ref', 'share');

  return url.toString();
}
