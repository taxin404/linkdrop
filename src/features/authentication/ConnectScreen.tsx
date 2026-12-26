import { Link2 } from 'lucide-react';
import { ConnectForm } from './ConnectForm';

export function ConnectScreen() {
  return (
    <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-surface px-4 py-5">
      <div className="w-full max-w-[372px]">
        <div className="mb-4 text-center">
          <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
            <Link2 className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold tracking-tight text-ink">
            Welcome to Linkdrop
          </h1>
          <p className="mx-auto mt-1 max-w-[300px] text-xs leading-relaxed text-ink-muted">
            Your Linkwarden bookmarks, organized beautifully in the browser popup.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface-raised p-4 shadow-card">
          <ConnectForm />
        </div>
      </div>
    </div>
  );
}
