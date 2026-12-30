const LINE_BREAK = /\r?\n/;
// "- item" or "* item"; an indented line is not a list here: the model never wrote one in 337 saved answers.
const BULLET_LINE = /^[-*] +(?<text>\S.*)$/;
const NUMBER_LINE = /^(?<number>\d{1,3})\. +(?<text>\S.*)$/;
// Closed on the same line and without a space inside its ends, so "2 ** 3 ** 4" stays as it is. The brackets make
// `split` keep the bold text: every second piece is bold.
const BOLD_TEXT = /\*\*([^*\s](?:[^*\n]*[^*\s])?)\*\*/;
const OUTER_LINE_BREAKS = /^\n+|\n+$/g;

export type TextPart = {
  text: string;
  isBold: boolean;
};

type TextBlock = {
  kind: 'text';
  parts: TextPart[];
};

type ListBlock = {
  kind: 'bullet' | 'number';
  /** The number of the first item, so a list goes on after a paragraph in its middle. */
  start: number;
  items: TextPart[][];
};

export type AnswerBlock = TextBlock | ListBlock;

type Line = {
  kind: AnswerBlock['kind'];
  number: number;
  text: string;
};

const parseLine = (line: string): Line => {
  const bulletText = BULLET_LINE.exec(line)?.groups?.text;

  if (bulletText) {
    return { kind: 'bullet', number: 1, text: bulletText };
  }

  const { number, text } = NUMBER_LINE.exec(line)?.groups ?? {};

  if (number && text) {
    return { kind: 'number', number: Number(number), text };
  }

  return { kind: 'text', number: 1, text: line };
};

const parseBold = (text: string): TextPart[] => {
  const pieces = text.split(BOLD_TEXT).map((piece, i) => ({ text: piece, isBold: i % 2 === 1 }));

  return pieces.filter((piece) => piece.text !== '');
};

/** Neighbour lines of one kind belong together: a paragraph with its line breaks, or a list. */
const groupLines = (lines: Line[]) => {
  const groups: Line[][] = [];

  for (const line of lines) {
    const lastGroup = groups.at(-1);

    if (lastGroup?.[0]?.kind === line.kind) {
      lastGroup.push(line);
    } else {
      groups.push([line]);
    }
  }

  return groups;
};

const createBlock = (lines: Line[]): AnswerBlock => {
  const { kind, number } = lines[0] ?? { kind: 'text', number: 1 };

  if (kind === 'text') {
    const text = lines.map((line) => line.text).join('\n');
    // The empty lines around a list; the space there comes from the styles.
    const paragraphText = text.replaceAll(OUTER_LINE_BREAKS, '');

    return { kind, parts: parseBold(paragraphText) };
  }

  return { kind, start: number, items: lines.map((line) => parseBold(line.text)) };
};

/**
 * Finds bold text and flat lists in the markdown of an answer; everything else stays the text it is.
 * It always gets the whole text so far, so it does not matter where the stream cut it: `**` that came in two pieces is
 * whole here, and a `**` without its pair is shown until the pair comes.
 */
export const parseAnswer = (text: string): AnswerBlock[] => {
  const lines = text.split(LINE_BREAK).map((line) => parseLine(line));
  const blocks = groupLines(lines).map((group) => createBlock(group));

  return blocks.filter((block) => block.kind !== 'text' || block.parts.length > 0);
};
