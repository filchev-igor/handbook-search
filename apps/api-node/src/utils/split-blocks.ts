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
const splitSegments = (markdown: string) => {
  const segments: Segment[] = [];
  let currentLines: string[] = [];
  let openFence = '';
  let isInComment = false;

  const closeSegment = (isCode: boolean) => {
    segments.push({ isCode, text: currentLines.join('\n') });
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
  closeSegment(openFence !== '');

  return segments;
};

const cleanProse = (text: string) => {
  return text.replace(COMMENT_PATTERN, '').replace(TEXT_SHORTCODE_PATTERN, '$1').replace(SHORTCODE_PATTERN, '');
};

const splitProse = (text: string) => {
  const blocks: Block[] = [];
  let currentLines: string[] = [];

  const closeBlock = () => {
    const blockText = currentLines.join('\n').trimEnd();

    if (blockText.trim()) {
      blocks.push({ headingLevel: 0, text: blockText });
    }

    currentLines = [];
  };

  for (const line of text.split('\n')) {
    const headingMarks = HEADING_PATTERN.exec(line)?.[1];

    if (headingMarks) {
      closeBlock();
      blocks.push({ headingLevel: headingMarks.length, text: line.trim() });
    } else if (line.trim() && !DIVIDER_PATTERN.test(line)) {
      currentLines.push(line);
    } else {
      closeBlock();
    }
  }

  closeBlock();

  return blocks;
};

/** Splits markdown into headings, paragraphs (also lists and tables) and whole code blocks, without site markup. */
export const splitBlocks = (markdown: string) => {
  return splitSegments(markdown).flatMap((segment) => {
    if (segment.isCode) {
      return [{ headingLevel: 0, text: segment.text }];
    }

    return splitProse(cleanProse(segment.text));
  });
};
