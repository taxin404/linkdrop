import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Collection } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useCollectionMutations } from '@/hooks/useMutations';
import { getErrorMessage } from '@/lib/api/errors';
import { collectionFormSchema } from '@/lib/validation/forms';
import { cn } from '@/lib/utils/cn';
import { Dialog } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { CollectionSelect } from './CollectionSelect';
import {
  COLLECTION_COLORS,
  COLLECTION_ICONS,
  getCollectionIcon,
} from './collectionIcons';
import { useToast } from '@/components/ui/Toast';

function descendantIds(collections: Collection[], rootId: number): Set<number> {
  const ids = new Set<number>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of collections) {
      if (c.parentId != null && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        changed = true;
      }
    }
  }
  return ids;
}

export function CollectionDialog({
  open,
  collection,
  defaultParentId = null,
  collections,
  onClose,
}: {
  open: boolean;
  collection?: Collection | null;
  defaultParentId?: number | null;
  collections: Collection[];
  onClose: () => void;
}) {
  const { connection } = useSettings();
  const { create, update } = useCollectionMutations();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLLECTION_COLORS[0]!);
  const [icon, setIcon] = useState<string | null>('folder');
  const [parentId, setParentId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(collection?.name ?? '');
    setDescription(collection?.description ?? '');
    setColor(collection?.color ?? COLLECTION_COLORS[0]!);
    setIcon(collection?.icon ?? 'folder');
    setParentId(collection ? collection.parentId : defaultParentId);
    setError(null);
    setFieldError(null);
  }, [open, collection, defaultParentId]);

  const excluded = useMemo(
    () =>
      collection
        ? descendantIds(collections, collection.id)
        : new Set<number>(),
    [collection, collections],
  );

  const busy = create.isPending || update.isPending;
  const PreviewIcon = getCollectionIcon(icon);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldError(null);
    const parsed = collectionFormSchema.safeParse({
      name,
      description,
      color,
      icon,
      parentId,
    });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Check the form.');
      return;
    }
    try {
      if (collection) {
        await update.mutateAsync({
          id: collection.id,
          patch: {
            name: parsed.data.name,
            description: parsed.data.description,
            color: parsed.data.color,
            icon: parsed.data.icon,
            parentId: parsed.data.parentId == null ? 'root' : parsed.data.parentId,
          },
        });
        toast({ title: 'Collection updated', variant: 'success' });
      } else {
        await create.mutateAsync({
          name: parsed.data.name,
          description: parsed.data.description,
          color: parsed.data.color,
          icon: parsed.data.icon,
          parentId: parsed.data.parentId,
        });
        toast({ title: 'Collection created', variant: 'success' });
      }
      onClose();
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast({
        title: collection ? 'Could not update collection' : 'Could not create collection',
        description: message,
        variant: 'error',
      });
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={collection ? 'Edit collection' : 'New collection'}
      description={
        collection
          ? 'Existing sharing permissions are preserved.'
          : 'Organize bookmarks with nested collections.'
      }
      closeOnBackdrop={!busy}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="collection-form"
            size="sm"
            loading={busy}
          >
            {collection ? 'Save changes' : 'Create collection'}
          </Button>
        </>
      }
    >
      <form id="collection-form" onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: color }}
          >
            <PreviewIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <Field label="Name" htmlFor="collection-name" error={fieldError ?? undefined}>
              <Input
                id="collection-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Design inspiration"
                maxLength={2048}
                autoFocus
                required
              />
            </Field>
          </div>
        </div>
        <Field label="Description" htmlFor="collection-description">
          <Textarea
            id="collection-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What belongs in this collection?"
            maxLength={2048}
          />
        </Field>
        <Field label="Parent collection" htmlFor="collection-parent">
          <CollectionSelect
            id="collection-parent"
            collections={collections}
            value={parentId}
            onChange={setParentId}
            allowNone
            noneLabel="Top level"
            ownedOnly
            ownerId={connection?.userId ?? null}
            excludeIds={excluded}
          />
        </Field>
        <div>
          <span className="field-label">Color</span>
          <div className="flex flex-wrap gap-1.5">
            {COLLECTION_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                aria-pressed={color === swatch}
                onClick={() => setColor(swatch)}
                className={cn(
                  'focus-ring h-6 w-6 rounded-full border-2 transition-transform',
                  color === swatch
                    ? 'scale-110 border-ink'
                    : 'border-transparent hover:scale-105',
                )}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <label className="focus-ring relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-line text-[9px] text-ink-faint hover:text-ink">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Custom color"
              />
              +
            </label>
          </div>
        </div>
        <div>
          <span className="field-label">Icon</span>
          <div className="flex flex-wrap gap-1.5">
            {COLLECTION_ICONS.map((option) => {
              const Icon = option.Icon;
              const active = icon === option.name;
              return (
                <button
                  key={option.name}
                  type="button"
                  title={option.label}
                  aria-label={option.label}
                  aria-pressed={active}
                  onClick={() => setIcon(option.name)}
                  className={cn(
                    'focus-ring flex h-8 w-8 items-center justify-center rounded-lg border transition-colors',
                    active
                      ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                      : 'border-line bg-surface-raised text-ink-muted hover:bg-surface-sunken',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>
        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-snug text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
