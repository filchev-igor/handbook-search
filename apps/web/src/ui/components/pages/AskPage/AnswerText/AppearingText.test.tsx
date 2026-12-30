import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppearingText } from './AppearingText';

const listPieces = (container: HTMLElement) => {
  return [...container.children].map((element) => element.textContent);
};

describe('AppearingText', () => {
  it('adds only the new piece and keeps the elements that are already shown', () => {
    const { container, rerender } = render(<AppearingText text="The " />);
    const firstElement = container.firstElementChild;

    rerender(<AppearingText text="The manager" />);

    expect(listPieces(container)).toEqual(['The ', 'manager']);
    // The same element: a new one would fade in again.
    expect(container.firstElementChild).toBe(firstElement);
  });

  it('shows the text as it is now when it is not a continuation', () => {
    const { container, rerender } = render(<AppearingText text="On **ca" />);

    rerender(<AppearingText text="On " />);

    expect(listPieces(container)).toEqual(['On ']);
  });
});
