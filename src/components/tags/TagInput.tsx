import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Tag } from '@/types';
import { cleanTagNames } from '@/lib/utils/links';
import { cn } from '@/lib/utils/cn';

export function TagInput({
  value,
  onChange,
  suggestions,
  placeholder = 'Add tags…',
  id,
  autoFocus,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions: Array<Pick<Tag, 'id' | 'name'> & { _count?: { links: number } }>;
  placeholder?: string;
  id?: string;
  autoFocus?: boolean;
}) {
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!focused) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setFocused(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [focused]);

  const selectedLower = useMemo(
    () => new Set(value.map((t) => t.toLowerCase())),
    [value],
  );

  const matches = useMemo(() => {
    const query = input.trim().toLowerCase();
    return suggestions
      .filter((t) => !selectedLower.has(t.name.toLowerCase()))
      .filter((t) => !query || t.name.toLowerCase().includes(query))
      .slice(0, 6);
  }, [suggestions, input, selectedLower]);

  const addTag = (raw: string) => {
    const cleaned = cleanTagNames([raw]);
    const tag = cleaned[0];
    if (!tag) return;
    if (tag.length > 50) return;
    if (selectedLower.has(tag.toLowerCase())) {
      setInput('');
      return;
    }
    onChange([...value, tag]);
    setInput('');
  };

  const removeTag = (name: string) => {
    onChange(value.filter((t) => t !== name));
  };

  return (
    <div ref={rootRef} className="relative">
      <div
        className={cn(
          'flex min-h-9 w-full flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-raised px-2 py-1.5 transition-colors focus-within:ring-2 focus-within:ring-brand-500/50',
        )}
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex max-w-full items-center gap-1 rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
          >
            <span className="truncate">{tag}</span>
            <button
              type="button"
              aria-label={`Remove tag ${tag}`}
              onClick={(event) => {
                event.stopPropagation();
                removeTag(tag);
              }}
              className="rounded p-0.5 hover:bg-brand-100 dark:hover:bg-brand-500/25"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={input}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',' || event.key === 'Tab') {
              if (!input.trim()) return;
              event.preventDefault();
              addTag(input);
            } else if (event.key === 'Backspace' && !input && value.length > 0) {
              removeTag(value[value.length - 1]!);
            } else if (event.key === 'Escape') {
              setFocused(false);
            }
          }}
          placeholder={value.length === 0 ? placeholder : ''}
          className="h-6 min-w-[80px] flex-1 bg-transparent px-1 text-xs text-ink outline-none placeholder:text-ink-faint"
          maxLength={50}
        />
      </div>
      {focused && (matches.length > 0 || input.trim()) ? (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-40 overflow-y-auto rounded-xl border border-line bg-surface-raised p-1 shadow-pop">
          {matches.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                addTag(tag.name);
                inputRef.current?.focus();
              }}
              className="menu-item justify-between"
            >
              <span className="truncate">{tag.name}</span>
              {tag._count?.links != null ? (
                <span className="text-[10px] text-ink-faint">{tag._count.links}</span>
              ) : null}
            </button>
          ))}
          {input.trim() &&
          !suggestions.some((t) => t.name.toLowerCase() === input.trim().toLowerCase()) ? (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                addTag(input);
                inputRef.current?.focus();
              }}
              className="menu-item text-brand-700 dark:text-brand-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Add “{input.trim()}”
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
