export const BUTTON_STYLES = [
  'group relative block h-11 w-44 cursor-pointer overflow-hidden rounded-full font-semibold text-ink',
  'transition duration-300 active:scale-98',
  'hover:text-navy hover:shadow-button data-working:text-navy data-working:shadow-button',
  'focus-visible:outline-frame',
  'disabled:pointer-events-none disabled:opacity-50'
].join(' ');

/** Rises from below the button on hover and while it works; four of them side by side fill it. */
export const BUTTON_BLOB_STYLES = [
  'h-full w-1/4 translate-y-3/2 scale-150 rounded-full bg-lavender-strong',
  'transition-transform duration-450',
  'group-hover:translate-y-0 group-data-working:translate-y-0'
].join(' ');

/** A layer above the blobs and not a border of the button: next to a border the fill leaves a thin gap. */
export const BUTTON_BORDER_STYLES = [
  'absolute inset-0 rounded-full border-2 border-navy transition-colors duration-300 dark:border-lavender',
  'dark:group-hover:border-lavender-strong dark:group-data-working:border-lavender-strong'
].join(' ');

export const BUTTON_ARROW_STYLES = 'size-4 transition-transform duration-300 group-hover:translate-x-0.75';
const BUTTON_FACE_STYLES = 'absolute inset-0 flex items-center justify-center gap-2 transition-opacity duration-300';

type ButtonFaceOptions = {
  isShown: boolean;
};

/** All faces lie on each other, so a change of the face moves nothing. */
export const getButtonFaceStyles = ({ isShown }: ButtonFaceOptions) => {
  const visibilityStyles = isShown ? 'opacity-100' : 'opacity-0';

  return `${BUTTON_FACE_STYLES} ${visibilityStyles}`;
};
