import { and, eq, gt, lte, sql } from 'drizzle-orm';
import { z } from 'zod';

import type { AnswerCache } from '@/types/answer-cache';

import type { Database } from './document-store';
import { answerCache } from './schema';

const sourcesSchema = z.array(z.object({ title: z.string(), url: z.string() }));

type CacheOptions = {
  database: Database;
  ttlSeconds: number;
};

/** The time comes from PostgreSQL in every query, so api-node and Laravel go by one clock. */
export const createAnswerCache = ({ database, ttlSeconds }: CacheOptions): AnswerCache => {
  const find: AnswerCache['find'] = async (cacheKey) => {
    const [row] = await database
      .select({ text: answerCache.answer, isCovered: answerCache.isCovered, sources: answerCache.sources })
      .from(answerCache)
      .where(and(eq(answerCache.cacheKey, cacheKey), gt(answerCache.expiresAt, sql`now()`)));

    if (!row) {
      return null;
    }

    // Laravel may have written the row, so it is checked like any text from outside.
    return { ...row, sources: sourcesSchema.parse(row.sources) };
  };

  const save: AnswerCache['save'] = async ({ cacheKey, answer }) => {
    const { text, isCovered, sources } = answer;
    const expiresAt = sql`now() + make_interval(secs => ${ttlSeconds})`;
    const fields = { answer: text, isCovered, sources, expiresAt };

    // The cleanup goes with a write: no separate job, and the table cannot grow without one.
    await database.delete(answerCache).where(lte(answerCache.expiresAt, sql`now()`));
    await database
      .insert(answerCache)
      .values({ cacheKey, ...fields })
      // Two people asked the same at the same time: the later answer stays.
      .onConflictDoUpdate({ target: answerCache.cacheKey, set: fields });
  };

  return { find, save };
};
