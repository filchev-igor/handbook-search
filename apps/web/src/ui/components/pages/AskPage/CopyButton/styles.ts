/** The negative margin keeps the header of the card as high as its text, so nothing moves when the button appears. */
export const COPY_BUTTON_STYLES = [
  'group relative -my-1.5 flex size-8 cursor-pointer items-center justify-center rounded-card',
  'text-muted transition-colors duration-300 hover:text-ink'
].join(' ');

/** `before` fills the gap above the button, so the pointer can go onto the tooltip without losing it. */
const COPY_BUTTON_TOOLTIP_STYLES = [
  'absolute right-0 bottom-full mb-1 rounded-card bg-ink px-2 py-1',
  'text-xs whitespace-nowrap text-page',
  'before:absolute before:inset-x-0 before:top-full before:h-1',
  'invisible opacity-0 transition-all duration-300'
].join(' ');

const COPY_BUTTON_TOOLTIP_SHOWN_STYLES = [
  'group-hover:visible group-hover:opacity-100',
  'group-focus-visible:visible group-focus-visible:opacity-100'
].join(' ');

type TooltipOptions = {
  isAllowed: boolean;
};

export const getCopyButtonTooltipStyles = ({ isAllowed }: TooltipOptions) => {
  if (!isAllowed) {
    return COPY_BUTTON_TOOLTIP_STYLES;
  }

  return `${COPY_BUTTON_TOOLTIP_STYLES} ${COPY_BUTTON_TOOLTIP_SHOWN_STYLES}`;
};
