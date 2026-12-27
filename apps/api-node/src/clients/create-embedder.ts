import { type Config, ConfigError } from '@/config';
import type {
  Embedder,
  EmbeddingRunSettings,
  EmbedDocumentsOptions,
  EmbedQueryOptions,
  EmbedTexts
} from '@/types/embedder';
import { EMBEDDING_TEXT_VERSION, formatDocumentText, formatQueryText } from '@/utils/format-embedding-text';

import { EMBEDDING_DIMENSIONS } from './embedding-batch';
import { embedFakeTexts, FAKE_EMBEDDING_MODEL, FAKE_RUN_SETTINGS } from './fake-embeddings';
import { createGeminiEmbeddings, GEMINI_EMBEDDING_MODEL, GEMINI_RUN_SETTINGS } from './gemini-embeddings';
import { createOllamaEmbeddings, OLLAMA_EMBEDDING_MODEL, OLLAMA_RUN_SETTINGS } from './ollama-embeddings';

type EmbedderConfig = Pick<Config, 'EMBEDDING_PROVIDER' | 'EMBEDDING_TEXT_FORMAT' | 'GEMINI_API_KEY' | 'OLLAMA_URL'>;

type Provider = {
  model: string;
  embedTexts: EmbedTexts;
  runSettings: EmbeddingRunSettings;
};

type BuildOptions = {
  provider: Provider;
  textFormat: Config['EMBEDDING_TEXT_FORMAT'];
};

const createProvider = ({ EMBEDDING_PROVIDER, GEMINI_API_KEY, OLLAMA_URL }: EmbedderConfig): Provider => {
  if (EMBEDDING_PROVIDER === 'fake') {
    return { model: FAKE_EMBEDDING_MODEL, embedTexts: embedFakeTexts, runSettings: FAKE_RUN_SETTINGS };
  }

  if (EMBEDDING_PROVIDER === 'ollama') {
    return {
      model: OLLAMA_EMBEDDING_MODEL,
      embedTexts: createOllamaEmbeddings({ baseUrl: OLLAMA_URL }),
      runSettings: OLLAMA_RUN_SETTINGS
    };
  }

  if (!GEMINI_API_KEY) {
    throw new ConfigError('Invalid configuration:\n  GEMINI_API_KEY: required when EMBEDDING_PROVIDER is gemini');
  }

  return {
    model: GEMINI_EMBEDDING_MODEL,
    embedTexts: createGeminiEmbeddings({ apiKey: GEMINI_API_KEY }),
    runSettings: GEMINI_RUN_SETTINGS
  };
};

/** Adds the text formats of documents and queries to a provider. */
export const buildEmbedder = ({ provider, textFormat }: BuildOptions): Embedder => {
  const { model, embedTexts, runSettings } = provider;

  return {
    runSettings,
    embeddingModel: `${model}/${String(EMBEDDING_DIMENSIONS)}/${textFormat}-v${String(EMBEDDING_TEXT_VERSION)}`,

    embedDocuments: ({ documents, signal }: EmbedDocumentsOptions) => {
      const texts = documents.map((document) => formatDocumentText({ document, textFormat }));

      return embedTexts({ texts, signal });
    },

    embedQuery: ({ query, signal }: EmbedQueryOptions) => {
      const texts = [formatQueryText(query)];

      return embedTexts({ texts, signal });
    }
  };
};

/** Picks the provider from the config; throws a ConfigError when its key is missing. */
export const createEmbedder = (config: EmbedderConfig) => {
  const provider = createProvider(config);

  return buildEmbedder({ provider, textFormat: config.EMBEDDING_TEXT_FORMAT });
};
