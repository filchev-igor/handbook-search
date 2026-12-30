import { useState } from 'react';

/** Text that only grows at its end: each new piece fades in, what is already on the page stays still. */
export const AppearingText = ({ text }: { text: string }) => {
  const [pieces, setPieces] = useState([text]);

  const shownText = pieces.join('');

  // State set while rendering, not in an effect: React renders again at once, so the old text is never painted.
  if (text !== shownText) {
    // Not a continuation when a pair of ** closed: "a **b" became "a " and a bold "b".
    const nextPieces = text.startsWith(shownText) ? [...pieces, text.slice(shownText.length)] : [text];

    setPieces(nextPieces);
  }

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
