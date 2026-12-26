import type { Page } from './parse-page';
import { packParts, splitLongText } from './split-long-text';
import { type Section, splitSections } from './split-sections';

/**
 * The size limit of a chunk: the only place to change it (stage 7 compares 200, 400 and 800).
 * A starting point for search quality: one vector describes one topic, and the text still makes sense alone.
 */
export const CHUNK_SIZE_TOKENS = 400;
// A usual estimate for English; the exact count depends on the embedding model.
const CHARACTERS_PER_TOKEN = 4;
// A section below this part of the limit is short: it may join a short neighbour.
const SHORT_SECTION_SHARE = 0.25;
const HEADING_SEPARATOR = ' > ';
const BLOCK_SEPARATOR = '\n\n';

export type Chunk = {
  position: number;
  // "Page > Section > Subsection"
  headingPath: string;
  content: string;
};

type SectionText = {
  headings: string[];
  content: string;
  // False for a piece of a section that was cut: joined to a neighbour, it would leave its own section.
  isWhole: boolean;
};

type ChunkOptions = {
  page: Page;
  chunkSizeTokens?: number;
};

type SplitOptions = {
  section: Section;
  maxCharacters: number;
};

type ShortSectionCheck = {
  sectionText: SectionText;
  shortLength: number;
};

type JoinOptions = {
  sectionTexts: SectionText[];
  shortLength: number;
};

type Neighbours = {
  current: SectionText;
  next: SectionText;
  shortLength: number;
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

const isInside = (headings: string[], parentHeadings: string[]) => {
  return parentHeadings.every((heading, i) => headings[i] === heading);
};

/** The path two neighbours share when one is inside the other or both have the same parent; otherwise undefined. */
const findSharedHeadings = (current: string[], next: string[]) => {
  if (isInside(next, current)) {
    return current;
  }

  const parentHeadings = current.slice(0, -1);
  const isSibling = next.length === current.length && isInside(next, parentHeadings);

  return isSibling ? parentHeadings : undefined;
};

const isShortSection = ({ sectionText, shortLength }: ShortSectionCheck) => {
  return sectionText.isWhole && sectionText.content.length < shortLength;
};

/** Returns the two neighbours as one new section, or undefined when they must stay apart. */
const joinNeighbours = ({ current, next, shortLength }: Neighbours): SectionText | undefined => {
  const areBothShort =
    isShortSection({ sectionText: current, shortLength }) && isShortSection({ sectionText: next, shortLength });

  if (!areBothShort) {
    return undefined;
  }

  const headings = findSharedHeadings(current.headings, next.headings);

  if (!headings) {
    return undefined;
  }

  return { headings, content: current.content + BLOCK_SEPARATOR + next.content, isWhole: true };
};

const joinShortSections = ({ sectionTexts, shortLength }: JoinOptions) => {
  const joinedTexts: SectionText[] = [];

  for (const next of sectionTexts) {
    const current = joinedTexts.at(-1);
    const joinedText = current && joinNeighbours({ current, next, shortLength });

    if (joinedText) {
      joinedTexts.splice(-1, 1, joinedText);
    } else {
      joinedTexts.push(next);
    }
  }

  return joinedTexts;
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
