import { decodeEntities } from './decode-entities';

// A fence may start inside a list item or a quote: `- ```bash`. An info string with a backtick is inline code.
const FENCE_START_PATTERN = /^[\s>]*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}(?=[^`]*$)|~{3,})/;
const HEADING_PATTERN = /^ {0,3}(#{1,6})[ \t]+(.+)$/;
// A line such as `---` between paragraphs.
const DIVIDER_PATTERN = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
// Hugo shortcodes with text that a reader sees: the name of a person or a label, the title of an alert.
const TEXT_SHORTCODE_PATTERN =
  /\{\{[<%]\s*(?:member-by-[\w-]+\s+|(?:label|alert)\s(?:[^}]*?\s)?(?:title|name)=)"([^"]*)"[^}]*\}\}/g;
const SHORTCODE_PATTERN = /\{\{[<%][\s\S]*?[%>]\}\}/g;

type Segment = {
  isCode: boolean;
  text: string;
};

export type Block = {
  // 1-6 for a heading, 0 for any other block.
  headingLevel: number;
  text: string;
};

const isFenceEnd = (line: string, fence: string) => {
  const trimmedLine = line.replace(/^[\s>]+/, '').trimEnd();
  const isSameCharacter = trimmedLine === fence.charAt(0).repeat(trimmedLine.length);

  return isSameCharacter && trimmedLine.length >= fence.length;
};

/** Separates fenced code from the rest, so `# comment` in a shell script is never read as a heading. */
export const splitSegments = (markdown: string) => {
  const segments: Segment[] = [];
  let currentLines: string[] = [];
  let openFence = '';
  let isInComment = false;

  const closeSegment = (isCode: boolean) => {
    const text = currentLines.join('\n');

    segments.push({ isCode, text });
    currentLines = [];
  };

  for (const line of markdown.split('\n')) {
    if (openFence) {
      currentLines.push(line);

      if (isFenceEnd(line, openFence)) {
        closeSegment(true);
        openFence = '';
      }

      continue;
    }

    // A fence inside an HTML comment is part of the comment, which is removed as a whole.
    const isInsideComment = isInComment;
    const commentStart = line.lastIndexOf('<!--');
    const commentEnd = line.lastIndexOf('-->');

    if (commentStart !== commentEnd) {
      isInComment = commentStart > commentEnd;
    }

    if (isInsideComment) {
      currentLines.push(line);
      continue;
    }

    const fence = FENCE_START_PATTERN.exec(line)?.[1];

    if (fence) {
      closeSegment(false);
      openFence = fence;
    }

    currentLines.push(line);
  }

  // As in CommonMark, a fence that is never closed runs to the end of the page.
  const isFenceOpen = openFence !== '';

  closeSegment(isFenceOpen);

  return segments;
};

const cleanProse = (text: string) => {
  return text.replace(COMMENT_PATTERN, '').replace(TEXT_SHORTCODE_PATTERN, '$1').replace(SHORTCODE_PATTERN, '');
};

// Entities are decoded after the split: `&#35; text` is a paragraph that shows "# text", not a heading.
const splitProse = (text: string) => {
  const blocks: Block[] = [];
  let currentLines: string[] = [];

  const closeBlock = () => {
    const sourceText = currentLines.join('\n');
    const blockText = decodeEntities(sourceText);

    if (blockText.trim()) {
      const trimmedText = blockText.trimEnd();

      blocks.push({ headingLevel: 0, text: trimmedText });
    }

    currentLines = [];
  };

  for (const line of text.split('\n')) {
    const headingMarks = HEADING_PATTERN.exec(line)?.[1];

    if (headingMarks) {
      const headingLine = decodeEntities(line).trim();

      closeBlock();
      blocks.push({ headingLevel: headingMarks.length, text: headingLine });
    } else if (line.trim() && !DIVIDER_PATTERN.test(line)) {
      currentLines.push(line);
    } else {
      closeBlock();
    }
  }

  closeBlock();

  return blocks;
};

const splitSegment = ({ isCode, text }: Segment): Block[] => {
  if (isCode) {
    return [{ headingLevel: 0, text }];
  }

  const cleanedText = cleanProse(text);

  return splitProse(cleanedText);
};

/** Splits markdown into headings, paragraphs (also lists and tables) and whole code blocks, without site markup. */
export const splitBlocks = (markdown: string) => {
  return splitSegments(markdown).flatMap((segment) => splitSegment(segment));
};
