import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  CheckCircle2,
  Database,
  ExternalLink,
  Info,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  RotateCw,
  Server,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useSettings } from './SettingsContext';
import { useCollections, useTags } from '@/hooks/useData';
import {
  getErrorMessage,
  testConnection,
} from '@/lib/api';
import { openExternalUrl } from '@/lib/browser/tabs';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Controls';
import { ConfirmDialog } from '@/components/ui/Overlay';
import { CollectionSelect } from '@/components/collections/CollectionSelect';
import { TagInput } from '@/components/tags/TagInput';
import { useToast } from '@/components/ui/Toast';
import type {
  GridDensity,
  LayoutPreference,
  SaveAction,
  ThemePreference,
} from '@/types';

function Section({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-start gap-2 px-0.5">
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
        <div>
          <h2 className="text-xs font-semibold tracking-tight text-ink">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      <div className="space-y-3 rounded-xl border border-line bg-surface-raised p-3 shadow-card">
        {children}
      </div>
    </section>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string; icon?: React.ComponentType<{ className?: string }> }>;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex rounded-lg border border-line bg-surface-sunken p-0.5"
    >
      {options.map((option) => {
        const Icon = option.icon;
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors',
              active
                ? 'bg-surface-raised text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function SettingsView() {
  const {
    connection,
    preferences,
    client,
    updatePreferences,
    updateConnection,
    disconnect,
  } = useSettings();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const collectionsQuery = useCollections();
  const tagsQuery = useTags();
  const [testing, setTesting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const testNow = async () => {
    if (!client) return;
    setTesting(true);
    try {
      const result = await testConnection(client);
      await updateConnection({
        userId: result.user.id,
        username: result.user.username ?? connection?.username ?? null,
        displayName:
          result.user.name ?? result.user.username ?? connection?.displayName ?? null,
        serverVersion: result.version,
      });
      toast({
        title: 'Connection is working',
        description: `Signed in as ${
          result.user.username ?? result.user.name ?? 'Linkwarden user'
        }${result.version ? ` · ${result.version}` : ''}`,
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Connection test failed',
        description: getErrorMessage(error),
        variant: 'error',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnect();
    setConfirmDisconnect(false);
    toast({ title: 'Disconnected from Linkwarden', variant: 'info' });
  };

  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      await disconnect();
      toast({
        title: 'Ready to reconnect',
        description: 'Enter your server details or a new access token.',
        variant: 'info',
      });
    } finally {
      setReconnecting(false);
    }
  };

  const clearCache = () => {
    queryClient.clear();
    void queryClient.refetchQueries();
    toast({
      title: 'Cache cleared',
      description: 'Fresh data will be loaded from Linkwarden.',
      variant: 'success',
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface/95 px-3 pb-2.5 pt-3 backdrop-blur">
        <h1 className="text-sm font-semibold tracking-tight text-ink">Settings</h1>
        <p className="mt-0.5 text-[11px] text-ink-muted">
          Connection, defaults, appearance and behavior
        </p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="mx-auto w-full max-w-xl space-y-4 pb-4">
          <Section
            title="Account"
            description="Linkwarden is the source of truth. Linkdrop stores only your connection token and UI preferences locally."
            icon={Server}
          >
            <div className="flex items-start gap-2.5 rounded-lg border border-line bg-surface-sunken/60 p-2.5">
              <span className="mt-1 flex h-2 w-2 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.15)]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink">
                  {connection?.displayName || connection?.username || 'Connected'}
                </p>
                <p className="truncate text-[11px] text-ink-muted">
                  {connection?.username ? `@${connection.username} · ` : ''}
                  {connection?.serverUrl}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-muted">
                  <span className="rounded-full border border-line bg-surface-raised px-1.5 py-0.5">
                    {connection?.authMethod === 'session'
                      ? 'App session token'
                      : 'Access token'}
                  </span>
                  {connection?.serverVersion ? (
                    <span className="rounded-full border border-line bg-surface-raised px-1.5 py-0.5">
                      Linkwarden {connection.serverVersion}
                    </span>
                  ) : null}
                  {connection?.allowHttp ? (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                      HTTP allowed for local server
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void testNow()}
                loading={testing}
              >
                {!testing ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                Test connection
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (connection?.serverUrl) void openExternalUrl(connection.serverUrl);
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Linkwarden
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleReconnect()}
                loading={reconnecting}
              >
                <RotateCw className="h-3.5 w-3.5" />
                Reconnect
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDisconnect(true)}
                className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Disconnect
              </Button>
            </div>

            <div className="flex items-start gap-2 text-[10px] leading-relaxed text-ink-faint">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600/80 dark:text-emerald-400/80" />
              <p>
                Your token is stored in browser extension local storage and sent only
                to your configured server. Disconnecting deletes the local token and
                revokes app sessions when Linkwarden allows it. Anyone with access to
                this browser profile can read extension storage, so keep your device
                secure.
              </p>
            </div>
          </Section>

          <Section
            title="Bookmark defaults"
            description="Used for quick save, context-menu saves and keyboard shortcuts."
            icon={Bookmark}
          >
            <div>
              <label className="field-label" htmlFor="default-collection">
                Default collection
              </label>
              <CollectionSelect
                id="default-collection"
                collections={collectionsQuery.data ?? []}
                value={preferences.defaultCollectionId}
                onChange={(id) => void updatePreferences({ defaultCollectionId: id })}
                allowNone
                noneLabel="Unorganized (Linkwarden default)"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="default-tags">
                Default tags
              </label>
              <TagInput
                id="default-tags"
                value={preferences.defaultTags}
                onChange={(tags) => void updatePreferences({ defaultTags: tags })}
                suggestions={tagsQuery.data ?? []}
                placeholder="Tags added to every saved page…"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="save-action">
                Default save button action
              </label>
              <Select
                id="save-action"
                value={preferences.saveAction}
                onChange={(e) =>
                  void updatePreferences({
                    saveAction: e.target.value as SaveAction,
                  })
                }
              >
                <option value="quick-save">Open quick save form</option>
                <option value="instant">Save immediately with defaults</option>
              </Select>
              <p className="mt-1 text-[10px] leading-snug text-ink-faint">
                Instant save checks for duplicates first and opens the quick save form
                if the page is already saved. Screenshots are only available in the
                quick save form.
              </p>
            </div>
            <Switch
              checked={preferences.duplicateDetection}
              onChange={(checked) => void updatePreferences({ duplicateDetection: checked })}
              label={
                <span>
                  <span className="block font-medium text-ink">Check for duplicate URLs</span>
                  <span className="block text-[10px] text-ink-faint">
                    Before saving, search your library and offer to open or edit an
                    existing bookmark instead of silently creating a duplicate.
                  </span>
                </span>
              }
            />
          </Section>

          <Section
            title="Appearance"
            description="Theme and layout preferences are stored locally in this browser."
            icon={Sun}
          >
            <div>
              <span className="field-label">Theme</span>
              <Segmented<ThemePreference>
                ariaLabel="Theme"
                value={preferences.theme}
                onChange={(theme) => void updatePreferences({ theme })}
                options={[
                  { value: 'light', label: 'Light', icon: Sun },
                  { value: 'dark', label: 'Dark', icon: Moon },
                  { value: 'system', label: 'System', icon: Monitor },
                ]}
              />
            </div>
            <div>
              <span className="field-label">Default bookmark layout</span>
              <Segmented<LayoutPreference>
                ariaLabel="Default bookmark layout"
                value={preferences.layout}
                onChange={(layout) => void updatePreferences({ layout })}
                options={[
                  { value: 'grid', label: 'Grid' },
                  { value: 'list', label: 'List' },
                ]}
              />
            </div>
            <div>
              <span className="field-label">Grid density</span>
              <Segmented<GridDensity>
                ariaLabel="Grid density"
                value={preferences.gridDensity}
                onChange={(gridDensity) => void updatePreferences({ gridDensity })}
                options={[
                  { value: 'comfortable', label: 'Comfortable' },
                  { value: 'compact', label: 'Compact' },
                ]}
              />
            </div>
            <Switch
              checked={preferences.showThumbnails}
              onChange={(showThumbnails) => void updatePreferences({ showThumbnails })}
              label={
                <span>
                  <span className="block font-medium text-ink">Show thumbnails</span>
                  <span className="block text-[10px] text-ink-faint">
                    Lazily fetches page previews from Linkwarden with your token.
                  </span>
                </span>
              }
            />
          </Section>

          <Section
            title="Behavior"
            description="These options are applied immediately."
            icon={RefreshCw}
          >
            <Switch
              checked={preferences.autoFetchMetadata}
              onChange={(autoFetchMetadata) =>
                void updatePreferences({ autoFetchMetadata })
              }
              label={
                <span>
                  <span className="block font-medium text-ink">
                    Automatic metadata extraction
                  </span>
                  <span className="block text-[10px] text-ink-faint">
                    Read the page description from the active tab when quick saving.
                  </span>
                </span>
              }
            />
            <Switch
              checked={preferences.confirmDelete}
              onChange={(confirmDelete) => void updatePreferences({ confirmDelete })}
              label={
                <span>
                  <span className="block font-medium text-ink">
                    Confirm before deleting bookmarks
                  </span>
                  <span className="block text-[10px] text-ink-faint">
                    Shows a confirmation dialog before a bookmark is permanently removed.
                  </span>
                </span>
              }
            />
            <div className="rounded-lg border border-line bg-surface-sunken/60 p-2.5">
              <div className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-ink-muted" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-ink">Cache management</p>
                  <p className="text-[10px] leading-snug text-ink-faint">
                    Responses and thumbnails are cached in memory only. Linkwarden
                    stays the source of truth; offline writes are not queued.
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 w-full"
                onClick={clearCache}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Clear cache & refresh
              </Button>
            </div>
            <div className="flex items-start gap-2 rounded-lg border border-line bg-surface-sunken/60 p-2.5 text-[10px] leading-relaxed text-ink-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p>
                Keyboard shortcuts: open Linkdrop with Ctrl+Shift+L (⌘+Shift+L on
                macOS), quick save the current page with Alt+Shift+S, focus search
                with Alt+Shift+F. Customize them in your browser’s extension
                shortcuts page.
              </p>
            </div>
          </Section>

          <Section
            title="About"
            description="Linkdrop is an independent open-source client for Linkwarden."
            icon={Info}
          >
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <p className="text-ink-faint">Version</p>
                <p className="font-medium text-ink">1.0.0</p>
              </div>
              <div>
                <p className="text-ink-faint">License</p>
                <p className="font-medium text-ink">AGPL-3.0-or-later</p>
              </div>
              <div>
                <p className="text-ink-faint">Backend</p>
                <p className="font-medium text-ink">Linkwarden v2.18+ API</p>
              </div>
              <div>
                <p className="text-ink-faint">Data</p>
                <p className="font-medium text-ink">Your server only</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  void openExternalUrl('https://github.com/taxin404/linkdrop')
                }
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Project repository
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void openExternalUrl('https://github.com/taxin404/linkdrop#readme')
                }
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Documentation
              </Button>
            </div>
            <p className="text-[10px] leading-relaxed text-ink-faint">
              Built with WXT, React, TypeScript, Tailwind CSS, Lucide, TanStack Query
              and Zod. Not affiliated with or endorsed by Linkwarden. Linkwarden is the
              backend and full-page web experience.
            </p>
          </Section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        title="Disconnect Linkwarden?"
        description="Linkdrop will delete the token stored in this browser and stop loading your library. App sessions are revoked on the server when possible; API keys stay valid until you revoke them in Linkwarden."
        confirmLabel="Disconnect"
        destructive
        onConfirm={() => void handleDisconnect()}
      />
    </div>
  );
}
