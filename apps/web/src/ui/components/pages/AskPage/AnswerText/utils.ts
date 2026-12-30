import type { AnswerBlock, TextPart } from './types';

const LINE_BREAK = /\r?\n/;
// "- item" or "* item"; an indented line is not a list here: the model never wrote one in 337 saved answers.
const BULLET_LINE = /^[-*] +(?<text>\S.*)$/;
const NUMBER_LINE = /^(?<number>\d{1,3})\. +(?<text>\S.*)$/;
// Closed on the same line and without a space inside its ends, so "2 ** 3 ** 4" stays as it is.
const BOLD_TEXT = /\*\*([^*\s](?:[^*\n]*[^*\s])?)\*\*/;
const OUTER_LINE_BREAKS = /^\n+|\n+$/g;
const FIRST_NUMBER = 1;

type Line = {
  kind: AnswerBlock['kind'];
  number: number;
  text: string;
};

type PiecesOptions = {
  pieces: string[];
  text: string;
};

const EMPTY_TEXT_LINE: Line = { kind: 'text', number: FIRST_NUMBER, text: '' };

const parseLine = (line: string): Line => {
  const bulletText = BULLET_LINE.exec(line)?.groups?.text;

  if (bulletText) {
    return { kind: 'bullet', number: FIRST_NUMBER, text: bulletText };
  }

  const { number, text } = NUMBER_LINE.exec(line)?.groups ?? {};

  if (number && text) {
    const listNumber = Number(number);

    return { kind: 'number', number: listNumber, text };
  }

  return { kind: 'text', number: FIRST_NUMBER, text: line };
};

const createTextPart = (piece: string, position: number): TextPart => {
  // The brackets in BOLD_TEXT make `split` keep the bold text, so the pieces go in turn: plain, bold, plain...
  // Example: "a **b** c" → ["a ", "b", " c"], and "b" has the place 1.
  const isBold = position % 2 === 1;

  return { text: piece, isBold };
};

const parseBold = (text: string): TextPart[] => {
  const parts = text.split(BOLD_TEXT).map((piece, i) => createTextPart(piece, i));

  return parts.filter((part) => part.text !== '');
};

/** Puts the line into the last group when the kind is the same, or starts a new group; returns new arrays. */
const addLine = (groups: Line[][], line: Line): Line[][] => {
  const lastGroup = groups.at(-1);
  const isSameKind = lastGroup?.[0]?.kind === line.kind;

  if (lastGroup && isSameKind) {
    const longerGroup = [...lastGroup, line];

    return [...groups.slice(0, -1), longerGroup];
  }

  return [...groups, [line]];
};

/** Neighbour lines of one kind belong together: a paragraph with its line breaks, or a list. */
const groupLines = (lines: Line[]) => {
  return lines.reduce<Line[][]>(addLine, []);
};

const createTextBlock = (lines: Line[]): AnswerBlock => {
  const text = lines.map((line) => line.text).join('\n');
  // The empty lines around a list; the space there comes from the styles.
  const paragraphText = text.replaceAll(OUTER_LINE_BREAKS, '');
  const parts = parseBold(paragraphText);

  return { kind: 'text', parts };
};

const createBlock = (lines: Line[]): AnswerBlock => {
  const firstLine = lines[0] ?? EMPTY_TEXT_LINE;

  if (firstLine.kind === 'text') {
    return createTextBlock(lines);
  }

  const items = lines.map((line) => parseBold(line.text));

  return { kind: firstLine.kind, start: firstLine.number, items };
};

/** A list always has items; a paragraph made only of line breaks has no parts and is not shown. */
const hasText = (block: AnswerBlock) => {
  if (block.kind === 'text') {
    return block.parts.length > 0;
  }

  return true;
};

/** Splits a grown text into the pieces already shown and the new one; another text becomes one piece. */
export const addNewPiece = ({ pieces, text }: PiecesOptions): string[] => {
  const shownText = pieces.join('');

  // Not a continuation when a pair of ** closed: "a **b" became "a " and a bold "b".
  if (!text.startsWith(shownText)) {
    return [text];
  }

  const newPiece = text.slice(shownText.length);

  return [...pieces, newPiece];
};

/**
 * Finds bold text and flat lists in the markdown of an answer; everything else stays the text it is.
 * It always gets the whole text so far, so it does not matter where the stream cut it: `**` that came in two pieces is
 * whole here, and a `**` without its pair is shown until the pair comes.
 */
export const parseAnswer = (text: string): AnswerBlock[] => {
  const lines = text.split(LINE_BREAK).map((line) => parseLine(line));
  const groups = groupLines(lines);
  const blocks = groups.map((group) => createBlock(group));

  return blocks.filter((block) => hasText(block));
};

const joinParts = (parts: TextPart[]) => {
  return parts.map((part) => part.text).join('');
};

const getBlockText = (block: AnswerBlock) => {
  if (block.kind === 'text') {
    return joinParts(block.parts);
  }

  return block.items.map((item) => joinParts(item)).join('\n');
};

/** The words of the answer as the page shows them, for the clipboard: no `**`, no marks or numbers of lists. */
export const getPlainText = (text: string) => {
  const blocks = parseAnswer(text);

  return blocks.map((block) => getBlockText(block)).join('\n\n');
};
