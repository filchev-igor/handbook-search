import type { ScrollPosition } from '@/ui/types/scroll';

import {
  TEXT_AREA_SCROLL_BAR_BENT_RADIUS_X,
  TEXT_AREA_SCROLL_BAR_BENT_RADIUS_Y,
  TEXT_AREA_SCROLL_BAR_CORNER_ZONE,
  TEXT_AREA_SCROLL_BAR_GAP,
  TEXT_AREA_SCROLL_BAR_HANDLE_MIN_HEIGHT,
  TEXT_AREA_SCROLL_BAR_HANDLE_RADIUS,
  TEXT_AREA_SCROLL_BAR_WIDTH
} from './constants';
import type { ScrollHandle } from './types';

type HandlePathOptions = ScrollHandle & { barHeight: number };

type DragOptions = {
  position: ScrollPosition;
  /** How far the pointer moved since the handle was taken. */
  distance: number;
};

type PathCommand = (string | number)[];

const clampShare = (share: number) => {
  const shareFromZero = Math.max(share, 0);

  return Math.min(shareFromZero, 1);
};

/** The bar is as high as the field; the handle keeps a gap to both its ends. */
const getGrooveHeight = (barHeight: number) => {
  return barHeight - 2 * TEXT_AREA_SCROLL_BAR_GAP;
};

export const getScrollHandle = ({ scrollTop, scrollHeight, clientHeight }: ScrollPosition): ScrollHandle => {
  const grooveHeight = getGrooveHeight(clientHeight);
  const proportionalHeight = (grooveHeight * clientHeight) / scrollHeight;
  const height = Math.max(proportionalHeight, TEXT_AREA_SCROLL_BAR_HANDLE_MIN_HEIGHT);

  const hiddenHeight = scrollHeight - clientHeight;
  const rawShare = hiddenHeight > 0 ? scrollTop / hiddenHeight : 0;
  // Safari scrolls past the ends for a moment.
  const scrolledShare = clampShare(rawShare);

  return { top: TEXT_AREA_SCROLL_BAR_GAP + scrolledShare * (grooveHeight - height), height };
};

/** Where the text scrolls to when the handle is dragged: the handle has a shorter way than the text. */
export const getDraggedScrollTop = ({ position, distance }: DragOptions) => {
  const { height } = getScrollHandle(position);
  const handleWay = getGrooveHeight(position.clientHeight) - height;
  const hiddenHeight = position.scrollHeight - position.clientHeight;

  if (handleWay <= 0) {
    return position.scrollTop;
  }

  return position.scrollTop + (distance * hiddenHeight) / handleWay;
};

/** 0 outside the corner of the frame, 1 where the handle touches the end of its groove. */
const getBentShare = (distanceToEdge: number) => {
  const share =
    (TEXT_AREA_SCROLL_BAR_CORNER_ZONE - distanceToEdge) / (TEXT_AREA_SCROLL_BAR_CORNER_ZONE - TEXT_AREA_SCROLL_BAR_GAP);

  return clampShare(share);
};

const getOuterRadius = (distanceToEdge: number) => {
  const bentShare = getBentShare(distanceToEdge);

  return {
    x:
      TEXT_AREA_SCROLL_BAR_HANDLE_RADIUS +
      bentShare * (TEXT_AREA_SCROLL_BAR_BENT_RADIUS_X - TEXT_AREA_SCROLL_BAR_HANDLE_RADIUS),
    y:
      TEXT_AREA_SCROLL_BAR_HANDLE_RADIUS +
      bentShare * (TEXT_AREA_SCROLL_BAR_BENT_RADIUS_Y - TEXT_AREA_SCROLL_BAR_HANDLE_RADIUS)
  };
};

const joinPath = (commands: PathCommand[]) => {
  return commands.map((command) => command.join(' ')).join(' ');
};

/** The outline of the handle (SVG path): near an end of the bar its outer corner bends to follow the corner of the frame. */
export const getHandlePath = ({ top, height, barHeight }: HandlePathOptions) => {
  const left = TEXT_AREA_SCROLL_BAR_GAP;
  const right = TEXT_AREA_SCROLL_BAR_WIDTH - TEXT_AREA_SCROLL_BAR_GAP;
  const bottom = top + height;
  const radius = TEXT_AREA_SCROLL_BAR_HANDLE_RADIUS;
  const distanceToBarEnd = barHeight - bottom;
  const upper = getOuterRadius(top);
  const lower = getOuterRadius(distanceToBarEnd);

  return joinPath([
    // From the inner upper corner, clockwise.
    ['M', left + radius, top],
    ['H', right - upper.x],
    ['A', upper.x, upper.y, 0, 0, 1, right, top + upper.y],
    ['V', bottom - lower.y],
    ['A', lower.x, lower.y, 0, 0, 1, right - lower.x, bottom],
    ['H', left + radius],
    ['A', radius, radius, 0, 0, 1, left, bottom - radius],
    ['V', top + radius],
    ['A', radius, radius, 0, 0, 1, left + radius, top],
    ['Z']
  ]);
};

/** The right edge of the frame with its two round corners. */
export const getBarPath = (barHeight: number) => {
  const radius = TEXT_AREA_SCROLL_BAR_WIDTH;

  return joinPath([
    ['M', 0, 0],
    ['A', radius, radius, 0, 0, 1, radius, radius],
    ['V', barHeight - radius],
    ['A', radius, radius, 0, 0, 1, 0, barHeight],
    ['Z']
  ]);
};
