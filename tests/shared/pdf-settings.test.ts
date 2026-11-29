import { describe, expect, it } from 'vitest';
import { migrate } from '@shared/pure/migrate';
import { clampZoom, defaultPdfSettings, parsePdfSettings } from '@shared/pure/pdf-settings';
import { SETTINGS_MIGRATIONS, defaultSettings, parseSettings } from '@shared/pure/settings';

describe('parsePdfSettings', () => {
  it('returns defaults for junk and fills missing fields', () => {
    expect(parsePdfSettings(null)).toEqual(defaultPdfSettings());
    expect(parsePdfSettings('x')).toEqual(defaultPdfSettings());
    expect(parsePdfSettings({})).toEqual({ recolor: true, zoom: null });
    expect(parsePdfSettings({ recolor: 'yes', zoom: Number.NaN })).toEqual(defaultPdfSettings());
  });

  it('keeps good values, clamps and rounds the zoom', () => {
    expect(parsePdfSettings({ recolor: false, zoom: 1.5 })).toEqual({ recolor: false, zoom: 1.5 });
    expect(parsePdfSettings({ zoom: 99 }).zoom).toBe(5);
    expect(parsePdfSettings({ zoom: 0.01 }).zoom).toBe(0.25);
    expect(parsePdfSettings({ zoom: 1.23456 }).zoom).toBe(1.23);
    expect(clampZoom(clampZoom(1.23456))).toBe(1.23);
  });
});

describe('settings v3', () => {
  it('upgrades version 1 and version 2 files, keeping what version 2 stored', () => {
    const fromOne = migrate({ version: 1 }, SETTINGS_MIGRATIONS);
    expect(fromOne.ok && parseSettings(fromOne.data)).toEqual(defaultSettings());

    const fromTwo = migrate({ version: 2, themeName: 'Dark' }, SETTINGS_MIGRATIONS);
    expect(fromTwo.ok && parseSettings(fromTwo.data)).toEqual({
      ...defaultSettings(),
      themeName: 'Dark',
    });
  });

  it('falls back to the PDF defaults on bad data', () => {
    expect(parseSettings({ version: 3, pdf: 5 })?.pdf).toEqual(defaultPdfSettings());
    expect(parseSettings({ version: 3, pdf: { recolor: false, zoom: 2 } })?.pdf).toEqual({
      recolor: false,
      zoom: 2,
    });
  });
});
