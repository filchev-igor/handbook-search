import { QUESTION_MAX_LENGTH } from '@/ui/constants';

const FULL_RING = 100;

/** The length of the question in words and as a ring that fills up to the limit. */
export const QuestionCounter = ({ characterCount }: { characterCount: number }) => {
  const isOverLimit = characterCount > QUESTION_MAX_LENGTH;
  const textStyles = isOverLimit ? 'text-over-limit' : 'text-muted';
  const ringStyles = isOverLimit ? 'text-over-limit' : 'text-lavender';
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
