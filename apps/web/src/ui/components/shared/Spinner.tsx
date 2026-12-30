const SPINNER_BAR_STYLES = 'h-full w-0.75 animate-bar rounded-full bg-current';

/** Four bars in the colour of the text around them. It says nothing to a screen reader: the text next to it does. */
export const Spinner = () => {
  return (
    <span aria-hidden="true" className="inline-flex h-3.5 gap-0.75">
      <span className={SPINNER_BAR_STYLES} />
      <span className={`${SPINNER_BAR_STYLES} animation-delay-150`} />
      <span className={`${SPINNER_BAR_STYLES} animation-delay-300`} />
      <span className={`${SPINNER_BAR_STYLES} animation-delay-450`} />
    </span>
  );
};
