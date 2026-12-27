// For the end-to-end tests: vectors by a topic word, the same every time, without a network.
import type { EmbeddingRunSettings, EmbedTexts, EmbedTextsOptions } from '@/types/embedder';

import { EMBEDDING_DIMENSIONS } from './embedding-batch';

export const FAKE_EMBEDDING_MODEL = 'fake-embedding';
export const FAKE_RUN_SETTINGS: EmbeddingRunSettings = { batchSize: 100, pace: null, usdPerMillionTokens: 0 };

const TOPICS = ['on call', 'expense'];

/**
 * One number is 1 and the rest are 0: the first position for a text without a topic, then one position per topic.
 * So the similarity of two texts is exactly 1 (the same topic) or 0 (different ones).
 */
const createVector = (text: string) => {
  const lowerCaseText = text.toLowerCase();
  // `findIndex` gives -1 for a text without a topic, so + 1 makes it position 0.
  const topicPosition = TOPICS.findIndex((topic) => lowerCaseText.includes(topic)) + 1;

  return Array.from({ length: EMBEDDING_DIMENSIONS }, (_value, i) => (i === topicPosition ? 1 : 0));
};

export const embedFakeTexts: EmbedTexts = ({ texts }: EmbedTextsOptions) => {
  const vectors = texts.map((text) => createVector(text));

  return Promise.resolve({ vectors, inputTokens: 0 });
};
