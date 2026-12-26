export const BLOCK_SEPARATOR = '\n\n';

export type SectionText = {
  headings: string[];
  content: string;
  // False for a piece of a section that was cut: joined to a neighbour, it would leave its own section.
  isWhole: boolean;
};

type ShortSectionCheck = {
  sectionText: SectionText;
  shortLength: number;
};

type Neighbours = {
  current: SectionText;
  next: SectionText;
  shortLength: number;
};

type JoinOptions = {
  sectionTexts: SectionText[];
  shortLength: number;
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

/** Joins short neighbours of one parent, so a two-line section does not become a chunk without context. */
export const joinShortSections = ({ sectionTexts, shortLength }: JoinOptions) => {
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
