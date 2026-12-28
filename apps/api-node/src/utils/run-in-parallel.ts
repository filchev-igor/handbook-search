type ParallelOptions<Item> = {
  items: Item[];
  /** How many items, at most, are in work at the same time. */
  limit: number;
  handleItem: (item: Item) => Promise<void>;
};

/**
 * Handles the items several at a time. After a failure no new item starts, but the started ones are finished before the
 * error is thrown: they may be paid calls whose results must still be saved.
 */
export const runInParallel = async <Item>({ items, limit, handleItem }: ParallelOptions<Item>) => {
  // One iterator for all workers, so each item is taken once.
  const queue = items.values();
  let hasFailed = false;

  const runWorker = async () => {
    for (const item of queue) {
      if (hasFailed) {
        return;
      }

      try {
        await handleItem(item);
      } catch (error) {
        hasFailed = true;

        throw error;
      }
    }
  };

  const workers = Array.from({ length: limit }, () => runWorker());
  const outcomes = await Promise.allSettled(workers);
  const failure = outcomes.find((outcome) => outcome.status === 'rejected');

  if (failure) {
    throw failure.reason;
  }
};
