import type { DeviceStore } from '@mela/native/device-store';
import {
  authenticateAsync,
  getEnrolledLevelAsync,
  supportedAuthenticationTypesAsync,
} from 'expo-local-authentication';
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, Platform } from 'react-native';
import { useTranslations } from 'use-intl';

import { isLockDue, lockMethodOf, type LockMethod } from '../lib/lock';

/** Kept on the phone, not the account: the lock guards this phone, whoever signs in (990). */
const LOCK = 'app-lock';
const OFFERED = 'app-lock-offered';

/** What the lock keeps on the phone, which a fresh install clears (decision 994). */
export const LOCK_SETTINGS = [LOCK, OFFERED] as const;

/** Face ID or a fingerprint, falling back to the phone's passcode as the system does. */
async function confirmOwner(promptMessage: string): Promise<boolean> {
  const { success } = await authenticateAsync({ promptMessage });

  return success;
}

async function readLockMethod(): Promise<LockMethod | null> {
  const [level, types] = await Promise.all([
    getEnrolledLevelAsync(),
    supportedAuthenticationTypesAsync(),
  ]);

  return lockMethodOf(level, types, Platform.OS === 'ios' ? 'ios' : 'android');
}

export type AppLock = {
  /** How this phone unlocks the app, in words; null with no screen lock, undefined until known. */
  methodName: string | null | undefined;
  isOn: boolean;
  /** Offered once on this phone, at the first sign-in, whatever the answer. */
  isOffered: boolean;
  /** Signed in, with the lock down: the app shows only the lock screen. */
  isLocked: boolean;
  /** Turns the lock on or off once the owner proves it's them; says whether it changed. */
  setOn: (on: boolean) => Promise<boolean>;
  dismissOffer: () => void;
  unlock: () => Promise<void>;
};

const AppLockContext = createContext<AppLock | null>(null);

export function useAppLock(): AppLock {
  const lock = use(AppLockContext);

  if (!lock) {
    throw new Error('useAppLock is used outside AppLockProvider');
  }

  return lock;
}

type AppLockProviderProps = { store: DeviceStore; isSignedIn: boolean; children: ReactNode };

/**
 * Mela Business's app lock (decisions 981 and 990). With it on, the app locks as it opens and
 * after five minutes in the background, and asks for Face ID, a fingerprint or the phone's
 * passcode at once. Turning it on or off asks the same, so a borrowed phone can't switch it off.
 */
export function AppLockProvider({ store, isSignedIn, children }: AppLockProviderProps) {
  const t = useTranslations('lock');
  const [isOn, setIsOn] = useState(() => store.read(LOCK) === 'on');
  const [isOffered, setIsOffered] = useState(() => store.read(OFFERED) === 'yes');
  const [isDown, setIsDown] = useState(() => isSignedIn && store.read(LOCK) === 'on');
  const [method, setMethod] = useState<LockMethod | null>();
  const [wasSignedIn, setWasSignedIn] = useState(isSignedIn);
  const awaySince = useRef<number | null>(null);

  // Signing out, from the lock screen or anywhere, lifts the lock with the session.
  if (wasSignedIn !== isSignedIn) {
    setWasSignedIn(isSignedIn);

    if (!isSignedIn) {
      setIsDown(false);
    }
  }

  const isLocked = isDown && isSignedIn;

  async function unlock() {
    if (await confirmOwner(t('prompt'))) {
      setIsDown(false);
    }
  }

  async function setOn(on: boolean): Promise<boolean> {
    if (!(await confirmOwner(t('confirm')))) {
      return false;
    }

    store.write(LOCK, on ? 'on' : 'off');
    store.write(OFFERED, 'yes');
    setIsOn(on);
    setIsOffered(true);

    return true;
  }

  useEffect(() => {
    void readLockMethod().then(setMethod);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        awaySince.current = Date.now();
      } else if (state === 'active') {
        if (isOn && isSignedIn && isLockDue(awaySince.current, Date.now())) {
          setIsDown(true);
        }

        awaySince.current = null;
        // A screen lock set or removed in the phone's settings meanwhile.
        void readLockMethod().then(setMethod);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [isOn, isSignedIn]);

  // The lock asks as it falls, so opening the app is one look at the phone; a cancelled sheet
  // waits for the Unlock button. Only the fall asks: on a cold start the account's language
  // arrives after the phone's, and a second request makes iOS cancel the first.
  const prompt = useEffectEvent(() => t('prompt'));

  useEffect(() => {
    if (isLocked) {
      void confirmOwner(prompt()).then((success) => {
        if (success) {
          setIsDown(false);
        }
      });
    }
  }, [isLocked]);

  const value: AppLock = {
    methodName: method ? t(`method.${method}`) : method,
    isOn,
    isOffered,
    isLocked,
    setOn,
    dismissOffer: () => {
      store.write(OFFERED, 'yes');
      setIsOffered(true);
    },
    unlock,
  };

  return <AppLockContext value={value}>{children}</AppLockContext>;
}
