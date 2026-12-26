import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPreviewBlob } from '@/lib/api/links';
import { queryKeys } from '@/lib/query/keys';
import { useSettings } from '@/features/settings/SettingsContext';
import { useInView } from '@/hooks/useInView';
import { canShowThumbnail } from '@/lib/utils/links';
import { cn } from '@/lib/utils/cn';
import type { Link } from '@/types';
import { Favicon } from './Favicon';

export function LazyThumbnail({
  link,
  className,
  compact,
}: {
  link: Link;
  className?: string;
  compact?: boolean;
}) {
  const { client, connection } = useSettings();
  const serverUrl = connection?.serverUrl ?? '';
  const { ref, inView } = useInView<HTMLDivElement>();
  const show = canShowThumbnail(link);

  const query = useQuery({
    queryKey: queryKeys.thumbnail(serverUrl, link.id, link.updatedAt),
    queryFn: ({ signal }) =>
      fetchPreviewBlob(client!, link.id, link.updatedAt, signal),
    enabled: Boolean(client) && inView && show,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    retry: false,
  });

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!query.data) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(query.data);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [query.data]);

  return (
    <div
      ref={ref}
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-surface-sunken',
        className,
      )}
    >
      {objectUrl ? (
        <img
          src={objectUrl}
          alt=""
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          draggable={false}
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 text-ink-faint">
          <Favicon
            url={link.url}
            className={compact ? 'h-6 w-6' : 'h-8 w-8'}
            iconClassName={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'}
          />
          {!compact ? (
            <span className="max-w-[90%] truncate text-[10px] font-medium text-ink-faint">
              {link.collection?.name ?? ''}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
