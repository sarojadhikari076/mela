'use client';

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { SIDEBAR_COOKIE } from '../../lib/navigation';

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** Where Cmd or Ctrl B means bold, or moves a cursor, and never "collapse the sidebar". */
const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'url',
  'tel',
  'password',
  'number',
  'date',
  'time',
]);

function isTyping(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) {
    return true;
  }

  if (target instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(target.type);
  }

  return target instanceof HTMLElement && target.isContentEditable;
}

type SidebarState = {
  isCollapsed: boolean;
  toggle: () => void;
  /** Lets the phone drawer close after a link is chosen. */
  onNavigate?: () => void;
};

const SidebarContext = createContext<SidebarState>({
  isCollapsed: false,
  toggle: () => undefined,
});

export const useSidebar = () => use(SidebarContext);

type MenuState = { isOpen: boolean; setIsOpen: (isOpen: boolean) => void };

/** The phone sheet, opened from the top bar's menu button or the bottom bar's More. */
const MenuContext = createContext<MenuState>({ isOpen: false, setIsOpen: () => undefined });

export const useMenuSheet = () => use(MenuContext);

export type SidebarProviderProps = {
  defaultCollapsed: boolean;
  children: ReactNode;
};

export function SidebarProvider({ defaultCollapsed, children }: SidebarProviderProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // The cookie is written here and not inside the updater: React may call an updater twice, and
  // a reducer that has a side effect in it is a reducer that runs it twice.
  const toggle = useCallback(() => {
    const next = !isCollapsed;

    document.cookie = `${SIDEBAR_COOKIE}=${next ? 'collapsed' : 'expanded'}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
    setIsCollapsed(next);
  }, [isCollapsed]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'b') {
        return;
      }

      // Not while something is being typed in: there the shortcut belongs to the text, not to us.
      if (isTyping(event.target)) {
        return;
      }

      event.preventDefault();
      toggle();
    }

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toggle]);

  const value = useMemo(() => ({ isCollapsed, toggle }), [isCollapsed, toggle]);
  const menu = useMemo(() => ({ isOpen: isMenuOpen, setIsOpen: setIsMenuOpen }), [isMenuOpen]);

  return (
    <SidebarContext value={value}>
      <MenuContext value={menu}>{children}</MenuContext>
    </SidebarContext>
  );
}

export type ExpandedSidebarScopeProps = {
  onNavigate: () => void;
  children: ReactNode;
};

/** The phone drawer always shows labels, whatever the desktop sidebar is doing. */
export function ExpandedSidebarScope({ onNavigate, children }: ExpandedSidebarScopeProps) {
  const value = useMemo(
    () => ({ isCollapsed: false, toggle: () => undefined, onNavigate }),
    [onNavigate],
  );

  return <SidebarContext value={value}>{children}</SidebarContext>;
}
