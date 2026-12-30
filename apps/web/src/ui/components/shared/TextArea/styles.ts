/**
 * The frame is a shadow on a layer above the text, not a border: browsers round a border of 1.5 pixels, and this way
 * the text scrolls under the frame.
 */
export const TEXT_AREA_FRAME_STYLES = [
  'relative mt-2 rounded-frame bg-surface',
  'outline-offset-0 outline-focus focus-within:outline-2',
  'after:pointer-events-none after:absolute after:inset-0 after:rounded-frame after:inset-shadow-frame'
].join(' ');

/** 2 lines are 72 pixels with the padding, 10 lines 264. */
export const TEXT_AREA_FIELD_STYLES = [
  'block field-sizing-content max-h-66 min-h-18 w-full resize-none scrollbar-hidden overflow-y-auto',
  'bg-transparent py-3 pr-6 pl-4 text-base outline-none'
].join(' ');
