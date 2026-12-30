/** The negative margin keeps the header of the card as high as its text, so nothing moves when the button appears. */
export const COPY_BUTTON_STYLES = [
  'group relative -my-1.5 flex size-8 cursor-pointer items-center justify-center rounded-card',
  'text-muted transition-colors duration-300 hover:text-ink'
].join(' ');

export const COPY_BUTTON_TOOLTIP_STYLES = [
  'pointer-events-none absolute right-0 bottom-full mb-1 rounded-card bg-ink px-2 py-1',
  'text-xs whitespace-nowrap text-page',
  'opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100'
].join(' ');
