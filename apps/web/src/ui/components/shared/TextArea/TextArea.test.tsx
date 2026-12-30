import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TextArea } from './TextArea';

type ElementHeights = {
  scrollHeight: number;
  clientHeight: number;
};

// jsdom has no layout, so the test says how high the text and the field are.
const stubHeights = ({ scrollHeight, clientHeight }: ElementHeights) => {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(clientHeight);
};

const renderTextArea = () => {
  const scrollBy = vi.fn();
  const scrollTo = vi.fn();

  render(
    <TextArea
      fieldReference={createRef()}
      id="question"
      label="Question"
      value="Text"
      hintId="hint"
      isValid
      onChange={vi.fn()}
      onKeyDown={vi.fn()}
    />
  );

  Object.assign(screen.getByRole('textbox'), { scrollBy, scrollTo });

  return { scrollBy, scrollTo };
};

const findScrollBar = () => {
  const scrollBar = screen.getByTestId('scroll-bar');

  return Object.assign(scrollBar, { setPointerCapture: vi.fn() });
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TextArea', () => {
  it('has no scroll bar while the whole text is visible', () => {
    stubHeights({ scrollHeight: 200, clientHeight: 200 });
    renderTextArea();

    expect(screen.queryByTestId('scroll-bar')).toBeNull();
  });

  it('scrolls a page when the groove is clicked', () => {
    stubHeights({ scrollHeight: 400, clientHeight: 200 });

    const { scrollBy, scrollTo } = renderTextArea();
    const scrollBar = findScrollBar();

    // The handle takes 2.5 to 100.
    fireEvent.pointerDown(scrollBar, { clientY: 150 });
    fireEvent.pointerMove(scrollBar, { clientY: 180 });

    expect(scrollBy.mock.calls).toEqual([[{ top: 200 }]]);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('follows the dragged handle and stops when it is released', () => {
    stubHeights({ scrollHeight: 400, clientHeight: 200 });

    const { scrollBy, scrollTo } = renderTextArea();
    const scrollBar = findScrollBar();

    fireEvent.pointerDown(scrollBar, { clientY: 50 });
    fireEvent.pointerMove(scrollBar, { clientY: 98.75 });
    fireEvent.pointerUp(scrollBar);
    fireEvent.pointerMove(scrollBar, { clientY: 10 });

    expect(scrollTo.mock.calls).toEqual([[{ top: 100 }]]);
    expect(scrollBy).not.toHaveBeenCalled();
  });
});
