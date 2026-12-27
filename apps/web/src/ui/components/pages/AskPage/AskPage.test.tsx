import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AskPage } from './AskPage';

describe('AskPage', () => {
  it('has a heading with the name of the app', () => {
    render(<AskPage />);

    const heading = screen.getByRole('heading', { level: 1, name: 'Handbook Search' });

    expect(heading).toBeDefined();
  });
});
