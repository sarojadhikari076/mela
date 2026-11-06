/**
 * How tall the bar pinned to the bottom of the window is, measured by `StickyActionBar` and read
 * by the site footer, which leaves that much room below itself so the page can be scrolled clear
 * of the bar. It lives here, and not beside the bar, because the footer renders on the server and
 * may not read a value out of a client module.
 */
export const STICKY_BAR_HEIGHT = '--sticky-bar-height';
