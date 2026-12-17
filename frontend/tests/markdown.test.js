import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MarkdownArticle from '../src/components/markdown-article.jsx';
import { getArticleSummary, normalizeMarkdown } from '../src/lib/markdown.js';

describe('Markdown article rendering', () => {
  it('normalizes line endings and collapses excessive blank lines without merging paragraphs', () => {
    expect(normalizeMarkdown('First paragraph.\r\n\r\n\r\n \r\nSecond paragraph.'))
      .toBe('First paragraph.\n\nSecond paragraph.');
  });

  it('renders Markdown structure with the selected reading direction', () => {
    const markup = renderToStaticMarkup(createElement(MarkdownArticle, {
      markdown: '## Heading\n\nA **bold** and *italic* paragraph.\n\n- First\n- Second\n\n> A quotation',
      lang: 'ps-AF',
      dir: 'rtl',
    }));

    expect(markup).toContain('lang="ps-AF" dir="rtl"');
    expect(markup).toContain('<h2>Heading</h2>');
    expect(markup).toContain('<strong>bold</strong>');
    expect(markup).toContain('<em>italic</em>');
    expect(markup).toContain('<ul>');
    expect(markup).toContain('<blockquote>');
  });

  it('does not render raw HTML or unsafe script content', () => {
    const markup = renderToStaticMarkup(createElement(MarkdownArticle, {
      markdown: '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[unsafe](javascript:alert(1))',
      lang: 'ps-AF',
      dir: 'rtl',
    }));

    expect(markup).not.toContain('<script');
    expect(markup).not.toContain('onerror');
    expect(markup).not.toContain('javascript:');
  });

  it('builds a concise plain-text summary from the short description or Markdown body', () => {
    expect(getArticleSummary({
      body: '# Heading\n\nA **long-form** article with *Markdown*.',
    })).toBe('Heading A long-form article with Markdown.');
    expect(getArticleSummary({ description: 'A short summary.' })).toBe('A short summary.');
  });
});
