import { CheckIcon } from '@/ui/components/shared/CheckIcon';
import { useCopyText } from '@/ui/hooks/useCopyText';
import { useTooltip } from '@/ui/hooks/useTooltip';

import { COPY_BUTTON_LABEL, COPY_BUTTON_TOOLTIPS } from './constants';
import { CopyIcon } from './CopyIcon';
import { COPY_BUTTON_STYLES, getCopyButtonTooltipStyles } from './styles';

export const CopyButton = ({ text }: { text: string }) => {
  const { copyState, handleTextCopy } = useCopyText(text);
  const { isTooltipAllowed, handleTooltipRestore } = useTooltip();

  const isCopied = copyState === 'copied';
  const tooltip = COPY_BUTTON_TOOLTIPS[copyState];
  const copyResult = copyState === 'ready' ? '' : tooltip;

  const handleCopyClick = () => {
    // The tooltip also shows the result, so a click brings it back after Escape.
    handleTooltipRestore();
    handleTextCopy();
  };

  return (
    <div className="relative">
      <button
        type="button"
        className={COPY_BUTTON_STYLES}
        aria-label={COPY_BUTTON_LABEL}
        onClick={handleCopyClick}
        onPointerEnter={handleTooltipRestore}
        onFocus={handleTooltipRestore}
      >
        {isCopied ? <CheckIcon /> : <CopyIcon />}
        <span
          aria-hidden="true"
          className={getCopyButtonTooltipStyles({ isAllowed: isTooltipAllowed })}
          data-testid="copy-tooltip"
        >
          {tooltip}
        </span>
      </button>
      {/* Outside the button: a screen reader takes the inside of a button for its name, not for news. */}
      <span aria-live="polite" className="sr-only">
        {copyResult}
      </span>
    </div>
  );
};
