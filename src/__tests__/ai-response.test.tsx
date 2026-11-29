import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { AIResponse } from '../components/AIResponse';

afterEach(cleanup);

it('renders AI markdown as headings, emphasis, and nested lists', () => {
  const { container } = render(<AIResponse text={'## Bedtime activities\n\n**Choose one:**\n\n1. **Story time** (10 minutes)\n   * *Why it works:* Quiet connection.\n2. Gentle music\n\nA calm ending.'} />);
  expect(screen.getByRole('heading', { name: 'Bedtime activities' })).toBeInTheDocument();
  expect(screen.getByText('Story time').tagName).toBe('STRONG');
  expect(screen.getByText('Why it works:').tagName).toBe('EM');
  expect(container.querySelector('ol > li > ul > li')).toHaveTextContent('Quiet connection.');
  expect(container.textContent).not.toContain('**');
});

it('does not render model-supplied HTML, tracking images, or unsafe link targets', () => {
  const { container } = render(<AIResponse text={'<script>alert(1)</script>\n\n![tracking](https://example.com/pixel)\n\n[unsafe](javascript:alert)\n\n[guide](https://example.com/guide)'} />);
  expect(container.querySelector('script, img')).toBeNull();
  expect(screen.getByText('unsafe')).not.toHaveAttribute('href', expect.stringContaining('javascript:'));
  expect(screen.getByRole('link', { name: 'guide' })).toHaveAttribute('rel', 'noopener noreferrer');
});
