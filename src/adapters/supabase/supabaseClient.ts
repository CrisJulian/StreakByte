import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const EPHEMERAL_FLAG_KEY = 'sb-auth-ephemeral';

function safeStorageGet(store: Storage | undefined, key: string): string | null {
  try {
    return store ? store.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(store: Storage | undefined, key: string, value: string): void {
  try {
    store?.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function safeStorageRemove(store: Storage | undefined, key: string): void {
  try {
    store?.removeItem(key);
  } catch {
    // Ignore private-mode restrictions
  }
}

function isEphemeralSession(): boolean {
  if (typeof window === 'undefined') return false;
  return safeStorageGet(window.sessionStorage, EPHEMERAL_FLAG_KEY) === '1';
}

/**
 * Configures whether Supabase persists the auth session across browser restarts
 * (`localStorage`) or keeps it scoped to the current tab/session (`sessionStorage`).
 */
export function setAuthPersistence(keepLoggedIn: boolean): void {
  if (typeof window === 'undefined') return;
  if (keepLoggedIn) {
    safeStorageRemove(window.sessionStorage, EPHEMERAL_FLAG_KEY);
  } else {
    safeStorageSet(window.sessionStorage, EPHEMERAL_FLAG_KEY, '1');
  }
}

export const authStorage = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null;
    if (isEphemeralSession()) {
      return safeStorageGet(window.sessionStorage, key);
    }
    return safeStorageGet(window.localStorage, key) ?? safeStorageGet(window.sessionStorage, key);
  },
  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    if (isEphemeralSession()) {
      safeStorageSet(window.sessionStorage, key, value);
      safeStorageRemove(window.localStorage, key);
    } else {
      safeStorageSet(window.localStorage, key, value);
      safeStorageRemove(window.sessionStorage, key);
    }
  },
  removeItem(key: string): void {
    if (typeof window === 'undefined') return;
    safeStorageRemove(window.localStorage, key);
    safeStorageRemove(window.sessionStorage, key);
  },
};

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          flowType: 'pkce',
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
          storage: authStorage,
        },
      })
    : null;
