import { setTimeout as sleep } from 'node:timers/promises';

import { describe, expect, it } from 'vitest';

import { runInParallel } from './run-in-parallel';

describe('runInParallel', () => {
  it('handles every item once and never more than the limit at a time', async () => {
    const handledItems: number[] = [];
    let activeCount = 0;
    let highestCount = 0;

    const handleItem = async (item: number) => {
      activeCount += 1;
      highestCount = Math.max(highestCount, activeCount);
      await sleep(2);
      activeCount -= 1;
      handledItems.push(item);
    };

    await runInParallel({ items: [1, 2, 3, 4, 5], limit: 2, handleItem });

    expect(handledItems.toSorted()).toEqual([1, 2, 3, 4, 5]);
    expect(highestCount).toBe(2);
  });

  it('finishes the started items after a failure, starts no new ones and throws the error', async () => {
    const finishedItems: string[] = [];

    const handleItem = async (item: string) => {
      if (item === 'broken') {
        throw new Error('quota');
      }

      await sleep(5);
      finishedItems.push(item);
    };

    const run = runInParallel({ items: ['slow', 'broken', 'never'], limit: 2, handleItem });

    await expect(run).rejects.toThrow('quota');
    expect(finishedItems).toEqual(['slow']);
  });
});
