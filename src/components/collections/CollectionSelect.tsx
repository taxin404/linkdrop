import { useMemo } from 'react';
import type { Collection } from '@/types';
import { buildCollectionTree, flattenCollectionTree } from '@/lib/utils/links';
import { Select } from '@/components/ui/Input';

export function CollectionSelect({
  collections,
  value,
  onChange,
  allowNone = false,
  noneLabel = 'No collection',
  id,
  ariaLabel,
  ownedOnly = false,
  ownerId,
  excludeIds,
  disabled,
  className,
}: {
  collections: Collection[];
  value: number | null;
  onChange: (id: number | null) => void;
  allowNone?: boolean;
  noneLabel?: string;
  id?: string;
  ariaLabel?: string;
  ownedOnly?: boolean;
  ownerId?: number | null;
  excludeIds?: Set<number>;
  disabled?: boolean;
  className?: string;
}) {
  const options = useMemo(() => {
    const filtered = collections.filter((c) => {
      if (ownedOnly && ownerId != null && c.ownerId !== ownerId) return false;
      if (excludeIds?.has(c.id)) return false;
      return true;
    });
    return flattenCollectionTree(buildCollectionTree(filtered));
  }, [collections, ownedOnly, ownerId, excludeIds]);

  return (
    <Select
      id={id}
      aria-label={ariaLabel}
      className={className}
      value={value == null ? '' : String(value)}
      disabled={disabled}
      onChange={(event) => {
        const raw = event.target.value;
        onChange(raw === '' ? null : Number(raw));
      }}
    >
      {allowNone ? <option value="">{noneLabel}</option> : null}
      {options.map(({ collection, depth }) => (
        <option key={collection.id} value={collection.id}>
          {depth > 0 ? `${'— '.repeat(depth)}` : ''}
          {collection.name}
        </option>
      ))}
    </Select>
  );
}
