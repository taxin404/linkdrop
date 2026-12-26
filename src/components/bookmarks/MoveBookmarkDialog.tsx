import { useEffect, useState, type FormEvent } from 'react';
import type { Collection, Link } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useUpdateBookmark } from '@/hooks/useMutations';
import { getErrorMessage } from '@/lib/api/errors';
import { linkToEditorValues } from '@/lib/utils/bookmark-updates';
import { Dialog } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Input';
import { CollectionSelect } from '@/components/collections/CollectionSelect';
import { useToast } from '@/components/ui/Toast';

export function MoveBookmarkDialog({
  link,
  collections,
  onClose,
}: {
  link: Link | null;
  collections: Collection[];
  onClose: () => void;
}) {
  const { connection } = useSettings();
  const userId = connection?.userId ?? null;
  const updateMutation = useUpdateBookmark();
  const { toast } = useToast();
  const [collectionId, setCollectionId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!link) return;
    setCollectionId(link.collectionId);
    setError(null);
  }, [link]);

  const target = collections.find((c) => c.id === collectionId);
  const unchanged = link != null && collectionId === link.collectionId;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!link || !target) return;
    setError(null);
    try {
      const values = linkToEditorValues(link, userId);
      await updateMutation.mutateAsync({
        link,
        values: { ...values, collectionId: target.id },
        targetCollection: target,
      });
      toast({
        title: 'Collection changed',
        description: `Moved to ${target.name}.`,
        variant: 'success',
      });
      onClose();
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast({ title: 'Could not move bookmark', description: message, variant: 'error' });
    }
  };

  return (
    <Dialog
      open={Boolean(link)}
      onClose={onClose}
      title="Change collection"
      description="Move this bookmark to another collection you own."
      size="sm"
      closeOnBackdrop={!updateMutation.isPending}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={updateMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="move-bookmark-form"
            size="sm"
            disabled={unchanged || !target}
            loading={updateMutation.isPending}
          >
            Move
          </Button>
        </>
      }
    >
      <form id="move-bookmark-form" onSubmit={submit} className="space-y-3">
        <Field label="Destination collection" htmlFor="move-collection">
          <CollectionSelect
            id="move-collection"
            collections={collections}
            value={collectionId}
            onChange={setCollectionId}
            ownedOnly
            ownerId={userId}
          />
        </Field>
        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-snug text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
