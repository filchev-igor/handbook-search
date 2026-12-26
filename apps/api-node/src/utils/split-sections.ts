import type { Page } from './parse-page';
import { splitBlocks } from './split-blocks';

export type Section = {
  // The page title and every open heading above the text.
  headings: string[];
  // The section's own heading line as written; empty for the text before the first heading.
  heading: string;
  blocks: string[];
};

type OpenHeading = {
  level: number;
  text: string;
};

/** `### **Weekly [sync](/sync)** {#sync}` → `Weekly sync` */
const readHeadingText = (headingLine: string) => {
  return headingLine
    .replace(/^#+\s+/, '')
    .replace(/\s*\{#[^}]*\}\s*$/, '')
    .replace(/\s+#+\s*$/, '')
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replaceAll(/\*\*|`/g, '')
    .trim();
};

/** Groups the blocks of a page under their headings; a section without text of its own is left out. */
export const splitSections = ({ title, body }: Page) => {
  const sections: Section[] = [];
  let openHeadings: OpenHeading[] = [];
  let currentHeading = '';
  let currentBlocks: string[] = [];

  const closeSection = () => {
    // A heading without text of its own is not lost: it stays in the path of its subsections.
    if (currentBlocks.length > 0) {
      const headings = [title, ...openHeadings.map((heading) => heading.text)];

      sections.push({ headings, heading: currentHeading, blocks: currentBlocks });
    }

    currentBlocks = [];
  };

  for (const block of splitBlocks(body)) {
    if (block.headingLevel === 0) {
      currentBlocks.push(block.text);
      continue;
    }

    closeSection();

    const headingText = readHeadingText(block.text);
    const isPageTitle = block.headingLevel === 1 && headingText === title;

    currentHeading = block.text;
    openHeadings = openHeadings.filter((heading) => heading.level < block.headingLevel);

    if (!isPageTitle) {
      openHeadings.push({ level: block.headingLevel, text: headingText });
    }
  }

  closeSection();

  return sections;
};
