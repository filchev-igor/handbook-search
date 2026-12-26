// From the best place to cut to the worst: lines, sentences, words.
const BORDERS = [
  { pattern: /\n/, separator: '\n' },
  { pattern: /(?<=[.!?])\s+/, separator: ' ' },
  { pattern: /\s+/, separator: ' ' }
];

type PackOptions = {
  parts: string[];
  separator: string;
  maxCharacters: number;
};

type CutOptions = {
  text: string;
  border: (typeof BORDERS)[number];
  maxCharacters: number;
};

/** Joins neighbouring parts while they fit into the limit; a part above the limit stays alone. */
export const packParts = ({ parts, separator, maxCharacters }: PackOptions) => {
  const packedTexts: string[] = [];
  let currentText = '';

  for (const part of parts) {
    const joinedText = currentText ? currentText + separator + part : part;

    if (currentText && joinedText.length > maxCharacters) {
      packedTexts.push(currentText);
      currentText = part;
    } else {
      currentText = joinedText;
    }
  }

  if (currentText) {
    packedTexts.push(currentText);
  }

  return packedTexts;
};

const cutAtBorder = ({ text, border, maxCharacters }: CutOptions) => {
  if (text.length <= maxCharacters) {
    return [text];
  }

  const parts = text.split(border.pattern);

  return packParts({ parts, separator: border.separator, maxCharacters });
};

const cutByLength = (text: string, maxCharacters: number) => {
  const pieces: string[] = [];

  for (let i = 0; i < text.length; i += maxCharacters) {
    const pieceEnd = i + maxCharacters;
    const piece = text.slice(i, pieceEnd);

    pieces.push(piece);
  }

  return pieces;
};

/** Cuts a block above the limit at the best border that works; a single word above the limit is cut by characters. */
export const splitLongText = (text: string, maxCharacters: number) => {
  let pieces = [text];

  for (const border of BORDERS) {
    pieces = pieces.flatMap((piece) => cutAtBorder({ text: piece, border, maxCharacters }));
  }

  return pieces.flatMap((piece) => cutByLength(piece, maxCharacters)).filter((piece) => piece.trim());
};
