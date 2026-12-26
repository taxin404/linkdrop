import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Save,
} from 'lucide-react';
import type { Link } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import { useCollections, useTags } from '@/hooks/useData';
import { useQuickSaveLink } from '@/hooks/useMutations';
import { findDuplicateLink } from '@/lib/api/links';
import { getErrorMessage } from '@/lib/api/errors';
import {
  captureActiveTabPng,
  getActiveTab,
  openBookmarkInNewTab,
  readPageDescription,
  tabToPrefill,
} from '@/lib/browser/tabs';
import { isSaveableUrl } from '@/lib/validation/url';
import { quickSaveFormSchema, type QuickSaveFormData } from '@/lib/validation/forms';
import { formatDomain } from '@/lib/validation/url';
import { Dialog } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { Checkbox } from '@/components/ui/Controls';
import { CollectionSelect } from '@/components/collections/CollectionSelect';
import { TagInput } from '@/components/tags/TagInput';
import { Favicon } from '@/components/bookmarks/Favicon';
import { BookmarkEditorDialog } from '@/components/bookmarks/BookmarkEditorDialog';
import { useToast } from '@/components/ui/Toast';

type Phase = 'loading' | 'form' | 'unsupported';

export function QuickSaveDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { client, preferences, connection } = useSettings();
  const collectionsQuery = useCollections();
  const tagsQuery = useTags();
  const saveMutation = useQuickSaveLink();
  const { toast } = useToast();

  const [phase, setPhase] = useState<Phase>('loading');
  const [tabId, setTabId] = useState<number | null>(null);
  const [tabInfo, setTabInfo] = useState<{ url: string; title: string } | null>(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [collectionId, setCollectionId] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [screenshot, setScreenshot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [duplicateLink, setDuplicateLink] = useState<Link | null>(null);
  const [editingExisting, setEditingExisting] = useState<Link | null>(null);
  const descriptionEdited = useRef(false);
  const openToken = useRef(0);

  useEffect(() => {
    if (!open) return;
    const token = ++openToken.current;
    setPhase('loading');
    setError(null);
    setFieldError(null);
    setDuplicateLink(null);
    setEditingExisting(null);
    setScreenshot(false);
    setTabInfo(null);
    setTabId(null);
    descriptionEdited.current = false;

    void (async () => {
      const tab = await getActiveTab();
      if (token !== openToken.current) return;
      if (!tab || !isSaveableUrl(tab.url)) {
        setPhase('unsupported');
        return;
      }
      const prefill = tabToPrefill(
        { url: tab.url as string, title: tab.title },
        {
          defaultCollectionId: preferences.defaultCollectionId,
          defaultTags: preferences.defaultTags,
        },
      );
      setUrl(prefill.url);
      setTitle(prefill.title);
      setDescription(prefill.description);
      setCollectionId(prefill.collectionId);
      setTags(prefill.tags);
      setTabId(tab.id ?? null);
      setTabInfo({ url: prefill.url, title: prefill.title });
      setPhase('form');

      if (preferences.autoFetchMetadata && tab.id != null) {
        const metaDescription = await readPageDescription(tab.id);
        if (
          token === openToken.current &&
          metaDescription &&
          !descriptionEdited.current
        ) {
          setDescription(metaDescription);
        }
      }
    })();
    // Only re-run when the dialog opens; defaults are read at open time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const collections = useMemo(
    () => collectionsQuery.data ?? [],
    [collectionsQuery.data],
  );

  useEffect(() => {
    if (
      phase === 'form' &&
      collectionsQuery.isSuccess &&
      collectionId != null &&
      !collections.some((c) => c.id === collectionId)
    ) {
      setCollectionId(null);
    }
  }, [phase, collectionsQuery.isSuccess, collectionId, collections]);

  const performSave = async (
    values: QuickSaveFormData,
    skipDuplicateCheck: boolean,
  ) => {
    if (!client) return;
    setError(null);
    setFieldError(null);

    if (preferences.duplicateDetection && !skipDuplicateCheck) {
      setChecking(true);
      try {
        const duplicate = await findDuplicateLink(client, values.url);
        if (duplicate) {
          setDuplicateLink(duplicate);
          return;
        }
      } catch (err) {
        setError(
          `Could not check for duplicates: ${getErrorMessage(err)}`,
        );
        return;
      } finally {
        setChecking(false);
      }
    }

    let screenshotDataUrl: string | null = null;
    let captureError: string | null = null;
    if (screenshot) {
      try {
        if (tabId == null) throw new Error('No active tab is available.');
        screenshotDataUrl = await captureActiveTabPng();
      } catch (err) {
        captureError = getErrorMessage(err);
      }
    }

    try {
      const result = await saveMutation.mutateAsync({
        values,
        screenshotDataUrl,
      });
      const warning = captureError || result.screenshotError;
      if (warning) {
        toast({
          title: 'Saved to Linkwarden',
          description: `Screenshot was not attached: ${warning}`,
          variant: 'warning',
        });
      } else {
        toast({
          title: 'Saved to Linkwarden',
          description: result.link.name || values.url,
          variant: 'success',
        });
      }
      onClose();
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast({ title: 'Could not save bookmark', description: message, variant: 'error' });
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldError(null);
    setDuplicateLink(null);
    const parsed = quickSaveFormSchema.safeParse({
      url,
      title,
      description,
      collectionId,
      tags,
    });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Check the form.');
      return;
    }
    await performSave(parsed.data, false);
  };

  const openDuplicate = async () => {
    if (!duplicateLink) return;
    const target = duplicateLink.url || `${connection?.serverUrl ?? ''}/links/${duplicateLink.id}`;
    if (target) await openBookmarkInNewTab(target);
    onClose();
  };

  if (editingExisting) {
    return (
      <BookmarkEditorDialog
        link={editingExisting}
        onClose={() => {
          setEditingExisting(null);
          onClose();
        }}
      />
    );
  }

  const busy = saveMutation.isPending || checking;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Quick save"
      description={
        phase === 'unsupported'
          ? undefined
          : 'Save this page to your Linkwarden library.'
      }
      closeOnBackdrop={!busy}
      footer={
        phase === 'form' ? (
          <>
            <Button variant="ghost" size="sm" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="quick-save-form"
              size="sm"
              loading={busy}
            >
              {!busy ? <Save className="h-3.5 w-3.5" /> : null}
              {checking
                ? 'Checking…'
                : saveMutation.isPending
                  ? 'Saving…'
                  : 'Save bookmark'}
            </Button>
          </>
        ) : (
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      {phase === 'loading' ? (
        <div className="flex flex-col items-center justify-center gap-2 py-10 text-ink-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p className="text-xs">Reading the current tab…</p>
        </div>
      ) : null}

      {phase === 'unsupported' ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-ink">This page can’t be saved</h3>
          <p className="max-w-[290px] text-xs leading-relaxed text-ink-muted">
            Browser-internal pages such as chrome://, about:, extension pages and
            local files can’t be bookmarked. Open a regular website and try again.
          </p>
        </div>
      ) : null}

      {phase === 'form' ? (
        <form id="quick-save-form" onSubmit={handleSubmit} className="space-y-3">
          {tabInfo ? (
            <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-sunken/60 px-2.5 py-2">
              <Favicon url={tabInfo.url} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-ink">{tabInfo.title}</p>
                <p className="truncate text-[10px] text-ink-faint">
                  {formatDomain(tabInfo.url)}
                </p>
              </div>
            </div>
          ) : null}

          <Field label="Title" htmlFor="quick-title" error={fieldError ?? undefined}>
            <Input
              id="quick-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={2048}
              required
            />
          </Field>
          <Field label="URL" htmlFor="quick-url">
            <Input
              id="quick-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              maxLength={2048}
              required
            />
          </Field>
          <Field label="Description" htmlFor="quick-description">
            <Textarea
              id="quick-description"
              value={description}
              onChange={(e) => {
                descriptionEdited.current = true;
                setDescription(e.target.value);
              }}
              placeholder="Add a short note…"
              maxLength={2048}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Collection" htmlFor="quick-collection">
              <CollectionSelect
                id="quick-collection"
                collections={collections}
                value={collectionId}
                onChange={setCollectionId}
                allowNone
                noneLabel="Unorganized (default)"
              />
            </Field>
            <div className="col-span-1">
              <Field label="Options" htmlFor="quick-screenshot">
                <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface-raised px-2.5 text-xs text-ink">
                  <Checkbox
                    id="quick-screenshot"
                    checked={screenshot}
                    onChange={(e) => setScreenshot(e.target.checked)}
                  />
                  <span className="truncate">Capture screenshot</span>
                </label>
              </Field>
            </div>
          </div>
          <Field label="Tags" htmlFor="quick-tags">
            <TagInput
              id="quick-tags"
              value={tags}
              onChange={setTags}
              suggestions={tagsQuery.data ?? []}
            />
          </Field>

          {duplicateLink ? (
            <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-100">
                    This URL is already in your library
                  </p>
                  <p className="mt-0.5 line-clamp-2 break-words text-[11px] text-amber-800 dark:text-amber-200">
                    {duplicateLink.name || duplicateLink.url}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => void openDuplicate()}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open existing
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditingExisting(duplicateLink);
                    setDuplicateLink(null);
                  }}
                >
                  Edit existing
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const parsed = quickSaveFormSchema.safeParse({
                      url,
                      title,
                      description,
                      collectionId,
                      tags,
                    });
                    if (!parsed.success) {
                      setFieldError(
                        parsed.error.issues[0]?.message ?? 'Check the form.',
                      );
                      return;
                    }
                    void performSave(parsed.data, true);
                  }}
                  loading={saveMutation.isPending}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Save a copy anyway
                </Button>
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-snug text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </Dialog>
  );
}
