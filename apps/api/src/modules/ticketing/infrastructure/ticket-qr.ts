import QRCode from 'qrcode';

/** Twice the size it's shown, so it stays sharp on a phone's screen. */
const PIXELS = 360;
const QUIET_ZONE_MODULES = 2;

/** Black on white, whatever the theme, because scanners need the contrast. */
export function renderTicketQr(credential: string): Promise<Buffer> {
  return QRCode.toBuffer(credential, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: QUIET_ZONE_MODULES,
    width: PIXELS,
    color: { dark: '#000000', light: '#ffffff' },
  });
}

/** The same QR as SVG, which a seller's screen draws at any size from a few kilobytes. */
export function renderTicketQrSvg(credential: string): Promise<string> {
  return QRCode.toString(credential, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: QUIET_ZONE_MODULES,
    color: { dark: '#000000', light: '#ffffff' },
  });
}
