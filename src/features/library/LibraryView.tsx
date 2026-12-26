import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  Bookmark as BookmarkIcon,
  CheckSquare,
  List,
  ListChecks,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { Link } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useBookmarks, useCollections, useTags } from '@/hooks/useData';
import {
  useDeleteBookmark,
  useRePreserveBookmark,
  useTogglePin,
} from '@/hooks/useMutations';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  getErrorMessage,
  isUnauthorizedError,
} from '@/lib/api/errors';
import {
  openBookmarkInNewTab,
} from '@/lib/browser/tabs';
import { isSaveableUrl } from '@/lib/validation/url';
import { mergePages } from '@/lib/utils/links';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/Overlay';
import { Spinner } from '@/components/ui/States';
import {
  EmptyState,
  ErrorState,
} from '@/components/ui/States';
import { Skeleton } from '@/components/ui/Controls';
import { useToast } from '@/components/ui/Toast';
import { CollectionSelect } from '@/components/collections/CollectionSelect';
import { BookmarkCard } from '@/components/bookmarks/BookmarkCard';
import { BookmarkRow } from '@/components/bookmarks/BookmarkRow';
import { BookmarkEditorDialog } from '@/components/bookmarks/BookmarkEditorDialog';
import { MoveBookmarkDialog } from '@/components/bookmarks/MoveBookmarkDialog';
import { BulkBar } from '@/features/bulk-actions/BulkBar';

