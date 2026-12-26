export interface OwnerSummary {
  id: number;
  name?: string | null;
  username?: string | null;
  image?: string | null;
}

export interface CollectionSummary {
  id: number;
  name: string;
  ownerId: number;
  description?: string;
  color?: string;
  icon?: string | null;
  iconWeight?: string | null;
  parentId?: number | null;
  isPublic?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Tag {
  id: number;
  name: string;
  ownerId?: number;
  _count?: { links: number };
  createdAt?: string;
  updatedAt?: string;
}

export interface Link {
  id: number;
  name: string;
  url: string | null;
  description: string;
  type: string;
  icon?: string | null;
  iconWeight?: string | null;
  color?: string | null;
  image?: string | null;
  preview?: string | null;
  pdf?: string | null;
  readable?: string | null;
  monolith?: string | null;
  metaDescription?: string | null;
  lastPreserved?: string | null;
  createdAt?: string;
  updatedAt?: string;
  collectionId: number;
  collection: CollectionSummary;
  tags: Tag[];
  pinnedBy?: { id: number }[];
  [key: string]: unknown;
}

export interface LinksPage {
  links: Link[];
  nextCursor: number | null;
}

export interface TagsPage {
  tags: Tag[];
  nextCursor: number | null;
}

export interface CollectionMember {
  userId: number;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  user?: OwnerSummary;
  collectionId?: number;
}

export interface Collection extends CollectionSummary {
  description: string;
  color: string;
  parent: { id: number; name: string } | null;
  parentId: number | null;
  isPublic: boolean;
  ownerId: number;
  createdById?: number | null;
  members: CollectionMember[];
  _count: { links: number };
  createdAt: string;
  updatedAt: string;
}

export interface CollectionTreeNode {
  collection: Collection;
  depth: number;
  children: CollectionTreeNode[];
}

export interface User {
  id: number;
  uuid?: string;
  name?: string | null;
  username?: string | null;
  email?: string | null;
  image?: string | null;
  preventDuplicateLinks?: boolean;
  theme?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface ServerConfig {
  INSTANCE_VERSION?: string | null;
  DEMO?: boolean | null;
  DISABLE_REGISTRATION?: boolean | null;
  AI_ENABLED?: boolean | null;
  [key: string]: unknown;
}

export type TokenExpiry = 0 | 1 | 2 | 3 | 4;

export interface AuthTokenResult {
  secretKey: string;
  token: {
    id: number;
    name: string;
    token: string;
    expires: string;
    userId: number;
  };
}
