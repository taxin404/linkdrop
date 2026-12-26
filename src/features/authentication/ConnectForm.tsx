import { useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useSettings } from '@/features/settings/SettingsContext';
import {
  ApiClient,
  getErrorMessage,
  loginWithPassword,
  revokeSession,
  testConnection,
} from '@/lib/api';
import {
  getServerOrigin,
  normalizeServerUrl,
} from '@/lib/validation/url';
import { requestOriginPermission } from '@/lib/browser/permissions';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Checkbox } from '@/components/ui/Controls';
import { useToast } from '@/components/ui/Toast';
import type { AuthMethod, ConnectionSettings } from '@/types';

export function ConnectForm({
  onConnected,
  compact = false,
}: {
  onConnected?: () => void;
  compact?: boolean;
}) {
  const { setConnection, lastServerUrl } = useSettings();
  const { toast } = useToast();

  const [serverUrl, setServerUrl] = useState(lastServerUrl);
  const [allowHttp, setAllowHttp] = useState(false);
  const [method, setMethod] = useState<AuthMethod>('token');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);

  const busy = step !== null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    // All synchronous validation happens before the permission prompt so the
    // browser still sees a real user gesture.
    let normalized: string;
    try {
      normalized = normalizeServerUrl(serverUrl, { allowHttp });
    } catch (err) {
      setError(getErrorMessage(err));
      return;
    }
    if (method === 'token' && !token.trim()) {
      setError('Paste a Linkwarden access token.');
      return;
    }
    if (method === 'session') {
      if (username.trim().length < 3) {
        setError('Enter your Linkwarden username (at least 3 characters).');
        return;
      }
      if (password.length < 8) {
        setError('Linkwarden passwords are at least 8 characters.');
        return;
      }
    }

    const origin = getServerOrigin(normalized);
    const granted = await requestOriginPermission(origin);
    if (!granted) {
      setError(
        `Linkdrop needs permission to connect to ${origin}. Allow access when your browser asks, then try again.`,
      );
      return;
    }

    let createdSessionToken: string | null = null;
    try {
      let resolvedToken: string;
      if (method === 'token') {
        resolvedToken = token.trim();
        setStep('Testing connection…');
      } else {
        setStep('Signing in to Linkwarden…');
        createdSessionToken = await loginWithPassword(normalized, {
          username,
          password,
          code: code.trim() || undefined,
          sessionName: 'Linkdrop Browser Extension',
        });
        resolvedToken = createdSessionToken;
        setStep('Verifying connection…');
      }

      const client = new ApiClient({ baseUrl: normalized, token: resolvedToken });
      const result = await testConnection(client);

      const next: ConnectionSettings = {
        serverUrl: normalized,
        token: resolvedToken,
        authMethod: method,
        userId: result.user.id,
        username: result.user.username ?? null,
        displayName: result.user.name ?? result.user.username ?? null,
        serverVersion: result.version,
        allowHttp,
      };
      await setConnection(next);
      setToken('');
      setPassword('');
      setCode('');
      toast({
        title: 'Connected to Linkwarden',
        description: result.version ? `Server ${result.version}` : normalized,
        variant: 'success',
      });
      onConnected?.();
    } catch (err) {
      if (createdSessionToken) {
        // Best effort cleanup of a session token created moments ago.
        try {
          await revokeSession(
            new ApiClient({ baseUrl: normalized, token: createdSessionToken }),
          );
        } catch {
          // Ignore cleanup errors; the token was never stored locally.
        }
      }
      setError(getErrorMessage(err));
    } finally {
      setStep(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <Link2 className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">Linkwarden server</p>
          <p className="text-[11px] text-ink-muted">
            Connect to your own self-hosted instance
          </p>
        </div>
      </div>

      <Field label="Server URL" htmlFor="connect-server">
        <Input
          id="connect-server"
          value={serverUrl}
          onChange={(e) => {
            setServerUrl(e.target.value);
            setError(null);
          }}
          placeholder="https://linkwarden.example.com"
          autoComplete="url"
          spellCheck={false}
          required
        />
      </Field>

      <Checkbox
        checked={allowHttp}
        onChange={(e) => setAllowHttp(e.target.checked)}
        label={
          <span>
            Allow HTTP for a trusted local server{' '}
            <span className="text-ink-faint">(not recommended)</span>
          </span>
        }
      />

      <div>
        <div className="flex rounded-lg border border-line bg-surface-sunken p-0.5">
          <button
            type="button"
            onClick={() => {
              setMethod('token');
              setError(null);
            }}
            className={cn(
              'focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors',
              method === 'token'
                ? 'bg-surface-raised text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Access token
            <span className="rounded bg-brand-50 px-1 text-[9px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
              recommended
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('session');
              setError(null);
            }}
            className={cn(
              'focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors',
              method === 'session'
                ? 'bg-surface-raised text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <UserRound className="h-3.5 w-3.5" />
            Username & password
          </button>
        </div>
      </div>

      {method === 'token' ? (
        <Field
          label="Access token"
          htmlFor="connect-token"
          hint="Create one in Linkwarden under Settings → Access Tokens. It is stored only in this browser profile’s extension storage."
        >
          <div className="relative">
            <Input
              id="connect-token"
              type={showToken ? 'text' : 'password'}
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                setError(null);
              }}
              placeholder="Paste your Linkwarden API token"
              autoComplete="off"
              spellCheck={false}
              required
              className="pr-9"
            />
            <button
              type="button"
              aria-label={showToken ? 'Hide token' : 'Show token'}
              onClick={() => setShowToken((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-faint hover:text-ink"
            >
              {showToken ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </Field>
      ) : (
        <>
          <Field label="Username" htmlFor="connect-username">
            <Input
              id="connect-username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError(null);
              }}
              placeholder="Your Linkwarden username or email"
              autoComplete="username"
              required
            />
          </Field>
          <Field label="Password" htmlFor="connect-password">
            <div className="relative">
              <Input
                id="connect-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Your Linkwarden password"
                autoComplete="current-password"
                required
                className="pr-9"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-faint hover:text-ink"
              >
                {showPassword ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </Field>
          <Field
            label="Two-factor code (optional)"
            htmlFor="connect-code"
            hint="Your password is exchanged once for a long-lived app session token and is never stored by Linkdrop."
          >
            <Input
              id="connect-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6-digit code if enabled"
              autoComplete="one-time-code"
              maxLength={20}
            />
          </Field>
        </>
      )}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-snug text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="break-words">{error}</span>
        </div>
      ) : null}

      <Button type="submit" className="w-full" loading={busy}>
        {busy ? step : 'Connect to Linkwarden'}
      </Button>

      {!compact ? (
        <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-sunken/70 px-3 py-2.5 text-[10px] leading-relaxed text-ink-muted">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p>
            Linkdrop talks directly to your Linkwarden server and nowhere else. Your
            token is kept in <code className="font-mono">storage.local</code> for this
            browser profile; anyone with access to this profile can read extension
            storage. Linkdrop never logs tokens and never stores passwords.
          </p>
        </div>
      ) : null}
    </form>
  );
}
