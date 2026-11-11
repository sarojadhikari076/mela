/**
 * WCAG 2.4.1: the first thing a keyboard reaches, so the shell's navigation can be stepped over
 * instead of tabbed through on every page. Out of sight until it has focus, and then a real
 * control over the top-left corner, because something nobody can see is not a way past anything.
 *
 * It needs an `id="main"` on the page's main column. The dashboard and the door app put it on their
 * `<main>`; the storefront puts it on a wrapper that every route renders inside.
 */
export function SkipLink() {
  return (
    <a
      className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-4 focus-visible:left-4 focus-visible:z-50 focus-visible:rounded-sm focus-visible:bg-surface focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-medium focus-visible:text-foreground focus-visible:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      href="#main"
    >
      Skip to content
    </a>
  );
}
