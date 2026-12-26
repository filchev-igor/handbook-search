type PackOptions = {
  parts: string[];
  separator: string;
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

const cutByLength = (text: string, maxCharacters: number) => {
  const pieces: string[] = [];

  for (let i = 0; i < text.length; i += maxCharacters) {
    pieces.push(text.slice(i, i + maxCharacters));
  }

  return pieces;
};

/** Cuts a block above the limit at the best border that works: lines, then sentences, then words, then characters. */
export const splitLongText = (text: string, maxCharacters: number): string[] => {
  const borders = [
    { pattern: /\n/, separator: '\n' },
    { pattern: /(?<=[.!?])\s+/, separator: ' ' },
    { pattern: /\s+/, separator: ' ' }
  ];
  let pieces = [text];

  for (const { pattern, separator } of borders) {
    pieces = pieces.flatMap((piece) => {
      if (piece.length <= maxCharacters) {
        return [piece];
      }

      return packParts({ parts: piece.split(pattern), separator, maxCharacters });
    });
  }

  return pieces.flatMap((piece) => cutByLength(piece, maxCharacters)).filter((piece) => piece.trim());
};
