import type { MetadataRoute } from 'next';

const BACKGROUND = '#000000';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'TicketPulse Door',
    short_name: 'Door',
    description: 'Scan tickets and find guests at the door, with or without signal.',
    start_url: '/',
    scope: '/',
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
