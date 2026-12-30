import { useState } from 'react';

import { addNewPiece } from './utils';

/** Text that only grows at its end: each new piece fades in, what is already on the page stays still. */
export const AppearingText = ({ text }: { text: string }) => {
  const [pieces, setPieces] = useState([text]);

  const shownText = pieces.join('');

  // State set while rendering, not in an effect: React renders again at once, so the old text is never painted.
  if (text !== shownText) {
    const nextPieces = addNewPiece({ pieces, text });

    setPieces(nextPieces);
  }

  // The keys are places: pieces are only added at the end, so a place always means the same piece.
  return (
    <>
      {pieces.map((piece, i) => (
        <span key={i} className="animate-appear">
          {piece}
        </span>
      ))}
    </>
  );
};
