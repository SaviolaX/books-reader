import { describe, expect, it } from 'vitest';
import { buildBookCss } from '@shared/pure/book-css';
import { LIGHT_THEME } from '@shared/pure/themes';
import { defaultTypography, parseTypography } from '@shared/pure/typography';

describe('parseTypography', () => {
  it('returns defaults for junk', () => {
    expect(parseTypography(null)).toEqual(defaultTypography());
    expect(parseTypography('x')).toEqual(defaultTypography());
    expect(parseTypography({ fontSize: Number.NaN, textWidth: 'wide' })).toEqual(
      defaultTypography(),
    );
  });

  it('clamps numbers and drops unsafe font names', () => {
    expect(parseTypography({ fontSize: 5000, lineHeight: 0.1, textWidth: 1 })).toMatchObject({
      fontSize: 300,
      lineHeight: 1,
      textWidth: 400,
    });
    expect(parseTypography({ fontFamily: 'a;}body{display:none' }).fontFamily).toBeNull();
    expect(parseTypography({ fontFamily: '"x"' }).fontFamily).toBeNull();
    expect(parseTypography({ fontFamily: ' Source Serif 4 ' }).fontFamily).toBe('Source Serif 4');
  });
});

describe('buildBookCss', () => {
  const typo = { ...defaultTypography(), fontFamily: 'Georgia', lineHeight: 1.6, fontSize: 120 };

  it('basic styles html and body only', () => {
    const css = buildBookCss(LIGHT_THEME, typo, 'basic');
    expect(css).toContain('background:#ffffff !important');
    expect(css).toContain('color:#1a1a1a !important');
    expect(css).toContain('font-size:120% !important');
    expect(css).toContain('font-family:"Georgia" !important');
    expect(css).toContain('line-height:1.6 !important');
    expect(css).not.toContain('body *');
  });

  it('strong also reaches every element and keeps code fonts alone', () => {
    const css = buildBookCss(LIGHT_THEME, typo, 'strong');
    expect(css).toContain('body *{color:#1a1a1a !important;background-color:transparent');
    expect(css).toContain(':not(code,pre,kbd,samp,tt,code *,pre *){font-family:"Georgia"');
    expect(css).toContain('body *{line-height:1.6 !important;}');
  });

  it('leaves font and line height alone when unset', () => {
    const css = buildBookCss(LIGHT_THEME, defaultTypography(), 'strong');
    expect(css).not.toContain('font-family');
    expect(css).not.toContain('line-height');
  });

  it('cannot be used to inject CSS', () => {
    const css = buildBookCss(
      { name: 'x', bg: 'red;}*{display:none', fg: '#000' },
      { fontFamily: 'a;}*{display:none', fontSize: 100, lineHeight: null, textWidth: 720 },
      'strong',
    );
    expect(css).not.toContain('display:none');
  });
});
