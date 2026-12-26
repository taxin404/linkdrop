import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils/cn';

interface PanelPosition {
  top: number;
  left: number;
  maxHeight: number;
}

export function Dropdown({
  trigger,
  children,
  align = 'right',
  className,
  panelClassName,
  ariaLabel,
  disabled,
}: {
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
  panelClassName?: string;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PanelPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    const panel = panelRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const panelWidth = panel?.offsetWidth ?? 192;
    const panelHeight = panel?.scrollHeight ?? 240;
    const gap = 4;
    const margin = 8;

    let left =
      align === 'right' ? rect.right - panelWidth : rect.left;
    left = Math.max(margin, Math.min(left, viewportWidth - panelWidth - margin));

    const spaceBelow = viewportHeight - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const openAbove = panelHeight > spaceBelow && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, openAbove ? spaceAbove : spaceBelow);
    const top = openAbove
      ? Math.max(margin, rect.top - gap - Math.min(panelHeight, maxHeight))
      : rect.bottom + gap;

    setPosition({ top, left, maxHeight });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    updatePosition();
    // A second pass after the panel renders lets us measure its real height.
    const frame = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(frame);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    const onViewportChange = () => updatePosition();
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, updatePosition]);

  return (
    <div ref={rootRef} className={cn('relative inline-block', className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          setOpen((v) => !v);
        }}
        className="focus-ring inline-flex h-full w-full items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink disabled:opacity-50"
      >
        {trigger}
      </button>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              role="menu"
              style={{
                position: 'fixed',
                top: position?.top ?? -9999,
                left: position?.left ?? -9999,
                maxHeight: position?.maxHeight,
                visibility: position ? 'visible' : 'hidden',
              }}
              className={cn(
                'z-40 min-w-[168px] overflow-y-auto rounded-xl border border-line bg-surface-raised p-1 shadow-pop animate-fade-in',
                panelClassName,
              )}
              onClick={(event) => event.stopPropagation()}
            >
              {children(() => setOpen(false))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
