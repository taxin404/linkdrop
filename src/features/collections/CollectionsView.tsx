import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FolderPlus,
  FolderTree,
  Library,
  MoreHorizontal,
  Pencil,
  Plus,
  Tags as TagsIcon,
  Trash2,
  UserMinus,
  Users,
  FolderPlus as FolderPlusAction,
} from 'lucide-react';
import type { Collection, CollectionTreeNode } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useCollections } from '@/hooks/useData';
import { useCollectionMutations } from '@/hooks/useMutations';
import { getErrorMessage } from '@/lib/api/errors';
import { buildCollectionTree } from '@/lib/utils/links';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Overlay';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import {
  CollectionDialog,
} from '@/components/collections/CollectionDialog';
import { getCollectionIcon } from '@/components/collections/collectionIcons';
import { TagsManager } from '@/features/tags/TagsManager';
import { useToast } from '@/components/ui/Toast';

interface TreeHandlers {
  userId: number | null;
  collapsed: Set<number>;
  onToggleCollapse: (id: number) => void;
  onOpen: (collection: Collection) => void;
  onNewChild: (collection: Collection) => void;
  onEdit: (collection: Collection) => void;
  onDelete: (collection: Collection) => void;
}

function CollectionTreeRow({
  node,
  handlers,
}: {
  node: CollectionTreeNode;
  handlers: TreeHandlers;
}) {
  const { collection, children } = node;
  const hasChildren = children.length > 0;
  const isCollapsed = handlers.collapsed.has(collection.id);
  const Icon = getCollectionIcon(collection.icon);
  const isOwner =
    handlers.userId == null || collection.ownerId === handlers.userId;

  return (
    <div>
      <div className="group flex items-center gap-1 rounded-lg px-1.5 py-1 transition-colors hover:bg-surface-sunken">
        <button
          type="button"
          aria-label={isCollapsed ? 'Expand subcollections' : 'Collapse subcollections'}
          aria-expanded={hasChildren ? !isCollapsed : undefined}
          disabled={!hasChildren}
          onClick={() => handlers.onToggleCollapse(collection.id)}
          className={cn(
            'focus-ring flex h-5 w-5 shrink-0 items-center justify-center rounded text-ink-faint',
            hasChildren ? 'hover:bg-line/60 hover:text-ink' : 'opacity-0',
          )}
        >
          {isCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => handlers.onOpen(collection)}
          className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left"
        >
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
            style={{ backgroundColor: collection.color || '#6366f1' }}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium text-ink">
              {collection.name}
            </span>
            {collection.description ? (
              <span className="block truncate text-[10px] text-ink-faint">
                {collection.description}
              </span>
            ) : null}
          </span>
          {collection.members.length > 0 ? (
            <span
              className="flex shrink-0 items-center gap-0.5 text-[10px] text-ink-faint"
              title={`Shared with ${collection.members.length} ${
                collection.members.length === 1 ? 'person' : 'people'
              }`}
            >
              <Users className="h-3 w-3" />
              {collection.members.length}
            </span>
          ) : null}
          <span className="shrink-0 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] tabular-nums text-ink-muted">
            {collection._count.links}
          </span>
        </button>
        <Dropdown
          ariaLabel={`Actions for collection ${collection.name}`}
          trigger={<MoreHorizontal className="h-3.5 w-3.5" />}
          className="h-6 w-6"
          panelClassName="w-44"
        >
          {(close) => (
            <>
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  close();
                  handlers.onOpen(collection);
                }}
              >
                <Library className="h-3.5 w-3.5" />
                Open bookmarks
              </button>
              {isOwner ? (
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    handlers.onNewChild(collection);
                  }}
                >
                  <FolderPlusAction className="h-3.5 w-3.5" />
                  New subcollection
                </button>
              ) : null}
              {isOwner ? (
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    handlers.onEdit(collection);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit collection
                </button>
              ) : null}
              <div className="my-1 h-px bg-line" />
              <button
                type="button"
                role="menuitem"
                className="menu-item text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                onClick={() => {
                  close();
                  handlers.onDelete(collection);
                }}
              >
                {isOwner ? (
                  <Trash2 className="h-3.5 w-3.5" />
                ) : (
                  <UserMinus className="h-3.5 w-3.5" />
                )}
                {isOwner ? 'Delete collection' : 'Leave collection'}
              </button>
            </>
          )}
        </Dropdown>
      </div>
      {hasChildren && !isCollapsed ? (
        <div className="ml-3 border-l border-line pl-1.5">
          {children.map((child) => (
            <CollectionTreeRow key={child.collection.id} node={child} handlers={handlers} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function CollectionsView() {
  const { connection, preferences, updatePreferences } = useSettings();
  const userId = connection?.userId ?? null;
  const { toast } = useToast();
  const collectionsQuery = useCollections();
  const { remove } = useCollectionMutations();

  const [tab, setTab] = useState<'collections' | 'tags'>('collections');
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [dialogParentId, setDialogParentId] = useState<number | null>(null);
  const [deletingCollection, setDeletingCollection] = useState<Collection | null>(null);

  const collections = useMemo(
    () => collectionsQuery.data ?? [],
    [collectionsQuery.data],
  );
  const tree = useMemo(() => buildCollectionTree(collections), [collections]);

  const toggleCollapse = (id: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openCollection = (collection: Collection) => {
    void updatePreferences({
      selectedCollectionId: collection.id,
      activeView: 'library',
    });
  };

  const openNew = (parentId: number | null = null) => {
    setEditingCollection(null);
    setDialogParentId(parentId);
    setDialogOpen(true);
  };

  const openEdit = (collection: Collection) => {
    setEditingCollection(collection);
    setDialogParentId(null);
    setDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingCollection) return;
    const target = deletingCollection;
    const isOwner = userId == null || target.ownerId === userId;
    try {
      await remove.mutateAsync(target.id);
      const patch: Parameters<typeof updatePreferences>[0] = {};
      if (preferences.selectedCollectionId === target.id) {
        patch.selectedCollectionId = null;
      }
      if (preferences.defaultCollectionId === target.id) {
        patch.defaultCollectionId = null;
      }
      if (Object.keys(patch).length > 0) await updatePreferences(patch);
      toast({
        title: isOwner ? 'Collection deleted' : 'Left collection',
        variant: 'success',
      });
      setDeletingCollection(null);
    } catch (error) {
      toast({
        title: isOwner ? 'Could not delete collection' : 'Could not leave collection',
        description: getErrorMessage(error),
        variant: 'error',
      });
      setDeletingCollection(null);
    }
  };

  const handlers: TreeHandlers = {
    userId,
    collapsed,
    onToggleCollapse: toggleCollapse,
    onOpen: openCollection,
    onNewChild: (collection) => openNew(collection.id),
    onEdit: openEdit,
    onDelete: (collection) => setDeletingCollection(collection),
  };

  const deletingIsOwned =
    deletingCollection == null ||
    userId == null ||
    deletingCollection.ownerId === userId;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface/95 px-3 pb-2.5 pt-3 backdrop-blur">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-ink">
              {tab === 'collections' ? 'Collections' : 'Tags'}
            </h1>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {tab === 'collections'
                ? `${collections.length} ${
                    collections.length === 1 ? 'collection' : 'collections'
                  } · nested and shared collections included`
                : 'Organize bookmarks with tags'}
            </p>
          </div>
          {tab === 'collections' ? (
            <Button size="sm" onClick={() => openNew(null)}>
              <Plus className="h-3.5 w-3.5" />
              New
            </Button>
          ) : null}
        </div>
        <div className="flex rounded-lg border border-line bg-surface-sunken p-0.5">
          <button
            type="button"
            onClick={() => setTab('collections')}
            className={cn(
              'focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
              tab === 'collections'
                ? 'bg-surface-raised text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <FolderTree className="h-3.5 w-3.5" />
            Collections
          </button>
          <button
            type="button"
            onClick={() => setTab('tags')}
            className={cn(
              'focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
              tab === 'tags'
                ? 'bg-surface-raised text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <TagsIcon className="h-3.5 w-3.5" />
            Tags
          </button>
        </div>
      </header>

      {tab === 'tags' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <TagsManager />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
          {collectionsQuery.isPending ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-ink-muted">
              <Spinner />
              Loading collections…
            </div>
          ) : collectionsQuery.isError ? (
            <ErrorState
              message={getErrorMessage(collectionsQuery.error)}
              onRetry={() => void collectionsQuery.refetch()}
            />
          ) : (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() =>
                  void updatePreferences({
                    selectedCollectionId: null,
                    activeView: 'library',
                  })
                }
                className={cn(
                  'focus-ring flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-sunken',
                  preferences.activeView === 'library' &&
                    preferences.selectedCollectionId == null
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'text-ink',
                )}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-surface-sunken text-ink-muted">
                  <Library className="h-3.5 w-3.5" />
                </span>
                <span className="text-xs font-medium">All bookmarks</span>
              </button>

              {tree.length === 0 ? (
                <EmptyState
                  icon={FolderPlus}
                  title="No collections yet"
                  description="Create a collection to group bookmarks. Linkwarden will also create an Unorganized collection automatically for quick saves."
                  action={
                    <Button size="sm" onClick={() => openNew(null)}>
                      <FolderPlus className="h-3.5 w-3.5" />
                      New collection
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-0.5">
                  {tree.map((node) => (
                    <CollectionTreeRow
                      key={node.collection.id}
                      node={node}
                      handlers={handlers}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <CollectionDialog
        open={dialogOpen}
        collection={editingCollection}
        defaultParentId={dialogParentId}
        collections={collections}
        onClose={() => {
          setDialogOpen(false);
          setEditingCollection(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingCollection)}
        onClose={() => {
          if (!remove.isPending) setDeletingCollection(null);
        }}
        title={deletingIsOwned ? 'Delete collection?' : 'Leave collection?'}
        description={
          deletingCollection
            ? deletingIsOwned
              ? `“${deletingCollection.name}” and all of its subcollections will be permanently deleted, along with every bookmark inside them. This cannot be undone.`
              : `You will leave “${deletingCollection.name}”. The collection and its bookmarks stay with their owner; you will no longer see them in Linkdrop.`
            : ''
        }
        confirmLabel={deletingIsOwned ? 'Delete permanently' : 'Leave collection'}
        destructive
        loading={remove.isPending}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
