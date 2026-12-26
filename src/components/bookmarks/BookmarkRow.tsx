import { memo } from 'react';
import { Check, Star } from 'lucide-react';
import { useSettings } from '@/features/settings/SettingsContext';
import {
  canShowThumbnail,
  formatDomain,
  isPinned,
  relativeDate,
} from '@/lib/utils/links';
import { cn } from '@/lib/utils/cn';
import { BookmarkMenu } from './BookmarkMenu';
import { Favicon } from './Favicon';
import { LazyThumbnail } from './LazyThumbnail';
import type { BookmarkItemProps } from './BookmarkCard';

export const BookmarkRow = memo(function BookmarkRow({
  link,
  selectionMode,
  selected,
  hideThumbnails,
  onSelectToggle,
  onOpen,
  onTogglePin,
  onEdit,
  onMove,
  onDelete,
  onRepreserve,
}: BookmarkItemProps) {
  const { connection, preferences } = useSettings();
  const pinned = isPinned(link, connection?.userId ?? null);
  const domain = formatDomain(link.url);
  const description = link.description || link.metaDescription || '';
  const showImage =
    preferences.showThumbnails && !hideThumbnails && canShowThumbnail(link);
  const title = link.name || link.url || 'Untitled bookmark';

  return (
    <article
      className={cn(
        'group relative flex min-w-0 cursor-pointer items-start gap-2.5 rounded-xl border bg-surface-raised p-2.5 shadow-card transition-all duration-150 hover:border-brand-300 hover:shadow-pop',
        selected
          ? 'border-brand-500 ring-2 ring-brand-500/35'
          : 'border-line',
      )}
      onClick={() => {
        if (selectionMode) onSelectToggle(link.id);
        else onOpen(link);
      }}
      aria-label={title}
    >
      {selectionMode ? (
        <span
          className={cn(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
            selected
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-line bg-surface-raised text-transparent',
          )}
        >
          <Check className="h-3 w-3" />
        </span>
      ) : null}

      {showImage ? (
        <LazyThumbnail
          link={link}
          compact
          className="h-[58px] w-[82px] shrink-0 rounded-lg border border-line/70"
        />
      ) : (
        <Favicon
          url={link.url}
          className="mt-0.5 h-7 w-7 rounded-lg"
          iconClassName="h-4 w-4"
        />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-1.5">
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-ink">
              {title}
            </h3>
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-ink-faint">
              {domain ? <span className="truncate">{domain}</span> : null}
              <span className="flex min-w-0 items-center gap-1">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: link.collection?.color || '#6366f1' }}
                />
                <span className="truncate">{link.collection?.name ?? 'Collection'}</span>
              </span>
              <span>{relativeDate(link.createdAt)}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {!selectionMode ? (
              <button
                type="button"
                aria-label={pinned ? 'Remove from favourites' : 'Add to favourites'}
                title={pinned ? 'Remove from favourites' : 'Add to favourites'}
                onClick={(event) => {
                  event.stopPropagation();
                  onTogglePin(link, !pinned);
                }}
                className={cn(
                  'focus-ring flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-surface-sunken',
                  pinned ? 'text-amber-500' : 'text-ink-faint',
                )}
              >
                <Star className={cn('h-3.5 w-3.5', pinned && 'fill-amber-400')} />
              </button>
            ) : null}
            <BookmarkMenu
              link={link}
              onTogglePin={onTogglePin}
              onEdit={onEdit}
              onMove={onMove}
              onDelete={onDelete}
              onRepreserve={onRepreserve}
            />
          </div>
        </div>
        {description ? (
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-ink-muted">
            {description}
          </p>
        ) : null}
        {link.tags.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {link.tags.slice(0, 4).map((tag) => (
              <span
                key={tag.id}
                className="max-w-[110px] truncate rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-muted"
              >
                #{tag.name}
              </span>
            ))}
            {link.tags.length > 4 ? (
              <span className="rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] text-ink-faint">
                +{link.tags.length - 4}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
});
