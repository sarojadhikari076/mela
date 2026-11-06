/**
 * Hands a file to the browser from data already in the page. One home, because both apps do it:
 * the dashboard's CSV exports and the storefront's copy of someone's own record.
 */
const REVOKE_DELAY_MS = 10_000;

export function saveBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.click();
  // After the browser has picked the file up, which a click doesn't wait for. Revoking straight
  // away cancels the download, and does it silently: the page looks like it worked.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
}
