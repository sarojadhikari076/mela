import type { MetadataRoute } from 'next';

const BACKGROUND = '#000000';

/** What installing the dashboard gives a phone: the scanner, opening straight on it. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TicketPulse Scanner',
    short_name: 'Scanner',
    description: 'Scan tickets and find guests at the door.',
    start_url: '/scan',
    scope: '/scan',
    display: 'standalone',
    orientation: 'portrait',
    background_color: BACKGROUND,
    theme_color: BACKGROUND,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
