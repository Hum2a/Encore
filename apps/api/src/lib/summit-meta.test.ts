import { describe, expect, it } from 'vitest';
import { isSummitPage, SUMMIT_META, withSummitMeta } from './summit-meta.js';

const SHELL = `<!doctype html><html><head>
    <meta name="description" content="Encore" />
    <meta property="og:title" content="Encore - daily puzzles" />
    <meta property="og:description" content="Daily puzzles" />
    <meta property="og:image" content="/brand/cover.png" />
    <meta name="twitter:image" content="/brand/cover.png" />
    <title>Encore - daily puzzles</title>
  </head><body></body></html>`;

describe('Summit meta', () => {
  it('rewrites pages but not files', () => {
    expect(isSummitPage('/summit')).toBe(true);
    expect(isSummitPage('/summit/practice')).toBe(true);
    expect(isSummitPage('/summit/d/2026-11-02')).toBe(true);
    expect(isSummitPage('/summit/sprites/gen3/gengar.png')).toBe(false);
    expect(isSummitPage('/summit/og-summit.png')).toBe(false);
    expect(isSummitPage('/summitx')).toBe(false);
    expect(isSummitPage('/stitch')).toBe(false);
  });

  it('sets the title, description and an absolute card image', () => {
    const html = withSummitMeta(SHELL, 'https://encore.casa');
    expect(html).toContain(`<title>${SUMMIT_META.title}</title>`);
    expect(html).toContain(
      '<meta property="og:image" content="https://encore.casa/summit/og-summit.png" />',
    );
    expect(html).toContain(
      '<meta name="twitter:image" content="https://encore.casa/summit/og-summit.png" />',
    );
    expect(html).toContain('<meta property="og:url" content="https://encore.casa/summit" />');
    expect(html).not.toContain('Encore - daily puzzles');
    expect(html.match(/og:title/g)).toHaveLength(1);
  });
});
