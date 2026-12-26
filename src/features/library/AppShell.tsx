import {
  useCallback,
  useEffect,
  useState,
} from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FolderTree,
  Library,
  Link2,
  Plus,
  Settings,
  Star,
} from 'lucide-react';
import type { ActiveView } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useCreateLink } from '@/hooks/useMutations';
import { findDuplicateLink } from '@/lib/api/links';
import { getErrorMessage } from '@/lib/api/errors';
import {
  clearActionBadge,
  getActiveTab,
  openExternalUrl,
} from '@/lib/browser/tabs';
import { consumePendingIntent } from '@/lib/storage/storage';
import { quickSaveFormSchema } from '@/lib/validation/forms';
import { formatDomain, isSaveableUrl } from '@/lib/validation/url';
import { cn } from '@/lib/utils/cn';
import { Spinner } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ConnectScreen } from '@/features/authentication/ConnectScreen';
import { LibraryView } from '@/features/library/LibraryView';
import { CollectionsView } from '@/features/collections/CollectionsView';
import { SettingsView } from '@/features/settings/SettingsView';
import { QuickSaveDialog } from '@/features/quick-save/QuickSaveDialog';

const NAV_ITEMS: Array<{
  view: ActiveView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { view: 'library', label: 'Library', icon: Library },
  { view: 'collections', label: 'Collections', icon: FolderTree },
  { view: 'favourites', label: 'Favourites', icon: Star },
  { view: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell() {
  const {
    ready,
    isConnected,
    connection,
    preferences,
    client,
    updatePreferences,
  } = useSettings();
  const { toast } = useToast();
  const createLink = useCreateLink();

  const [quickSaveOpen, setQuickSaveOpen] = useState(false);
  const [focusSearchNonce, setFocusSearchNonce] = useState(0);
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [savingInstant, setSavingInstant] = useState(false);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!ready || !isConnected) return;
    void clearActionBadge();
    let cancelled = false;
    void consumePendingIntent().then((intent) => {
      if (cancelled || !intent) return;
      if (intent.type === 'quick-save') {
        setQuickSaveOpen(true);
      } else if (intent.type === 'focus-search') {
        void updatePreferences({ activeView: 'library' }).then(() => {
          if (!cancelled) setFocusSearchNonce((n) => n + 1);
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ready, isConnected, updatePreferences]);

  const instantSave = useCallback(async () => {
    if (!client || savingInstant) return;
    setSavingInstant(true);
    try {
      const tab = await getActiveTab();
      if (!tab || !isSaveableUrl(tab.url)) {
        toast({
          title: 'This page can’t be saved',
          description:
            'Browser-internal pages like chrome:// and about: can’t be bookmarked. Open a regular website and try again.',
          variant: 'warning',
        });
        return;
      }
      const url = tab.url as string;
      const title = tab.title?.trim() || formatDomain(url);
      const parsed = quickSaveFormSchema.safeParse({
        url,
        title,
        description: '',
        collectionId: preferences.defaultCollectionId,
        tags: preferences.defaultTags,
      });
      if (!parsed.success) {
        toast({
          title: 'Could not save this page',
          description: parsed.error.issues[0]?.message ?? 'Check the URL.',
          variant: 'error',
        });
        return;
      }
      if (preferences.duplicateDetection) {
        const duplicate = await findDuplicateLink(client, parsed.data.url);
        if (duplicate) {
          setQuickSaveOpen(true);
          toast({
            title: 'This page is already saved',
            description: 'Review the existing bookmark before saving a copy.',
            variant: 'info',
          });
          return;
        }
      }
      await createLink.mutateAsync({
        url: parsed.data.url,
        name: parsed.data.title,
        description: parsed.data.description,
        collectionId: parsed.data.collectionId,
        tags: parsed.data.tags,
      });
      toast({
        title: 'Saved to Linkwarden',
        description: parsed.data.title,
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Could not save bookmark',
        description: getErrorMessage(error),
        variant: 'error',
      });
    } finally {
      setSavingInstant(false);
    }
  }, [client, savingInstant, preferences, toast, createLink]);

  const handleSaveClick = useCallback(() => {
    if (preferences.saveAction === 'instant') {
      void instantSave();
    } else {
      setQuickSaveOpen(true);
    }
  }, [instantSave, preferences.saveAction]);

  if (!ready) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface text-ink-muted">
        <Spinner className="h-5 w-5" />
      </div>
    );
  }

  if (!isConnected) {
    return <ConnectScreen />;
  }

  const activeView = preferences.activeView;
  const serverUrl = connection?.serverUrl ?? '';

  return (
    <div className="flex h-full w-full flex-col bg-surface">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <Link2 className="h-4 w-4" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-semibold tracking-tight text-ink">Linkdrop</p>
            <p className="flex items-center gap-1 text-[9px] text-ink-faint">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  online ? 'bg-emerald-500' : 'bg-amber-500',
                )}
              />
              <span className="max-w-[92px] truncate">
                {connection?.displayName || connection?.username || 'Linkwarden'}
              </span>
            </p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            size="sm"
            onClick={handleSaveClick}
            loading={savingInstant || createLink.isPending}
            title={
              preferences.saveAction === 'instant'
                ? 'Save current page with defaults'
                : 'Quick save current page'
            }
          >
            {!savingInstant && !createLink.isPending ? (
              <Plus className="h-3.5 w-3.5" />
            ) : null}
            Save
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (serverUrl) void openExternalUrl(serverUrl);
            }}
            title="Open your Linkwarden server in a new tab"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Linkwarden
          </Button>
        </div>
      </header>

      {!online ? (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          You’re offline. Cached bookmarks may be out of date and changes can’t be
          saved until you reconnect.
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Primary navigation"
          className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-line bg-surface-sunken/40 py-2"
        >
          {NAV_ITEMS.filter((item) => item.view !== 'settings').map((item) => {
            const Icon = item.icon;
            const active = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                title={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => void updatePreferences({ activeView: item.view })}
                className={cn(
                  'focus-ring flex w-[58px] flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[9px] font-medium transition-colors',
                  active
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <div className="flex-1" />
          {NAV_ITEMS.filter((item) => item.view === 'settings').map((item) => {
            const Icon = item.icon;
            const active = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                title={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => void updatePreferences({ activeView: item.view })}
                className={cn(
                  'focus-ring flex w-[58px] flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[9px] font-medium transition-colors',
                  active
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <main className="min-h-0 min-w-0 flex-1">
          {activeView === 'library' ? (
            <LibraryView
              key="library"
              mode="library"
              onQuickSave={handleSaveClick}
              focusSearchNonce={focusSearchNonce}
            />
          ) : null}
          {activeView === 'favourites' ? (
            <LibraryView
              key="favourites"
              mode="favourites"
              onQuickSave={handleSaveClick}
              focusSearchNonce={focusSearchNonce}
            />
          ) : null}
          {activeView === 'collections' ? <CollectionsView /> : null}
          {activeView === 'settings' ? <SettingsView /> : null}
        </main>
      </div>

      <QuickSaveDialog
        open={quickSaveOpen}
        onClose={() => setQuickSaveOpen(false)}
      />
    </div>
  );
}
