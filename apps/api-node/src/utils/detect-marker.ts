// A model may decorate the marker: **NOT_COVERED** or `NOT_COVERED`.
const LEADING_DECORATION = /^[\s*`"']+/;

type MarkerCheck = {
  /** The beginning of the answer, as much as has arrived. */
  text: string;
  marker: string;
};

export type MarkerState = 'found' | 'possible' | 'absent';

/**
 * Says whether an answer begins with the marker.
 * The text arrives in pieces ("NOT", "_COV", "ERED"), so for a while the only honest reply is "possible".
 */
export const detectMarker = ({ text, marker }: MarkerCheck): MarkerState => {
  const beginning = text.replace(LEADING_DECORATION, '');

  if (beginning.startsWith(marker)) {
    return 'found';
  }

  return marker.startsWith(beginning) ? 'possible' : 'absent';
};
