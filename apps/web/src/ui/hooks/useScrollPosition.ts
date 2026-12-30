import { useCallback, useSyncExternalStore } from 'react';

import type { ScrollPosition } from '@/ui/types/scroll';

type WatchOptions = {
  element: HTMLElement | null;
  onChange: () => void;
};

/** Returns the function that ends the watch. */
const watchElement = ({ element, onChange }: WatchOptions) => {
  const sizeObserver = new ResizeObserver(onChange);

  if (element) {
    sizeObserver.observe(element);
    element.addEventListener('scroll', onChange);
  }

  return () => {
    sizeObserver.disconnect();
    element?.removeEventListener('scroll', onChange);
  };
};

/**
 * Where an element is scrolled to. The browser owns these numbers, so React reads them from it and compares them again
 * after every render: a new text in the element needs no event.
 */
export const useScrollPosition = (element: HTMLElement | null): ScrollPosition => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      return watchElement({ element, onChange });
    },
    [element]
  );

  // Numbers and not one object: a new object each time would look like a change and never stop the rendering.
  const scrollTop = useSyncExternalStore(subscribe, () => element?.scrollTop ?? 0);
  const scrollHeight = useSyncExternalStore(subscribe, () => element?.scrollHeight ?? 0);
  const clientHeight = useSyncExternalStore(subscribe, () => element?.clientHeight ?? 0);

  return { scrollTop, scrollHeight, clientHeight };
};
