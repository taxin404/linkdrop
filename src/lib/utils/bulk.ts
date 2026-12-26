import { getErrorMessage } from '@/lib/api/errors';

export interface BulkFailure {
  id: number;
  error: string;
}

export interface BulkOutcome {
  succeeded: number[];
  failed: BulkFailure[];
}

/**
 * Runs an operation for each id with a small concurrency cap so individual
 * requests stay responsive and partial failures are tracked per item.
 */
export async function runBulkOperation(
  ids: number[],
  concurrency: number,
  operation: (id: number) => Promise<void>,
  onProgress?: (completed: number, total: number) => void,
): Promise<BulkOutcome> {
  const succeeded: number[] = [];
  const failed: BulkFailure[] = [];
  if (ids.length === 0) return { succeeded, failed };

  let nextIndex = 0;
  let completed = 0;
  const workerCount = Math.max(1, Math.min(concurrency, ids.length));
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < ids.length) {
      const index = nextIndex++;
      const id = ids[index]!;
      try {
        await operation(id);
        succeeded.push(id);
      } catch (error) {
        failed.push({ id, error: getErrorMessage(error) });
      } finally {
        completed++;
        onProgress?.(completed, ids.length);
      }
    }
  });
  await Promise.all(workers);
  succeeded.sort((a, b) => a - b);
  failed.sort((a, b) => a.id - b.id);
  return { succeeded, failed };
}

export function bulkResultMessage(label: string, outcome: BulkOutcome): string {
  const total = outcome.succeeded.length + outcome.failed.length;
  const lower = label.toLowerCase();
  const verb =
    (
      {
        updated: 'update',
        deleted: 'delete',
        moved: 'move',
        tagged: 'tag',
        favourited: 'favourite',
        pinned: 'pin',
      } as Record<string, string>
    )[lower] ?? lower;
  if (total === 0) return 'Nothing to update.';
  if (outcome.failed.length === 0) {
    return `${label} ${outcome.succeeded.length} ${
      outcome.succeeded.length === 1 ? 'bookmark' : 'bookmarks'
    }.`;
  }
  if (outcome.succeeded.length === 0) {
    return `Could not ${verb} ${outcome.failed.length} ${
      outcome.failed.length === 1 ? 'bookmark' : 'bookmarks'
    }.`;
  }
  return `${label} ${outcome.succeeded.length} of ${total} bookmarks. ${outcome.failed.length} failed.`;
}
