import { CheckIcon } from '@/ui/components/shared/CheckIcon';
import { useCopyText } from '@/ui/hooks/useCopyText';

import { COPY_BUTTON_LABEL, COPY_BUTTON_TOOLTIPS } from './constants';
import { COPY_BUTTON_STYLES, COPY_BUTTON_TOOLTIP_STYLES } from './styles';

export const CopyButton = ({ text }: { text: string }) => {
  const { copyState, handleTextCopy } = useCopyText(text);

  const isCopied = copyState === 'copied';

  return (
    <button type="button" className={COPY_BUTTON_STYLES} aria-label={COPY_BUTTON_LABEL} onClick={handleTextCopy}>
      {isCopied ? (
        <CheckIcon />
      ) : (
        <svg
          aria-hidden="true"
          className="size-4"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <span aria-live="polite" className={COPY_BUTTON_TOOLTIP_STYLES}>
        {COPY_BUTTON_TOOLTIPS[copyState]}
      </span>
    </button>
  );
};
