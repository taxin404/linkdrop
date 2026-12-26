import { ExternalLink, Link2 } from 'lucide-react';
import { useSettings } from '@/features/settings/SettingsContext';
import { ConnectScreen } from '@/features/authentication/ConnectScreen';
import { SettingsView } from '@/features/settings/SettingsView';
import { openExternalUrl } from '@/lib/browser/tabs';
import { Spinner } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';

export function OptionsApp() {
  const { ready, isConnected, connection } = useSettings();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface text-ink-muted">
        <Spinner className="h-5 w-5" />
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6">
        <div className="w-full max-w-md">
          <ConnectScreen />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-surface">
      <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <Link2 className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold tracking-tight text-ink">Linkdrop</p>
          <p className="truncate text-[11px] text-ink-muted">
            Settings · {connection?.serverUrl}
          </p>
        </div>
        <div className="ml-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (connection?.serverUrl) void openExternalUrl(connection.serverUrl);
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Linkwarden
          </Button>
        </div>
      </header>
      <div className="min-h-0 flex-1">
        <SettingsView />
      </div>
    </div>
  );
}
