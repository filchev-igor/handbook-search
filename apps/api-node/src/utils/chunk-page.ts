import { BLOCK_SEPARATOR, joinShortSections, type SectionText } from './join-short-sections';
import type { Page } from './parse-page';
import { packParts, splitLongText } from './split-long-text';
import { type Section, splitSections } from './split-sections';

/**
 * The size limit of a chunk: the only place to change it (stage 7 compares 200, 400 and 800).
 * A starting point for search quality: one vector describes one topic, and the text still makes sense alone.
 */
export const CHUNK_SIZE_TOKENS = 400;
// Raise it when the rules of cleaning or splitting change: every page then gets new chunks on the next ingest.
export const CHUNKING_VERSION = 2;
// A usual estimate for English; the exact count depends on the embedding model.
const CHARACTERS_PER_TOKEN = 4;
// A section below this part of the limit is short: it may join a short neighbour.
const SHORT_SECTION_SHARE = 0.25;
const HEADING_SEPARATOR = ' > ';

export type Chunk = {
  position: number;
  // "Page > Section > Subsection"
  headingPath: string;
  content: string;
};

type ChunkOptions = {
  page: Page;
  chunkSizeTokens?: number;
};

type SplitOptions = {
  section: Section;
  maxCharacters: number;
};

type ChunkSource = {
  sectionText: SectionText;
  position: number;
};

/** Cuts the blocks above the limit and keeps the heading with the first text, so it never becomes a chunk alone. */
const splitSectionParts = ({ section, maxCharacters }: SplitOptions) => {
  const { heading, blocks } = section;
  const [firstBlock = '', ...otherBlocks] = blocks;
  const headingPrefix = heading ? heading + BLOCK_SEPARATOR : '';
  const firstBlockLimit = maxCharacters - headingPrefix.length;

  const [firstPiece = '', ...firstBlockRest] = splitLongText(firstBlock, firstBlockLimit);
  const otherPieces = otherBlocks.flatMap((block) => splitLongText(block, maxCharacters));

  return [headingPrefix + firstPiece, ...firstBlockRest, ...otherPieces];
};

const splitSectionText = ({ section, maxCharacters }: SplitOptions): SectionText[] => {
  const parts = splitSectionParts({ section, maxCharacters });
  const contents = packParts({ parts, separator: BLOCK_SEPARATOR, maxCharacters });
  const isWhole = contents.length === 1;

  return contents.map((content) => ({ headings: section.headings, content, isWhole }));
};

const createChunk = ({ sectionText, position }: ChunkSource): Chunk => {
  const headingPath = sectionText.headings.join(HEADING_SEPARATOR);

  return { position, headingPath, content: sectionText.content };
};

/**
 * Splits a page by its headings. A long section is cut between paragraphs (a code block or a table only when it is
 * above the limit by itself); short neighbours of one parent are joined. Chunks do not overlap.
 */
export const chunkPage = ({ page, chunkSizeTokens = CHUNK_SIZE_TOKENS }: ChunkOptions) => {
  const maxCharacters = chunkSizeTokens * CHARACTERS_PER_TOKEN;
  const shortLength = maxCharacters * SHORT_SECTION_SHARE;

  const sectionTexts = splitSections(page).flatMap((section) => splitSectionText({ section, maxCharacters }));
  const joinedTexts = joinShortSections({ sectionTexts, shortLength });

  return joinedTexts.map((sectionText, position) => createChunk({ sectionText, position }));
};
