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

export type SidebarProviderProps = {
  defaultCollapsed: boolean;
  children: ReactNode;
};

export function SidebarProvider({ defaultCollapsed, children }: SidebarProviderProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  const toggle = useCallback(() => {
    setIsCollapsed((collapsed) => {
      document.cookie = `${SIDEBAR_COOKIE}=${collapsed ? 'expanded' : 'collapsed'}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;

      return !collapsed;
    });
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggle();
      }
    }

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toggle]);

  const value = useMemo(() => ({ isCollapsed, toggle }), [isCollapsed, toggle]);

  return <SidebarContext value={value}>{children}</SidebarContext>;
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
