import { useEffect, useState, type FormEvent } from 'react';
import type { Link } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useCollections, useTags } from '@/hooks/useData';
import { useUpdateBookmark } from '@/hooks/useMutations';
import { getErrorMessage } from '@/lib/api/errors';
import { bookmarkFormSchema } from '@/lib/validation/forms';
import { linkToEditorValues } from '@/lib/utils/bookmark-updates';
import { Dialog } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Controls';
import { CollectionSelect } from '@/components/collections/CollectionSelect';
import { TagInput } from '@/components/tags/TagInput';
import { useToast } from '@/components/ui/Toast';

export function BookmarkEditorDialog({
  link,
  onClose,
}: {
  link: Link | null;
  onClose: () => void;
}) {
  const { connection } = useSettings();
  const userId = connection?.userId ?? null;
  const collectionsQuery = useCollections();
  const tagsQuery = useTags();
  const updateMutation = useUpdateBookmark();
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [collectionId, setCollectionId] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (!link) return;
    const values = linkToEditorValues(link, userId);
    setTitle(values.title);
    setUrl(values.url);
    setDescription(values.description);
    setCollectionId(values.collectionId);
    setTags(values.tags);
    setPinned(Boolean(values.pinned));
    setError(null);
    setFieldError(null);
  }, [link, userId]);

  const collections = collectionsQuery.data ?? [];
  const targetCollection = collections.find((c) => c.id === collectionId);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!link) return;
    setError(null);
    setFieldError(null);
    const parsed = bookmarkFormSchema.safeParse({
      title,
      url,
      description,
      collectionId,
      tags,
      pinned,
    });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Check the form.');
      return;
    }
    if (!targetCollection) {
      setFieldError('Choose a collection.');
      return;
    }
    try {
      await updateMutation.mutateAsync({
        link,
        values: {
          ...parsed.data,
          collectionId: parsed.data.collectionId,
        },
        targetCollection,
      });
      toast({ title: 'Bookmark updated', variant: 'success' });
      onClose();
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast({ title: 'Could not update bookmark', description: message, variant: 'error' });
    }
  };

  return (
    <Dialog
      open={Boolean(link)}
      onClose={onClose}
      title="Edit bookmark"
      description="Changes are saved directly to your Linkwarden server."
      closeOnBackdrop={!updateMutation.isPending}
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={updateMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="bookmark-editor-form"
            size="sm"
            loading={updateMutation.isPending}
          >
            Save changes
          </Button>
        </>
      }
    >
      <form id="bookmark-editor-form" onSubmit={handleSubmit} className="space-y-3">
        <Field label="Title" htmlFor="edit-title" error={fieldError ?? undefined}>
          <Input
            id="edit-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={2048}
            required
          />
        </Field>
        <Field
          label="URL"
          htmlFor="edit-url"
          hint={link?.url ? undefined : 'Leave blank for file-only bookmarks.'}
        >
          <Input
            id="edit-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/article"
            maxLength={2048}
          />
        </Field>
        <Field label="Description" htmlFor="edit-description">
          <Textarea
            id="edit-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a short note…"
            maxLength={2048}
          />
        </Field>
        <Field label="Collection" htmlFor="edit-collection">
          <CollectionSelect
            id="edit-collection"
            collections={collections}
            value={collectionId}
            onChange={setCollectionId}
            disabled={collectionsQuery.isLoading}
          />
        </Field>
        <Field label="Tags" htmlFor="edit-tags">
          <TagInput
            id="edit-tags"
            value={tags}
            onChange={setTags}
            suggestions={tagsQuery.data ?? []}
          />
        </Field>
        <div className="flex items-center justify-between rounded-lg border border-line bg-surface-sunken/60 px-3 py-2.5">
          <div>
            <p className="text-xs font-medium text-ink">Favourite</p>
            <p className="text-[11px] text-ink-muted">
              Pin this bookmark to your favourites.
            </p>
          </div>
          <Switch checked={pinned} onChange={setPinned} label={undefined} />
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
