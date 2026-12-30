import { CheckIcon } from '@/ui/components/shared/CheckIcon';
import { useCopyText } from '@/ui/hooks/useCopyText';

import { COPY_BUTTON_LABEL, COPY_BUTTON_TOOLTIPS } from './constants';
import { CopyIcon } from './CopyIcon';
import { COPY_BUTTON_STYLES, COPY_BUTTON_TOOLTIP_STYLES } from './styles';

export const CopyButton = ({ text }: { text: string }) => {
  const { copyState, handleTextCopy } = useCopyText(text);

  const isCopied = copyState === 'copied';

  return (
    <button type="button" className={COPY_BUTTON_STYLES} aria-label={COPY_BUTTON_LABEL} onClick={handleTextCopy}>
      {isCopied ? <CheckIcon /> : <CopyIcon />}
      <span aria-live="polite" className={COPY_BUTTON_TOOLTIP_STYLES}>
        {COPY_BUTTON_TOOLTIPS[copyState]}
      </span>
    </button>
  );
};
