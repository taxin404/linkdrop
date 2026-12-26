import { useMemo, useState } from 'react';
import {
  CheckSquare,
  FolderInput,
  Star,
  Tag,
  Trash2,
  X,
  Loader2,
} from 'lucide-react';
import type { Collection, Link, Tag as TagType } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import {
  useBulkAddTags,
  useBulkDelete,
  useBulkMove,
  useBulkRemoveTag,
  useBulkSetPinned,
} from '@/hooks/useMutations';
import { getErrorMessage } from '@/lib/api/errors';
import { Button } from '@/components/ui/Button';
import { Dialog, ConfirmDialog } from '@/components/ui/Overlay';
import { Field, Select } from '@/components/ui/Input';
import { CollectionSelect } from '@/components/collections/CollectionSelect';
import { TagInput } from '@/components/tags/TagInput';
import { Dropdown } from '@/components/ui/Dropdown';
import { useToast } from '@/components/ui/Toast';

type DialogKind = 'move' | 'add-tags' | 'remove-tag' | 'delete' | null;

export function BulkBar({
  selectedLinks,
  collections,
  tags,
  onClearSelection,
  onExitSelection,
}: {
  selectedLinks: Link[];
  collections: Collection[];
  tags: TagType[];
  onClearSelection: () => void;
  onExitSelection: () => void;
}) {
  const { connection } = useSettings();
  const userId = connection?.userId ?? null;
  const { toast } = useToast();

  const bulkDelete = useBulkDelete();
  const bulkMove = useBulkMove();
  const bulkAddTags = useBulkAddTags();
  const bulkRemoveTag = useBulkRemoveTag();
  const bulkSetPinned = useBulkSetPinned();

  const [dialog, setDialog] = useState<DialogKind>(null);
  const [targetCollectionId, setTargetCollectionId] = useState<number | null>(null);
  const [tagsToAdd, setTagsToAdd] = useState<string[]>([]);
  const [tagToRemove, setTagToRemove] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ids = selectedLinks.map((l) => l.id);
  const busy =
    bulkDelete.isPending ||
    bulkMove.isPending ||
    bulkAddTags.isPending ||
    bulkRemoveTag.isPending ||
    bulkSetPinned.isPending;

  const ownedCollections = collections.filter(
    (c) => userId == null || c.ownerId === userId,
  );

  const removableTags = useMemo(() => {
    const map = new Map<string, TagType>();
    for (const link of selectedLinks) {
      for (const tag of link.tags) {
        if (!map.has(tag.name)) map.set(tag.name, tag);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [selectedLinks]);

  const finishWithMessage = (message: string, tone: 'success' | 'warning' | 'error') => {
    toast({ title: message, variant: tone });
    setProgress(null);
    setDialog(null);
    onClearSelection();
    onExitSelection();
  };

  const handleMove = async () => {
    if (targetCollectionId == null) return;
    setActionError(null);
    try {
      await bulkMove.mutateAsync({ ids, collectionId: targetCollectionId });
      finishWithMessage(
        `Moved ${ids.length} ${ids.length === 1 ? 'bookmark' : 'bookmarks'}.`,
        'success',
      );
    } catch (err) {
      const message = getErrorMessage(err);
      toast({
        title: 'Bulk move had a problem',
        description: `${message} Refreshing the list so you can see what changed.`,
        variant: 'error',
      });
      setActionError(message);
      setProgress(null);
      onClearSelection();
      onExitSelection();
      setDialog(null);
    }
  };

  const handleAddTags = async () => {
    if (tagsToAdd.length === 0) return;
    setActionError(null);
    try {
      await bulkAddTags.mutateAsync({ ids, tags: tagsToAdd });
      finishWithMessage(
        `Tagged ${ids.length} ${ids.length === 1 ? 'bookmark' : 'bookmarks'}.`,
        'success',
      );
    } catch (err) {
      const message = getErrorMessage(err);
      toast({
        title: 'Bulk tagging had a problem',
        description: `${message} Refreshing the list so you can see what changed.`,
        variant: 'error',
      });
      setActionError(message);
      onClearSelection();
      onExitSelection();
      setDialog(null);
    }
  };

  const handleRemoveTag = async () => {
    if (!tagToRemove) return;
    setActionError(null);
    setProgress({ done: 0, total: ids.length });
    try {
      const result = await bulkRemoveTag.mutateAsync({
        links: selectedLinks,
        tagName: tagToRemove,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      finishWithMessage(
        result.outcome.failed.length > 0
          ? result.message
          : `Removed “${tagToRemove}” from ${result.outcome.succeeded.length} ${
              result.outcome.succeeded.length === 1 ? 'bookmark' : 'bookmarks'
            }.`,
        result.outcome.failed.length > 0 ? 'warning' : 'success',
      );
    } catch (err) {
      const message = getErrorMessage(err);
      toast({ title: 'Could not remove tag', description: message, variant: 'error' });
      setProgress(null);
      setDialog(null);
    }
  };

  const handleSetPinned = async (pinned: boolean) => {
    setActionError(null);
    setProgress({ done: 0, total: ids.length });
    try {
      const result = await bulkSetPinned.mutateAsync({
        links: selectedLinks,
        pinned,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      finishWithMessage(
        result.outcome.failed.length > 0
          ? result.message
          : `${pinned ? 'Added' : 'Removed'} ${
              result.outcome.succeeded.length
            } ${result.outcome.succeeded.length === 1 ? 'bookmark' : 'bookmarks'} ${
              pinned ? 'to' : 'from'
            } favourites.`,
        result.outcome.failed.length > 0 ? 'warning' : 'success',
      );
    } catch (err) {
      const message = getErrorMessage(err);
      toast({ title: 'Could not update favourites', description: message, variant: 'error' });
      setProgress(null);
    }
  };

  const handleDelete = async () => {
    setActionError(null);
    try {
      await bulkDelete.mutateAsync(ids);
      finishWithMessage(
        `Deleted ${ids.length} ${ids.length === 1 ? 'bookmark' : 'bookmarks'}.`,
        'success',
      );
    } catch (err) {
      const message = getErrorMessage(err);
      toast({ title: 'Could not delete bookmarks', description: message, variant: 'error' });
      setActionError(message);
      setDialog(null);
    }
  };

  const openDialog = (kind: DialogKind) => {
    setActionError(null);
    if (kind === 'move') {
      setTargetCollectionId(
        selectedLinks[0] ? selectedLinks[0].collectionId : null,
      );
    }
    if (kind === 'add-tags') setTagsToAdd([]);
    if (kind === 'remove-tag') setTagToRemove(removableTags[0]?.name ?? '');
    setDialog(kind);
  };

  return (
    <>
      <div className="flex items-center gap-1 border-t border-line bg-surface-raised px-3 py-2">
        <div className="mr-1 flex min-w-0 items-center gap-1.5">
          <CheckSquare className="h-3.5 w-3.5 shrink-0 text-brand-600" />
          <span className="whitespace-nowrap text-[11px] font-semibold text-ink">
            {ids.length} selected
          </span>
          {progress ? (
            <span className="flex items-center gap-1 text-[10px] text-ink-muted">
              <Loader2 className="h-3 w-3 animate-spin" />
              {progress.done}/{progress.total}
            </span>
          ) : null}
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            title="Move to collection"
            aria-label="Move to collection"
            disabled={busy || ownedCollections.length === 0}
            onClick={() => openDialog('move')}
          >
            <FolderInput className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Add tags"
            aria-label="Add tags"
            disabled={busy}
            onClick={() => openDialog('add-tags')}
          >
            <Tag className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Remove tag"
            aria-label="Remove tag"
            disabled={busy || removableTags.length === 0}
            onClick={() => openDialog('remove-tag')}
          >
            <Tag className="h-4 w-4 opacity-60" />
          </Button>
          <Dropdown
            ariaLabel="Favourite actions"
            trigger={<Star className="h-4 w-4" />}
            panelClassName="w-44"
            disabled={busy}
            className="h-7 w-7"
          >
            {(close) => (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    void handleSetPinned(true);
                  }}
                >
                  <Star className="h-3.5 w-3.5" />
                  Add to favourites
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    void handleSetPinned(false);
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                  Remove from favourites
                </button>
              </>
            )}
          </Dropdown>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Delete selected"
            aria-label="Delete selected"
            disabled={busy}
            className="text-red-600 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/10"
            onClick={() => openDialog('delete')}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Clear selection"
            aria-label="Clear selection"
            disabled={busy}
            onClick={onExitSelection}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Dialog
        open={dialog === 'move'}
        onClose={() => setDialog(null)}
        title="Move bookmarks"
        description={`Move ${ids.length} selected ${ids.length === 1 ? 'bookmark' : 'bookmarks'} to a collection you own.`}
        size="sm"
        closeOnBackdrop={!busy}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDialog(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => void handleMove()}
              loading={bulkMove.isPending}
              disabled={targetCollectionId == null}
            >
              Move
            </Button>
          </>
        }
      >
        <Field label="Destination collection" htmlFor="bulk-move-collection">
          <CollectionSelect
            id="bulk-move-collection"
            collections={collections}
            value={targetCollectionId}
            onChange={setTargetCollectionId}
            ownedOnly
            ownerId={userId}
          />
        </Field>
        <p className="mt-2 text-[11px] leading-snug text-ink-faint">
          Linkwarden only lets you move bookmarks between collections you own. Shared
          bookmarks in the selection may fail; you’ll get a clear result either way.
        </p>
        {actionError ? (
          <p className="mt-2 text-[11px] text-red-500">{actionError}</p>
        ) : null}
      </Dialog>

      <Dialog
        open={dialog === 'add-tags'}
        onClose={() => setDialog(null)}
        title="Add tags"
        description={`Add tags to ${ids.length} selected ${ids.length === 1 ? 'bookmark' : 'bookmarks'}. Existing tags are kept.`}
        size="sm"
        closeOnBackdrop={!busy}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDialog(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => void handleAddTags()}
              loading={bulkAddTags.isPending}
              disabled={tagsToAdd.length === 0}
            >
              Add tags
            </Button>
          </>
        }
      >
        <Field label="Tags to add" htmlFor="bulk-add-tags">
          <TagInput
            id="bulk-add-tags"
            value={tagsToAdd}
            onChange={setTagsToAdd}
            suggestions={tags}
            placeholder="Choose or type tags…"
          />
        </Field>
        {actionError ? (
          <p className="mt-2 text-[11px] text-red-500">{actionError}</p>
        ) : null}
      </Dialog>

      <Dialog
        open={dialog === 'remove-tag'}
        onClose={() => setDialog(null)}
        title="Remove tag"
        description={`Remove one tag from ${ids.length} selected ${ids.length === 1 ? 'bookmark' : 'bookmarks'}. Other tags are preserved.`}
        size="sm"
        closeOnBackdrop={!busy}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDialog(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => void handleRemoveTag()}
              loading={bulkRemoveTag.isPending}
              disabled={!tagToRemove}
            >
              Remove tag
            </Button>
          </>
        }
      >
        <Field label="Tag" htmlFor="bulk-remove-tag">
          <Select
            id="bulk-remove-tag"
            value={tagToRemove}
            onChange={(e) => setTagToRemove(e.target.value)}
          >
            {removableTags.map((tag) => (
              <option key={tag.id} value={tag.name}>
                {tag.name}
              </option>
            ))}
          </Select>
        </Field>
        {progress ? (
          <p className="mt-2 text-[11px] text-ink-muted">
            Updating {progress.done} of {progress.total}…
          </p>
        ) : null}
        {actionError ? (
          <p className="mt-2 text-[11px] text-red-500">{actionError}</p>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title={`Delete ${ids.length} ${ids.length === 1 ? 'bookmark' : 'bookmarks'}?`}
        description="This permanently deletes the selected bookmarks from Linkwarden, along with their saved snapshots. This cannot be undone."
        confirmLabel="Delete permanently"
        destructive
        loading={bulkDelete.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
