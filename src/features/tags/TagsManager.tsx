import { useMemo, useState, type FormEvent } from 'react';
import {
  Hash,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Tag as TagIcon,
  Trash2,
  Eye,
} from 'lucide-react';
import type { Tag } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useTags } from '@/hooks/useData';
import { useTagMutations } from '@/hooks/useMutations';
import { getErrorMessage } from '@/lib/api/errors';
import { tagFormSchema } from '@/lib/validation/forms';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog, ConfirmDialog } from '@/components/ui/Overlay';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';

export function TagsManager() {
  const { connection, preferences, updatePreferences } = useSettings();
  const userId = connection?.userId ?? null;
  const { toast } = useToast();
  const tagsQuery = useTags();
  const { create, rename, remove } = useTagMutations();

  const [search, setSearch] = useState('');
  const [newTag, setNewTag] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [deletingTag, setDeletingTag] = useState<Tag | null>(null);

  const tags = useMemo(() => tagsQuery.data ?? [], [tagsQuery.data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tags.filter((tag) => !q || tag.name.toLowerCase().includes(q));
  }, [tags, search]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setCreateError(null);
    const parsed = tagFormSchema.safeParse({ name: newTag });
    if (!parsed.success) {
      setCreateError(parsed.error.issues[0]?.message ?? 'Enter a tag name.');
      return;
    }
    if (tags.some((t) => t.name.toLowerCase() === parsed.data.name.toLowerCase())) {
      setCreateError('That tag already exists.');
      return;
    }
    try {
      await create.mutateAsync(parsed.data.name);
      setNewTag('');
      toast({ title: 'Tag created', variant: 'success' });
    } catch (error) {
      setCreateError(getErrorMessage(error));
    }
  };

  const openRename = (tag: Tag) => {
    setEditingTag(tag);
    setRenameValue(tag.name);
    setRenameError(null);
  };

  const handleRename = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingTag) return;
    setRenameError(null);
    const parsed = tagFormSchema.safeParse({ name: renameValue });
    if (!parsed.success) {
      setRenameError(parsed.error.issues[0]?.message ?? 'Enter a tag name.');
      return;
    }
    try {
      await rename.mutateAsync({ id: editingTag.id, name: parsed.data.name });
      toast({ title: 'Tag renamed', variant: 'success' });
      setEditingTag(null);
    } catch (error) {
      setRenameError(getErrorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!deletingTag) return;
    try {
      await remove.mutateAsync(deletingTag.id);
      if (preferences.selectedTagId === deletingTag.id) {
        await updatePreferences({ selectedTagId: null });
      }
      toast({ title: 'Tag deleted', variant: 'success' });
      setDeletingTag(null);
    } catch (error) {
      toast({
        title: 'Could not delete tag',
        description: getErrorMessage(error),
        variant: 'error',
      });
      setDeletingTag(null);
    }
  };

  const viewTag = (tag: Tag) => {
    void updatePreferences({
      selectedTagId: tag.id,
      selectedCollectionId: null,
      activeView: 'library',
    });
  };

  const isForeign = (tag: Tag) =>
    tag.ownerId != null && userId != null && tag.ownerId !== userId;

  if (tagsQuery.isPending) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-xs text-ink-muted">
        <Spinner />
        Loading tags…
      </div>
    );
  }

  if (tagsQuery.isError) {
    return (
      <ErrorState
        message={getErrorMessage(tagsQuery.error)}
        onRetry={() => void tagsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-3 px-3 py-3">
      <form onSubmit={handleCreate} className="space-y-1.5">
        <div className="flex gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Hash className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <Input
              value={newTag}
              onChange={(e) => {
                setNewTag(e.target.value);
                setCreateError(null);
              }}
              placeholder="New tag name"
              aria-label="New tag name"
              maxLength={50}
              className="h-8 pl-8 text-xs"
            />
          </div>
          <Button type="submit" size="sm" loading={create.isPending} className="h-8">
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        </div>
        {createError ? (
          <p className="text-[11px] text-red-500" role="alert">
            {createError}
          </p>
        ) : null}
      </form>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter tags…"
          aria-label="Filter tags"
          className="h-8 pl-8 text-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={TagIcon}
          title={search.trim() ? 'No tags match' : 'No tags yet'}
          description={
            search.trim()
              ? 'Try a different search.'
              : 'Create a tag above or add tags while saving bookmarks.'
          }
        />
      ) : (
        <div className="space-y-1">
          {filtered.map((tag) => (
            <div
              key={tag.id}
              className="group flex items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 transition-colors hover:border-line hover:bg-surface-sunken/70"
            >
              <button
                type="button"
                onClick={() => viewTag(tag)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                title="View bookmarks with this tag"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-ink-muted">
                  <Hash className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-xs font-medium text-ink">
                  {tag.name}
                </span>
                {preferences.selectedTagId === tag.id ? (
                  <span className="rounded bg-brand-50 px-1 text-[9px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    active filter
                  </span>
                ) : null}
                {isForeign(tag) ? (
                  <span className="text-[9px] text-ink-faint">shared</span>
                ) : null}
              </button>
              <span className="shrink-0 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] tabular-nums text-ink-muted">
                {tag._count?.links ?? 0}
              </span>
              <Dropdown
                ariaLabel={`Actions for tag ${tag.name}`}
                trigger={<MoreHorizontal className="h-3.5 w-3.5" />}
                className="h-6 w-6"
                panelClassName="w-40"
              >
                {(close) => (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-item"
                      onClick={() => {
                        close();
                        viewTag(tag);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View bookmarks
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-item"
                      disabled={isForeign(tag)}
                      title={
                        isForeign(tag)
                          ? 'Only the tag owner can rename this shared tag.'
                          : undefined
                      }
                      onClick={() => {
                        close();
                        openRename(tag);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Rename
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className={cn(
                        'menu-item',
                        !isForeign(tag) &&
                          'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10',
                      )}
                      disabled={isForeign(tag)}
                      title={
                        isForeign(tag)
                          ? 'Only the tag owner can delete this shared tag.'
                          : undefined
                      }
                      onClick={() => {
                        close();
                        setDeletingTag(tag);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </>
                )}
              </Dropdown>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(editingTag)}
        onClose={() => setEditingTag(null)}
        title="Rename tag"
        size="sm"
        closeOnBackdrop={!rename.isPending}
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditingTag(null)}
              disabled={rename.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="rename-tag-form"
              size="sm"
              loading={rename.isPending}
            >
              Rename
            </Button>
          </>
        }
      >
        <form id="rename-tag-form" onSubmit={handleRename} className="space-y-2">
          <label className="field-label" htmlFor="rename-tag-input">
            Tag name
          </label>
          <Input
            id="rename-tag-input"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            maxLength={50}
            autoFocus
          />
          {renameError ? (
            <p className="text-[11px] text-red-500" role="alert">
              {renameError}
            </p>
          ) : null}
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingTag)}
        onClose={() => {
          if (!remove.isPending) setDeletingTag(null);
        }}
        title="Delete tag?"
        description={
          deletingTag
            ? `“${deletingTag.name}” will be removed from every bookmark that uses it. The bookmarks themselves stay in your library.`
            : ''
        }
        confirmLabel="Delete tag"
        destructive
        loading={remove.isPending}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
