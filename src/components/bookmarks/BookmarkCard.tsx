import { memo, type MouseEvent } from 'react';
import { Check, Star } from 'lucide-react';
import type { Link } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import {
  canShowThumbnail,
  formatDomain,
  isPinned,
  relativeDate,
} from '@/lib/utils/links';
import { cn } from '@/lib/utils/cn';
import { BookmarkMenu } from './BookmarkMenu';
import { LazyThumbnail } from './LazyThumbnail';
import { Favicon } from './Favicon';

export interface BookmarkItemProps {
  link: Link;
  selectionMode: boolean;
  selected: boolean;
  hideThumbnails: boolean;
  compact: boolean;
  onSelectToggle: (id: number) => void;
  onOpen: (link: Link) => void;
  onTogglePin: (link: Link, pinned: boolean) => void;
  onEdit: (link: Link) => void;
  onMove: (link: Link) => void;
  onDelete: (link: Link) => void;
  onRepreserve: (link: Link) => void;
}

function stop(event: MouseEvent) {
  event.stopPropagation();
}

export const BookmarkCard = memo(function BookmarkCard({
  link,
  selectionMode,
  selected,
  hideThumbnails,
  compact,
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
    preferences.showThumbnails && !hideThumbnails;
  const title = link.name || link.url || 'Untitled bookmark';

  return (
    <article
      className={cn(
        'group relative flex min-w-0 cursor-pointer flex-col rounded-xl border bg-surface-raised shadow-card transition-all duration-150 hover:-translate-y-px hover:shadow-pop',
        selected
          ? 'border-brand-500 ring-2 ring-brand-500/35'
          : 'border-line hover:border-line',
      )}
      onClick={() => {
        if (selectionMode) onSelectToggle(link.id);
        else onOpen(link);
      }}
      aria-label={title}
    >
      {showImage ? (
        <div className="relative overflow-hidden rounded-t-[11px]">
          <LazyThumbnail
            link={link}
            compact={compact}
            className={compact ? 'h-16 w-full' : 'h-24 w-full'}
          />
        </div>
      ) : null}

      <div
        className={cn(
          'absolute right-1.5 top-1.5 z-10 flex items-center gap-1',
          showImage && canShowThumbnail(link) ? 'opacity-100' : 'opacity-100',
        )}
      >
        {selectionMode ? (
          <span
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded-md border shadow-sm transition-colors',
              selected
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-line bg-surface-raised text-transparent',
            )}
          >
            <Check className="h-3 w-3" />
          </span>
        ) : (
          <button
            type="button"
            aria-label={pinned ? 'Remove from favourites' : 'Add to favourites'}
            title={pinned ? 'Remove from favourites' : 'Add to favourites'}
            onClick={(event) => {
              stop(event);
              onTogglePin(link, !pinned);
            }}
            className={cn(
              'focus-ring flex h-6 w-6 items-center justify-center rounded-md border border-line/70 bg-surface-raised/90 shadow-sm backdrop-blur transition-colors hover:bg-surface-raised',
              pinned
                ? 'text-amber-500'
                : 'text-ink-faint opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
            )}
          >
            <Star className={cn('h-3.5 w-3.5', pinned && 'fill-amber-400')} />
          </button>
        )}
        <BookmarkMenu
          link={link}
          onTogglePin={onTogglePin}
          onEdit={onEdit}
          onMove={onMove}
          onDelete={onDelete}
          onRepreserve={onRepreserve}
        />
      </div>

      <div className={cn('flex min-w-0 flex-col gap-1.5', compact ? 'p-2' : 'p-2.5')}>
        <div className="flex items-start gap-1.5 pr-11">
          <Favicon url={link.url} className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <h3
              className={cn(
                'line-clamp-2 font-semibold leading-snug text-ink',
                compact ? 'text-[11px]' : 'text-xs',
              )}
            >
              {title}
            </h3>
            {domain ? (
              <p className="mt-0.5 truncate text-[10px] text-ink-faint">{domain}</p>
            ) : null}
          </div>
        </div>
        {!compact && description ? (
          <p className="line-clamp-2 text-[11px] leading-snug text-ink-muted">
            {description}
          </p>
        ) : null}
        {!compact && link.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {link.tags.slice(0, 2).map((tag) => (
              <span
                key={tag.id}
                className="max-w-[84px] truncate rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-muted"
              >
                #{tag.name}
              </span>
            ))}
            {link.tags.length > 2 ? (
              <span className="rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] text-ink-faint">
                +{link.tags.length - 2}
              </span>
            ) : null}
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="flex min-w-0 items-center gap-1 text-[10px] text-ink-faint">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: link.collection?.color || '#6366f1' }}
            />
            <span className="truncate">{link.collection?.name ?? 'Collection'}</span>
          </span>
          <span className="shrink-0 text-[10px] text-ink-faint">
            {relativeDate(link.createdAt)}
          </span>
        </div>
      </div>
    </article>
  );
});
