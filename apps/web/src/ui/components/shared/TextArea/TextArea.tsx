import { type ChangeEvent, type KeyboardEvent, type RefObject, useImperativeHandle, useState } from 'react';

import { useScrollPosition } from '@/ui/hooks/useScrollPosition';

import { TEXT_AREA_FIELD_STYLES, TEXT_AREA_FRAME_STYLES } from './styles';
import { TextAreaScrollBar } from './TextAreaScrollBar';

type TextAreaProps = {
  /** Gives the element to the parent, so it can put the cursor into the field. */
  fieldReference: RefObject<HTMLTextAreaElement | null>;
  id: string;
  label: string;
  value: string;
  /** The id of the text that explains the field. */
  hintId: string;
  isValid: boolean;
  onChange: (value: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
};

/** A field that grows from 2 to 10 lines with its text, then scrolls inside. */
export const TextArea = ({ fieldReference, id, label, value, hintId, isValid, onChange, onKeyDown }: TextAreaProps) => {
  // In the state and not in a ref: the scroll bar has to be drawn again when the element appears.
  const [textArea, setTextArea] = useState<HTMLTextAreaElement | null>(null);
  const position = useScrollPosition(textArea);

  // The element already has a ref of its own (the state above), so the ref of the parent gets it from here.
  useImperativeHandle<HTMLTextAreaElement | null, HTMLTextAreaElement | null>(fieldReference, () => textArea, [
    textArea
  ]);

  // Heights are rounded by the browser, so a difference of one pixel is not a scroll.
  const hasScrollBar = position.scrollHeight > position.clientHeight + 1;

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
  };

  return (
    <div>
      <label className="font-semibold" htmlFor={id}>
        {label}
      </label>
      <div className={TEXT_AREA_FRAME_STYLES}>
        <textarea
          ref={setTextArea}
          id={id}
          className={TEXT_AREA_FIELD_STYLES}
          rows={2}
          value={value}
          aria-describedby={hintId}
          aria-invalid={!isValid}
          onChange={handleTextChange}
          onKeyDown={onKeyDown}
        />
        {hasScrollBar && <TextAreaScrollBar textArea={textArea} position={position} />}
      </div>
    </div>
  );
};
