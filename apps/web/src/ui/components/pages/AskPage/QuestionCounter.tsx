import { QUESTION_MAX_LENGTH } from '@/ui/constants';

const FULL_RING = 100;

/** The number of characters as text, and as a ring that fills up to the limit. */
export const QuestionCounter = ({ characterCount }: { characterCount: number }) => {
  const isOverLimit = characterCount > QUESTION_MAX_LENGTH;
  // WCAG AA asks for 4.5:1 for a text and for 3:1 for a drawing, so over the limit they have two tones of red.
  const textStyles = isOverLimit ? 'text-error' : 'text-muted';
  const ringStyles = isOverLimit ? 'text-over-limit' : 'text-frame';
  // 450 of 500 characters: 90 of the 100 parts of the ring.
  const lengthPart = (characterCount / QUESTION_MAX_LENGTH) * FULL_RING;
  const filledPart = Math.min(lengthPart, FULL_RING);

  return (
    <p className={`flex shrink-0 items-center gap-2 ${textStyles}`}>
      {characterCount} of {QUESTION_MAX_LENGTH}
      <svg
        aria-hidden="true"
        className={`size-4 -rotate-90 ${ringStyles}`}
        viewBox="0 0 16 16"
        fill="none"
        strokeWidth="2.5"
      >
        <circle cx="8" cy="8" r="6" className="stroke-border" />
        {/* `pathLength` makes the whole ring 100 long, whatever its radius is. */}
        <circle
          cx="8"
          cy="8"
          r="6"
          stroke="currentColor"
          pathLength={FULL_RING}
          strokeDasharray={`${String(filledPart)} ${String(FULL_RING)}`}
        />
      </svg>
    </p>
  );
};
