export type ThemePreference = 'light' | 'dark' | 'system';
export type LayoutPreference = 'grid' | 'list';
export type GridDensity = 'comfortable' | 'compact';
export type AuthMethod = 'token' | 'session';
export type SortOption = 0 | 1 | 2 | 3 | 4 | 5;
export type SaveAction = 'quick-save' | 'instant';
export type ActiveView = 'library' | 'collections' | 'favourites' | 'settings';

export interface ConnectionSettings {
  serverUrl: string;
  token: string;
  authMethod: AuthMethod;
  userId: number | null;
  username: string | null;
  displayName: string | null;
  serverVersion: string | null;
  allowHttp: boolean;
}

export interface Preferences {
  theme: ThemePreference;
  layout: LayoutPreference;
  gridDensity: GridDensity;
  showThumbnails: boolean;
  activeView: ActiveView;
  selectedCollectionId: number | null;
  selectedTagId: number | null;
  sort: SortOption;
  defaultCollectionId: number | null;
  defaultTags: string[];
  duplicateDetection: boolean;
  confirmDelete: boolean;
  autoFetchMetadata: boolean;
  saveAction: SaveAction;
}

export interface PendingUiIntent {
  type: 'quick-save' | 'focus-search';
  createdAt: number;
}

export interface StorageShape {
  connection: ConnectionSettings | null;
  preferences: Preferences;
  pendingUiIntent: PendingUiIntent | null;
}

export const EMPTY_CONNECTION: ConnectionSettings = {
  serverUrl: '',
  token: '',
  authMethod: 'token',
  userId: null,
  username: null,
  displayName: null,
  serverVersion: null,
  allowHttp: false,
};

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  layout: 'grid',
  gridDensity: 'comfortable',
  showThumbnails: true,
  activeView: 'library',
  selectedCollectionId: null,
  selectedTagId: null,
  sort: 0,
  defaultCollectionId: null,
  defaultTags: [],
  duplicateDetection: true,
  confirmDelete: true,
  autoFetchMetadata: true,
  saveAction: 'quick-save',
};