function SkeletonGrid({ layout }: { layout: 'grid' | 'list' }) {
  if (layout === 'list') {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-raised p-2.5"
          >
            <Skeleton className="h-[58px] w-[82px] shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-2.5 w-1/2" />
              <Skeleton className="h-2.5 w-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-xl border border-line bg-surface-raised"
        >
          <Skeleton className="h-24 w-full rounded-none" />
          <div className="space-y-2 p-2.5">
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-2.5 w-1/2" />
            <Skeleton className="h-2.5 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LibraryView({
  mode,
  onQuickSave,
  focusSearchNonce,
}: {
  mode: 'library' | 'favourites';
  onQuickSave: () => void;
  focusSearchNonce: number;
}) {
  const { connection, preferences, updatePreferences } = useSettings();
  const { toast } = useToast();

  const collectionsQuery = useCollections();
  const tagsQuery = useTags();
  const collections = collectionsQuery.data ?? [];
  const tags = tagsQuery.data ?? [];

  const [searchInput, setSearchInput] = useState('');
  const debouncedQuery = useDebouncedValue(searchInput, 300);
  const searchRef = useRef<HTMLInputElement>(null);
  const [favouritesOnly, setFavouritesOnly] = useState(false);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [editingLink, setEditingLink] = useState<Link | null>(null);
  const [movingLink, setMovingLink] = useState<Link | null>(null);
  const [deletingLink, setDeletingLink] = useState<Link | null>(null);
  const [represervingLink, setRepreservingLink] = useState<Link | null>(null);

  const togglePin = useTogglePin();
  const deleteMutation = useDeleteBookmark();
  const represerveMutation = useRePreserveBookmark();

  const selectedCollectionId =
    mode === 'library' ? preferences.selectedCollectionId : null;
  const selectedTagId = preferences.selectedTagId;
  const trimmedQuery = debouncedQuery.trim();
  const effectiveSort =
    preferences.sort === 5 && !trimmedQuery ? 0 : preferences.sort;

  const params = useMemo(
    () => ({
      sort: effectiveSort,
      collectionId: selectedCollectionId ?? undefined,
      tagId: selectedTagId ?? undefined,
      pinnedOnly:
        mode === 'favourites' ? true : favouritesOnly ? true : undefined,
      searchQueryString: trimmedQuery || undefined,
    }),
    [
      effectiveSort,
      selectedCollectionId,
      selectedTagId,
      mode,
      favouritesOnly,
      trimmedQuery,
    ],
  );

  const bookmarksQuery = useBookmarks(params);
  const links = useMemo(
    () => mergePages(bookmarksQuery.data?.pages ?? []),
    [bookmarksQuery.data],
  );

  useEffect(() => {
    if (focusSearchNonce > 0) {
      searchRef.current?.focus();
      searchRef.current?.select();
    }
  }, [focusSearchNonce]);

  const filterSignature = `${mode}|${selectedCollectionId ?? ''}|${selectedTagId ?? ''}|${favouritesOnly}|${effectiveSort}|${trimmedQuery}`;
  useEffect(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }, [filterSignature]);

  const selectedLinks = useMemo(
    () => links.filter((l) => selectedIds.has(l.id)),
    [links, selectedIds],
  );

  const toggleSelect = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelection = useCallback(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      if (prev.size === links.length && links.length > 0) return new Set();
      return new Set(links.map((l) => l.id));
    });
  }, [links]);

  const handleTogglePin = useCallback(
    (link: Link, pinned: boolean) => {
      togglePin.mutate(
        { link, pinned },
        {
          onSuccess: () => {
            toast({
              title: pinned ? 'Added to favourites' : 'Removed from favourites',
              variant: 'success',
            });
          },
          onError: (error) => {
            toast({
              title: 'Could not update favourite',
              description: getErrorMessage(error),
              variant: 'error',
            });
          },
        },
      );
    },
    [togglePin, toast],
  );

  const handleOpen = useCallback(
    (link: Link) => {
      const serverUrl = connection?.serverUrl ?? '';
      const target = isSaveableUrl(link.url)
        ? (link.url as string)
        : serverUrl
          ? `${serverUrl}/links/${link.id}`
          : '';
      if (target) void openBookmarkInNewTab(target);
    },
    [connection?.serverUrl],
  );

  const handleEdit = useCallback((link: Link) => setEditingLink(link), []);
  const handleMove = useCallback((link: Link) => setMovingLink(link), []);
  const handleRepreserve = useCallback(
    (link: Link) => setRepreservingLink(link),
    [],
  );

  const performDelete = useCallback(
    async (link: Link) => {
      try {
        await deleteMutation.mutateAsync(link.id);
        toast({ title: 'Bookmark deleted', variant: 'success' });
        setDeletingLink(null);
      } catch (error) {
        toast({
          title: 'Could not delete bookmark',
          description: getErrorMessage(error),
          variant: 'error',
        });
        setDeletingLink(null);
      }
    },
    [deleteMutation, toast],
  );

  const handleDelete = useCallback(
    (link: Link) => {
      if (preferences.confirmDelete) setDeletingLink(link);
      else void performDelete(link);
    },
    [performDelete, preferences.confirmDelete],
  );

  const confirmRepreserve = async () => {
    if (!represervingLink) return;
    try {
      await represerveMutation.mutateAsync(represervingLink.id);
      toast({
        title: 'Page queued for preservation',
        description: 'Linkwarden will capture a fresh copy.',
        variant: 'success',
      });
      setRepreservingLink(null);
    } catch (error) {
      toast({
        title: 'Could not re-preserve page',
        description: getErrorMessage(error),
        variant: 'error',
      });
      setRepreservingLink(null);
    }
  };

  const activeCollection = collections.find((c) => c.id === selectedCollectionId);
  const activeTag = tags.find((t) => t.id === selectedTagId);
  const title =
    mode === 'favourites'
      ? 'Favourites'
      : activeCollection?.name ?? 'All bookmarks';
  const hasNextPage = Boolean(bookmarksQuery.hasNextPage);
  const loading = bookmarksQuery.isPending && !bookmarksQuery.data;
  const queryError = bookmarksQuery.isError && !bookmarksQuery.data
    ? bookmarksQuery.error
    : null;
  const refetchError = bookmarksQuery.isError && bookmarksQuery.data
    ? bookmarksQuery.error
    : null;
  const searchSpinner =
    searchInput !== debouncedQuery ||
    (bookmarksQuery.isFetching && !bookmarksQuery.isFetchingNextPage);

  const hasFilters =
    selectedCollectionId != null ||
    selectedTagId != null ||
    (mode === 'library' && favouritesOnly) ||
    searchInput.trim() !== '';

  const clearFilters = () => {
    setSearchInput('');
    void updatePreferences({
      selectedCollectionId: null,
      selectedTagId: null,
    });
    setFavouritesOnly(false);
  };

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasNextPage || bookmarksQuery.isFetchingNextPage) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void bookmarksQuery.fetchNextPage();
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [
    hasNextPage,
    bookmarksQuery.isFetchingNextPage,
    bookmarksQuery.fetchNextPage,
    bookmarksQuery,
  ]);

  const isList = preferences.layout === 'list';

  const emptyContent = (() => {
    if (trimmedQuery) {
      return (
        <EmptyState
          icon={Search}
          title="No bookmarks match your search"
          description={`Nothing in your Linkwarden library matched “${trimmedQuery}”${
            selectedCollectionId != null && activeCollection
              ? ` in ${activeCollection.name}`
              : ''
          }.`}
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear search & filters
            </Button>
          }
        />
      );
    }
    if (mode === 'favourites' || favouritesOnly) {
      return (
        <EmptyState
          icon={Star}
          title="No favourites yet"
          description="Star a bookmark to pin it here. Linkwarden calls these pinned bookmarks."
          action={
            selectedTagId != null ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void updatePreferences({ selectedTagId: null })}
              >
                Clear tag filter
              </Button>
            ) : undefined
          }
        />
      );
    }
    if (selectedCollectionId != null || selectedTagId != null) {
      return (
        <EmptyState
          icon={BookmarkIcon}
          title="No bookmarks here yet"
          description={
            selectedCollectionId != null
              ? `${activeCollection?.name ?? 'This collection'} has no bookmarks${
                  activeTag ? ` tagged #${activeTag.name}` : ''
                } yet.`
              : `No bookmarks are tagged #${activeTag?.name ?? ''}.`
          }
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      );
    }
    return (
      <EmptyState
        icon={BookmarkIcon}
        title="Your library is empty"
        description="Save the current page to start building your Linkwarden library, or add bookmarks from the Linkwarden website."
        action={
          <Button size="sm" onClick={onQuickSave}>
            <Plus className="h-3.5 w-3.5" />
            Save current page
          </Button>
        }
      />
    );
  })();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface/95 px-3 pb-2.5 pt-3 backdrop-blur">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-ink">
              {title}
            </h1>
            <p className="mt-0.5 truncate text-[11px] text-ink-muted">
              {loading
                ? 'Loading bookmarks…'
                : `${trimmedQuery ? 'Results: ' : ''}${links.length}${hasNextPage ? '+' : ''} ${
                    links.length === 1 ? 'bookmark' : 'bookmarks'
                  }`}
              {selectedCollectionId != null && mode === 'library' && activeCollection
                ? ` in ${activeCollection.name}`
                : ''}
              {selectedTagId != null && activeTag ? ` · #${activeTag.name}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon-sm"
              title="Refresh from Linkwarden"
              aria-label="Refresh from Linkwarden"
              onClick={() => void bookmarksQuery.refetch()}
              disabled={bookmarksQuery.isFetching}
            >
              <RefreshCw
                className={cn(
                  'h-3.5 w-3.5',
                  bookmarksQuery.isFetching && 'animate-spin',
                )}
              />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title={preferences.layout === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
              aria-label={preferences.layout === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
              onClick={() =>
                void updatePreferences({
                  layout: preferences.layout === 'grid' ? 'list' : 'grid',
                })
              }
            >
              {preferences.layout === 'grid' ? (
                <List className="h-3.5 w-3.5" />
              ) : (
                <LayoutGrid className="h-3.5 w-3.5" />
              )}
            </Button>
            {mode === 'library' ? (
              <Button
                variant={favouritesOnly ? 'secondary' : 'ghost'}
                size="icon-sm"
                title="Filter favourites only"
                aria-label="Filter favourites only"
                aria-pressed={favouritesOnly}
                onClick={() => setFavouritesOnly((v) => !v)}
                className={cn(
                  favouritesOnly &&
                    'text-amber-600 dark:text-amber-300',
                )}
              >
                <Star className={cn('h-3.5 w-3.5', favouritesOnly && 'fill-amber-400')} />
              </Button>
            ) : null}
            <Button
              variant={selectionMode ? 'primary' : 'ghost'}
              size="icon-sm"
              title={selectionMode ? 'Selection mode on' : 'Select bookmarks'}
              aria-label="Select bookmarks"
              onClick={() => {
                setSelectionMode((v) => !v);
                setSelectedIds(new Set());
              }}
              disabled={links.length === 0}
            >
              <CheckSquare className="h-3.5 w-3.5" />
            </Button>
            {selectionMode ? (
              <Button
                variant="ghost"
                size="icon-sm"
                title="Select all loaded bookmarks"
                aria-label="Select all loaded bookmarks"
                onClick={toggleSelectAll}
              >
                <ListChecks className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <input
            ref={searchRef}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search titles, URLs, tags…"
            aria-label="Search bookmarks"
            title="Searches your whole Linkwarden library on the server"
            className="focus-ring h-8 w-full rounded-lg border border-line bg-surface-raised pl-8 pr-8 text-xs text-ink placeholder:text-ink-faint"
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
            {searchSpinner ? (
              <Spinner className="h-3.5 w-3.5 text-ink-faint" />
            ) : searchInput ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="rounded p-0.5 text-ink-faint hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          {mode === 'library' ? (
            <CollectionSelect
              collections={collections}
              value={selectedCollectionId}
              onChange={(id) => void updatePreferences({ selectedCollectionId: id })}
              allowNone
              noneLabel="All collections"
              ariaLabel="Filter by collection"
              className="h-7 min-w-0 flex-[1.35] px-2 pr-6 text-[11px]"
            />
          ) : null}
          <Select
            aria-label="Filter by tag"
            value={selectedTagId == null ? '' : String(selectedTagId)}
            onChange={(e) =>
              void updatePreferences({
                selectedTagId: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="h-7 min-w-0 flex-1 px-2 pr-6 text-[11px]"
          >
            <option value="">All tags</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                #{tag.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Sort bookmarks"
            value={String(effectiveSort)}
            onChange={(e) =>
              void updatePreferences({
                sort: Number(e.target.value) as typeof preferences.sort,
              })
            }
            className="h-7 min-w-0 flex-1 px-2 pr-6 text-[11px]"
          >
            <option value="0">Newest first</option>
            <option value="1">Oldest first</option>
            <option value="2">Title A–Z</option>
            <option value="3">Title Z–A</option>
            {trimmedQuery ? <option value="5">Best match</option> : null}
          </Select>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
        {loading ? <SkeletonGrid layout={preferences.layout} /> : null}

        {refetchError ? (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-snug text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{getErrorMessage(refetchError)}</p>
              <p className="mt-0.5 opacity-80">
                Showing the last loaded bookmarks from this session.
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {isUnauthorizedError(refetchError) ? (
                  <Button
                    size="sm"
                    onClick={() => void updatePreferences({ activeView: 'settings' })}
                  >
                    Open Settings
                  </Button>
                ) : null}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void bookmarksQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {queryError ? (
          <ErrorState
            message={getErrorMessage(queryError)}
            onRetry={() => void bookmarksQuery.refetch()}
            extraAction={
              isUnauthorizedError(queryError) ? (
                <Button
                  size="sm"
                  onClick={() => void updatePreferences({ activeView: 'settings' })}
                >
                  Open Settings
                </Button>
              ) : undefined
            }
          />
        ) : null}

        {!loading && !queryError && links.length === 0 ? emptyContent : null}

        {!loading && !queryError && links.length > 0 ? (
          <>
            <div
              className={cn(
                isList ? 'flex flex-col gap-2' : 'grid grid-cols-2 gap-2.5',
              )}
            >
              {links.map((link) =>
                isList ? (
                  <BookmarkRow
                    key={link.id}
                    link={link}
                    selectionMode={selectionMode}
                    selected={selectedIds.has(link.id)}
                    hideThumbnails={!preferences.showThumbnails}
                    compact={false}
                    onSelectToggle={toggleSelect}
                    onOpen={handleOpen}
                    onTogglePin={handleTogglePin}
                    onEdit={handleEdit}
                    onMove={handleMove}
                    onDelete={handleDelete}
                    onRepreserve={handleRepreserve}
                  />
                ) : (
                  <BookmarkCard
                    key={link.id}
                    link={link}
                    selectionMode={selectionMode}
                    selected={selectedIds.has(link.id)}
                    hideThumbnails={!preferences.showThumbnails}
                    compact={preferences.gridDensity === 'compact'}
                    onSelectToggle={toggleSelect}
                    onOpen={handleOpen}
                    onTogglePin={handleTogglePin}
                    onEdit={handleEdit}
                    onMove={handleMove}
                    onDelete={handleDelete}
                    onRepreserve={handleRepreserve}
                  />
                ),
              )}
            </div>

            {bookmarksQuery.isFetching && !bookmarksQuery.isFetchingNextPage ? (
              <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-faint">
                <Spinner className="h-3 w-3" />
                Updating results…
              </div>
            ) : null}

            <div ref={sentinelRef} className="pt-3">
              {hasNextPage ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  loading={bookmarksQuery.isFetchingNextPage}
                  onClick={() => void bookmarksQuery.fetchNextPage()}
                >
                  {bookmarksQuery.isFetchingNextPage
                    ? 'Loading more…'
                    : 'Load more bookmarks'}
                </Button>
              ) : (
                <p className="py-2 text-center text-[10px] text-ink-faint">
                  {hasFilters
                    ? 'End of filtered results'
                    : `You’ve reached the end · ${links.length} ${
                        links.length === 1 ? 'bookmark' : 'bookmarks'
                      }`}
                </p>
              )}
            </div>
          </>
        ) : null}
      </div>

      {selectionMode ? (
        <BulkBar
          selectedLinks={selectedLinks}
          collections={collections}
          tags={tags}
          onClearSelection={clearSelection}
          onExitSelection={exitSelection}
        />
      ) : null}

      <BookmarkEditorDialog
        link={editingLink}
        onClose={() => setEditingLink(null)}
      />
      <MoveBookmarkDialog
        link={movingLink}
        collections={collections}
        onClose={() => setMovingLink(null)}
      />
      <ConfirmDialog
        open={Boolean(deletingLink)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeletingLink(null);
        }}
        title="Delete bookmark?"
        description={
          deletingLink
            ? `“${deletingLink.name || deletingLink.url || 'This bookmark'}” will be permanently deleted from Linkwarden, along with its saved snapshots. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete permanently"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deletingLink) void performDelete(deletingLink);
        }}
      />
      <ConfirmDialog
        open={Boolean(represervingLink)}
        onClose={() => {
          if (!represerveMutation.isPending) setRepreservingLink(null);
        }}
        title="Re-preserve this page?"
        description="Linkwarden will clear the existing saved snapshot (screenshot, PDF, HTML and readability copy) and capture it again in the background. The bookmark itself stays in place."
        confirmLabel="Re-preserve"
        loading={represerveMutation.isPending}
        onConfirm={() => void confirmRepreserve()}
      />
    </div>
  );
}
