import {
  Check,
  Copy,
  ExternalLink,
  FolderInput,
  History,
  MoreHorizontal,
  Pencil,
  Star,
  StarOff,
  Tags,
  Trash2,
  SquareArrowOutUpRight,
} from 'lucide-react';
import type { Link } from '@/types';
import { useSettings } from '@/features/settings/SettingsContext';
import {
  copyText,
  openBookmarkInCurrentTab,
  openBookmarkInNewTab,
} from '@/lib/browser/tabs';
import { isPinned } from '@/lib/utils/links';
import { useToast } from '@/components/ui/Toast';
import { Dropdown } from '@/components/ui/Dropdown';

export function BookmarkMenu({
  link,
  onTogglePin,
  onEdit,
  onMove,
  onDelete,
  onRepreserve,
}: {
  link: Link;
  onTogglePin: (link: Link, pinned: boolean) => void;
  onEdit: (link: Link) => void;
  onMove: (link: Link) => void;
  onDelete: (link: Link) => void;
  onRepreserve: (link: Link) => void;
}) {
  const { connection } = useSettings();
  const { toast } = useToast();
  const pinned = isPinned(link, connection?.userId ?? null);
  const serverUrl = connection?.serverUrl ?? '';
  const linkwardenUrl = serverUrl ? `${serverUrl}/links/${link.id}` : '';

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    toast({
      title: ok ? `${label} copied` : `Could not copy ${label.toLowerCase()}`,
      variant: ok ? 'success' : 'error',
    });
  };

  const open = async (newTab: boolean) => {
    const target = link.url || linkwardenUrl;
    if (!target) return;
    if (newTab) await openBookmarkInNewTab(target);
    else await openBookmarkInCurrentTab(target);
  };

  return (
    <Dropdown
      ariaLabel="Bookmark actions"
      trigger={<MoreHorizontal className="h-4 w-4" />}
      panelClassName="w-48 max-h-[320px] overflow-y-auto"
    >
      {(close) => (
        <>
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            disabled={!link.url && !linkwardenUrl}
            onClick={() => {
              close();
              void open(true);
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open in new tab
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            disabled={!link.url && !linkwardenUrl}
            onClick={() => {
              close();
              void open(false);
            }}
          >
            <SquareArrowOutUpRight className="h-3.5 w-3.5" />
            Open in current tab
          </button>
          {linkwardenUrl ? (
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                close();
                void openBookmarkInNewTab(linkwardenUrl);
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Linkwarden
            </button>
          ) : null}
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              close();
              onEdit(link);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit bookmark
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              close();
              onEdit(link);
            }}
          >
            <Tags className="h-3.5 w-3.5" />
            Manage tags
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              close();
              onMove(link);
            }}
          >
            <FolderInput className="h-3.5 w-3.5" />
            Change collection
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              close();
              onTogglePin(link, !pinned);
            }}
          >
            {pinned ? (
              <StarOff className="h-3.5 w-3.5" />
            ) : (
              <Star className="h-3.5 w-3.5" />
            )}
            {pinned ? 'Remove from favourites' : 'Add to favourites'}
          </button>
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            disabled={!link.url}
            onClick={() => {
              close();
              if (link.url) void copy(link.url, 'URL');
            }}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy URL
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            disabled={!link.name}
            onClick={() => {
              close();
              if (link.name) void copy(link.name, 'Title');
            }}
          >
            <Check className="h-3.5 w-3.5" />
            Copy title
          </button>
          {link.url ? (
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                close();
                onRepreserve(link);
              }}
            >
              <History className="h-3.5 w-3.5" />
              Re-preserve page
            </button>
          ) : null}
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            className="menu-item text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
            onClick={() => {
              close();
              onDelete(link);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </>
      )}
    </Dropdown>
  );
}
