import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AnswerText } from './AnswerText';

/** Without the classes and the spans that let the text fade in: only the structure. */
const renderHtml = (text: string) => {
  const { container } = render(<AnswerText text={text} />);

  return container.firstElementChild?.innerHTML.replaceAll(/ class="[^"]*"|<\/?span[^>]*>/g, '');
};

describe('AnswerText', () => {
  it('shows bold text as strong', () => {
    expect(renderHtml('**APAC:** call **the manager**.')).toBe(
      '<p><strong>APAC:</strong> call <strong>the manager</strong>.</p>'
    );
  });

  it('shows a list between two paragraphs', () => {
    expect(renderHtml('Two steps:\n\n- **First** one\n- Second\n\nThat is all.')).toBe(
      '<p>Two steps:</p><ul><li><strong>First</strong> one</li><li>Second</li></ul><p>That is all.</p>'
    );
  });

  it('shows a numbered list and goes on with its numbers after a paragraph', () => {
    expect(renderHtml('1. One\n2. Two\nA note.\n3. Three')).toBe(
      '<ol start="1"><li>One</li><li>Two</li></ol><p>A note.</p><ol start="3"><li>Three</li></ol>'
    );
  });

  it('shows HTML as text, also inside bold and a list', () => {
    const text = '<script>alert(1)</script> <b>x</b>\n- **<img src=x onerror=alert(1)>**';
    const { container } = render(<AnswerText text={text} />);

    expect(container.querySelector('script, b, img')).toBeNull();
    expect(container.querySelector('p')?.textContent).toBe('<script>alert(1)</script> <b>x</b>');
    expect(container.querySelector('strong')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});
