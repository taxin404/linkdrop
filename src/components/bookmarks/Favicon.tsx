import { useState } from 'react';
import { Globe, Link2 } from 'lucide-react';
import { useSettings } from '@/features/settings/SettingsContext';
import { cn } from '@/lib/utils/cn';

function faviconOrigin(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function Favicon({
  url,
  className,
  iconClassName,
}: {
  url: string | null | undefined;
  className?: string;
  iconClassName?: string;
}) {
  const { connection } = useSettings();
  const [failed, setFailed] = useState(false);
  const origin = faviconOrigin(url);

  if (!origin || failed || !connection?.serverUrl) {
    const Icon = origin ? Globe : Link2;
    return (
      <span
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-sunken text-ink-muted',
          className,
        )}
        aria-hidden
      >
        <Icon className={cn('h-3 w-3', iconClassName)} />
      </span>
    );
  }

  return (
    <span
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-raised',
        className,
      )}
    >
      <img
        src={`${connection.serverUrl}/api/v1/getFavicon?url=${encodeURIComponent(origin)}`}
        alt=""
        className={cn('h-3.5 w-3.5 object-contain', iconClassName)}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
