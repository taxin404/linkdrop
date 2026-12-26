import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiClient, revokeSession } from '@/lib/api';
import {
  clearConnection,
  loadConnection,
  loadPreferences,
  saveConnection,
  savePreferences,
} from '@/lib/storage/storage';
import {
  DEFAULT_PREFERENCES,
  EMPTY_CONNECTION,
  type ConnectionSettings,
  type Preferences,
} from '@/types';

interface SettingsContextValue {
  ready: boolean;
  connection: ConnectionSettings | null;
  preferences: Preferences;
  client: ApiClient | null;
  isConnected: boolean;
  lastServerUrl: string;
  updatePreferences: (patch: Partial<Preferences>) => Promise<void>;
  setConnection: (connection: ConnectionSettings) => Promise<void>;
  updateConnection: (patch: Partial<ConnectionSettings>) => Promise<void>;
  disconnect: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

function applyTheme(theme: Preferences['theme']) {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', dark);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  const [connection, setConnectionState] = useState<ConnectionSettings | null>(null);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [lastServerUrl, setLastServerUrl] = useState('');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [storedConnection, storedPreferences] = await Promise.all([
          loadConnection(),
          loadPreferences(),
        ]);
        if (cancelled) return;
        setConnectionState(storedConnection);
        if (storedConnection?.serverUrl) setLastServerUrl(storedConnection.serverUrl);
        setPreferences(storedPreferences);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applyTheme(preferences.theme);
    if (
      preferences.theme !== 'system' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyTheme('system');
    media.addEventListener?.('change', listener);
    return () => media.removeEventListener?.('change', listener);
  }, [preferences.theme]);

  const updatePreferences = useCallback(
    async (patch: Partial<Preferences>) => {
      setPreferences((current) => ({ ...current, ...patch }));
      try {
        const saved = await savePreferences(patch);
        setPreferences(saved);
      } catch {
        // Storage failures should not crash the popup; keep the in-memory value.
      }
    },
    [],
  );

  const setConnection = useCallback(
    async (next: ConnectionSettings) => {
      await saveConnection(next);
      queryClient.clear();
      setLastServerUrl(next.serverUrl);
      setConnectionState(next);
    },
    [queryClient],
  );

  const updateConnection = useCallback(
    async (patch: Partial<ConnectionSettings>) => {
      if (!connection) return;
      const next = { ...connection, ...patch };
      await saveConnection(next);
      setConnectionState(next);
    },
    [connection],
  );

  const disconnect = useCallback(async () => {
    if (connection) {
      if (connection.authMethod === 'session') {
        try {
          const client = new ApiClient({
            baseUrl: connection.serverUrl,
            token: connection.token,
          });
          await revokeSession(client);
        } catch {
          // Even if revoking fails (offline/expired), disconnect locally.
        }
      }
      await clearConnection();
    }
    queryClient.clear();
    setConnectionState(null);
  }, [connection, queryClient]);

  const client = useMemo(() => {
    if (!connection?.serverUrl || !connection.token) return null;
    return new ApiClient({
      baseUrl: connection.serverUrl,
      token: connection.token,
    });
  }, [connection]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ready,
      connection,
      preferences,
      client,
      isConnected: Boolean(connection?.serverUrl && connection?.token),
      lastServerUrl,
      updatePreferences,
      setConnection,
      updateConnection,
      disconnect,
    }),
    [
      ready,
      connection,
      preferences,
      client,
      lastServerUrl,
      updatePreferences,
      setConnection,
      updateConnection,
      disconnect,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export { EMPTY_CONNECTION };
