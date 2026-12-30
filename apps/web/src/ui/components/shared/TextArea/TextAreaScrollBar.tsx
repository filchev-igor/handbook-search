import { type PointerEvent, useState } from 'react';

import type { ScrollPosition } from './types';
import { getBarPath, getDraggedScrollTop, getHandlePath, getScrollHandle } from './utils';

type TextAreaScrollBarProps = {
  textArea: HTMLTextAreaElement | null;
  position: ScrollPosition;
};

type DragStart = {
  pointerY: number;
  position: ScrollPosition;
};

/** Drawn for the mouse and the finger only: the wheel, the keys and a screen reader work with the text area itself. */
export const TextAreaScrollBar = ({ textArea, position }: TextAreaScrollBarProps) => {
  const [dragStart, setDragStart] = useState<DragStart | null>(null);

  const barHeight = position.clientHeight;
  const barPath = getBarPath(barHeight);
  const handle = getScrollHandle(position);
  const handlePath = getHandlePath({ ...handle, barHeight });

  const handleBarPress = (e: PointerEvent<SVGSVGElement>) => {
    const pressedY = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const isAboveHandle = pressedY < handle.top;
    const isBelowHandle = pressedY > handle.top + handle.height;

    // Without this the text area would lose the focus.
    e.preventDefault();

    if (isAboveHandle) {
      textArea?.scrollBy({ top: -position.clientHeight });

      return;
    }

    if (isBelowHandle) {
      textArea?.scrollBy({ top: position.clientHeight });

      return;
    }

    // The bar keeps getting the moves of the pointer after it has left the bar.
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragStart({ pointerY: e.clientY, position });
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragStart) {
      return;
    }

    const distance = e.clientY - dragStart.pointerY;
    const top = getDraggedScrollTop({ position: dragStart.position, distance });

    textArea?.scrollTo({ top });
  };

  const handleHandleRelease = () => {
    setDragStart(null);
  };

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-y-0 right-0 h-full w-3 touch-none"
      data-testid="scroll-bar"
      onPointerDown={handleBarPress}
      onPointerMove={handlePointerMove}
      onPointerUp={handleHandleRelease}
      onPointerCancel={handleHandleRelease}
    >
      <path className="fill-frame" d={barPath} />
      <path className="fill-surface" d={handlePath} />
    </svg>
  );
};
