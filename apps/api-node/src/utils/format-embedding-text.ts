import type { Config } from '@/config';
import type { EmbeddingDocument } from '@/types/embedder';

/** Raise it when a text below changes: the version is stored with every vector, so old vectors are made again. */
export const EMBEDDING_TEXT_VERSION = 1;

type DocumentTextOptions = {
  document: EmbeddingDocument;
  textFormat: Config['EMBEDDING_TEXT_FORMAT'];
};

/*
 * gemini-embedding-2 and embeddinggemma are trained with the same prefixes, different for a document and for a query.
 * Gemini's `task_type` field does not work with gemini-embedding-2: the task is told only by the text.
 */
export const formatDocumentText = ({ document, textFormat }: DocumentTextOptions) => {
  const title = textFormat === 'heading-content' ? document.headingPath : 'none';

  return `title: ${title} | text: ${document.content}`;
};

export const formatQueryText = (query: string) => {
  return `task: search result | query: ${query}`;
};
