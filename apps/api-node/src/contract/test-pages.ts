// The pages both backends read during the contract test, and what a search or an answer must find in them.
import { eq } from 'drizzle-orm';

import { EMBEDDING_DIMENSIONS } from '@/clients/embedding-batch';
import type { DatabaseConnection } from '@/db/client';
import { saveDocument } from '@/db/document-store';
import { saveChunkVectors } from '@/db/embedding-store';
import { chunks, documents } from '@/db/schema';

// The fake embedder puts the topic "on call" on this axis of the vector (fake-embeddings.ts).
const ON_CALL_AXIS = 1;
const OTHER_AXIS = 5;
const DEGREES_IN_HALF_TURN = 180;
// PostgreSQL keeps a number of a vector in 4 bytes, so a score is exact to about 7 digits.
const SCORE_DIGITS = 6;

/** The distance in degrees from a question about "on call"; every part has its own, so the order is never a tie. */
const PAGES = [
  {
    title: 'On-Call Guide',
    url: 'https://example.com/on-call/',
    parts: [
      { degrees: 0, content: 'The manager is on call.\n\n- "Quotes", <b>tags</b> & a/slash' },
      { degrees: 30, content: 'Ünïcödé and an emoji 😀.' }
    ]
  },
  {
    title: 'Weekend / Holidays',
    url: 'https://example.com/weekend/?a=1&b=2',
    parts: [
      { degrees: 10, content: 'At the weekend.' },
      { degrees: 20, content: 'On a holiday.' }
    ]
  },
  // Its score is 0.643: a search shows it, but it is below the threshold of an answer (0.65).
  { title: 'Far Page', url: 'https://example.com/far/', parts: [{ degrees: 50, content: 'Something else.' }] }
];

export const ANSWER_SOURCES = PAGES.slice(0, 2).map(({ title, url }) => ({ title, url }));

type Database = DatabaseConnection['database'];

type LoadOptions = {
  database: Database;
  embeddingModel: string;
};

const calculateRadians = (degrees: number) => {
  return (degrees * Math.PI) / DEGREES_IN_HALF_TURN;
};

const createVector = (degrees: number) => {
  const radians = calculateRadians(degrees);
  const numbersByAxis = new Map([
    [ON_CALL_AXIS, Math.cos(radians)],
    [OTHER_AXIS, Math.sin(radians)]
  ]);

  return Array.from({ length: EMBEDDING_DIMENSIONS }, (_value, i) => numbersByAxis.get(i) ?? 0);
};

/** What a search for "on call" must give, the best part first. The matchers of Vitest are made only inside a test. */
export const createExpectedResults = (createScoreMatcher: (score: number, digits: number) => unknown) => {
  const parts = PAGES.flatMap(({ title, url, parts: pageParts }) => {
    return pageParts.map((part) => ({ title, url, ...part }));
  });
  const sortedParts = parts.toSorted((first, second) => first.degrees - second.degrees);

  const createResult = ({ title, url, content, degrees }: (typeof parts)[number]) => {
    const radians = calculateRadians(degrees);
    const score = Math.cos(radians);

    return { title, url, headingPath: title, content, score: createScoreMatcher(score, SCORE_DIGITS) };
  };

  return sortedParts.map((part) => createResult(part));
};

export const removePages = async (database: Database) => {
  await database.delete(documents);
};

export const loadPages = async ({ database, embeddingModel }: LoadOptions) => {
  // Pages left by a run that was killed.
  await removePages(database);

  for (const { title, url, parts } of PAGES) {
    const document = { sourcePath: `${title}.md`, url, title, contentHash: 'hash' };
    const pageChunks = parts.map((part, position) => ({ position, headingPath: title, content: part.content }));

    await saveDocument({ database, document, pageChunks });

    const rows = await database
      .select({ id: chunks.id, position: chunks.position })
      .from(chunks)
      .innerJoin(documents, eq(chunks.documentId, documents.id))
      .where(eq(documents.title, title));
    const vectors = parts.map((part) => createVector(part.degrees));
    const chunkVectors = rows.map(({ id, position }) => ({ chunkId: id, vector: vectors[position] ?? [] }));

    await saveChunkVectors({ database, embeddingModel, chunkVectors });
  }
};
