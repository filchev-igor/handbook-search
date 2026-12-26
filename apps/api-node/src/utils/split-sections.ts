import type { Page } from './parse-page';
import { splitBlocks } from './split-blocks';

export type Section = {
  // The page title and every open heading above the text.
  headings: string[];
  // The section's own heading line as written; empty for the text before the first heading.
  heading: string;
  blocks: string[];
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
  let currentSection: Section = { headings: [title], heading: '', blocks: [] };
  let openHeadings: { level: number; text: string }[] = [];
  const sections = [currentSection];

  for (const block of splitBlocks(body)) {
    if (block.headingLevel === 0) {
      currentSection.blocks.push(block.text);
      continue;
    }

    const headingText = readHeadingText(block.text);
    const isPageTitle = block.headingLevel === 1 && headingText === title;

    openHeadings = openHeadings.filter((heading) => heading.level < block.headingLevel);

    if (!isPageTitle) {
      openHeadings.push({ level: block.headingLevel, text: headingText });
    }

    const headings = [title, ...openHeadings.map((heading) => heading.text)];

    currentSection = { headings, heading: block.text, blocks: [] };
    sections.push(currentSection);
  }

  // A heading without text of its own is not lost: it stays in the path of its subsections.
  return sections.filter((section) => section.blocks.length > 0);
};
