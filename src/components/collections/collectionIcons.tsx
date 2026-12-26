import {
  Bookmark,
  BookOpen,
  Briefcase,
  Folder,
  Heart,
  Home,
  Star,
  Tag,
  type LucideIcon,
} from 'lucide-react';

export interface CollectionIconOption {
  name: string;
  label: string;
  Icon: LucideIcon;
}

export const COLLECTION_ICONS: CollectionIconOption[] = [
  { name: 'folder', label: 'Folder', Icon: Folder },
  { name: 'star', label: 'Star', Icon: Star },
  { name: 'bookmark', label: 'Bookmark', Icon: Bookmark },
  { name: 'tag', label: 'Tag', Icon: Tag },
  { name: 'heart', label: 'Heart', Icon: Heart },
  { name: 'briefcase', label: 'Briefcase', Icon: Briefcase },
  { name: 'book-open', label: 'Reading', Icon: BookOpen },
  { name: 'home', label: 'Home', Icon: Home },
];

export const COLLECTION_COLORS = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
];

export function getCollectionIcon(name?: string | null): LucideIcon {
  return (
    COLLECTION_ICONS.find((option) => option.name === name)?.Icon ?? Folder
  );
}
