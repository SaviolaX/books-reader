import { useState } from 'react';
import { resolveAppearance } from '@shared/pure/appearance';
import {
  addCustomTheme,
  deleteCustomTheme,
  importThemeCode,
  selectTheme,
  type EditFailure,
  type EditResult,
} from '@shared/pure/settings-edit';
import { encodeThemeCode } from '@shared/pure/theme-code';
import { BUILT_IN_THEMES, MAX_THEME_NAME_LENGTH, themeGroup } from '@shared/pure/themes';
import { FONT_SIZE_RANGE, defaultTypography } from '@shared/pure/typography';
import type { OverrideMode, PdfSettings, Settings, Theme, Typography } from '@shared/types';

const COMMON_FONTS = [
  'Georgia',
  'Times New Roman',
  'Cambria',
  'Palatino Linotype',
  'Segoe UI',
  'Arial',
  'Verdana',
  'Calibri',
  'Consolas',
];

const LINE_HEIGHTS: readonly { label: string; value: number | null }[] = [
  { label: "Book's", value: null },
  { label: 'Tight', value: 1.3 },
  { label: 'Normal', value: 1.5 },
  { label: 'Loose', value: 1.8 },
  { label: 'Airy', value: 2.2 },
];

const TEXT_WIDTHS: readonly { label: string; value: number }[] = [
  { label: 'Narrow', value: 520 },
  { label: 'Medium', value: 720 },
  { label: 'Wide', value: 960 },
  { label: 'Full', value: 1600 },
];

const PDF_ZOOMS: readonly { label: string; value: number | null }[] = [
  { label: 'Fit width', value: null },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2 },
];

const MESSAGES: Record<EditFailure, string> = {
  INVALID_THEME: 'Enter a name and two valid colors.',
  NAME_TAKEN: 'A theme with this name already exists.',
  TOO_MANY: 'Too many custom themes. Delete one first.',
  BAD_CODE: 'This is not a valid theme code.',
};

interface Props {
  settings: Settings;
  /** The open book is a PDF: show the page settings instead of the text settings. */
  showPdf: boolean;
  onChange: (settings: Settings) => void;
  onClose: () => void;
}

interface SwatchProps {
  theme: Theme;
  selected: boolean;
  onSelect: () => void;
  onDelete?: () => void;
}

function Swatch({ theme, selected, onSelect, onDelete }: SwatchProps) {
  return (
    <div className="theme-item">
      <button
        type="button"
        className={selected ? 'theme-swatch selected' : 'theme-swatch'}
        style={{ background: theme.bg, color: theme.fg }}
        aria-pressed={selected}
        onClick={onSelect}
      >
        <span className="theme-swatch-sample">Aa{selected ? ' ✓' : ''}</span>
        <span className="theme-swatch-name">{theme.name}</span>
      </button>
      {onDelete && (
        <button
          type="button"
          className="theme-delete"
          aria-label={`Delete ${theme.name}`}
          title="Delete theme"
          onClick={onDelete}
        >
          ×
        </button>
      )}
    </div>
  );
}

interface SegmentedProps<T extends number | null> {
  label: string;
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}

function Segmented<T extends number | null>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  return (
    <div className="appearance-field">
      <span>{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => {
              onChange(option.value);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AppearancePanel({ settings, showPdf, onChange, onClose }: Props) {
  const current = resolveAppearance(settings).theme;
  const [draft, setDraft] = useState<Theme>({ name: '', bg: current.bg, fg: current.fg });
  const [importText, setImportText] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const customNames = new Set(settings.customThemes.map((t) => t.name));
  const all = [...settings.customThemes, ...BUILT_IN_THEMES];
  const typography = settings.typography;
  const family = typography.fontFamily;
  const fonts =
    family !== null && !COMMON_FONTS.includes(family) ? [family, ...COMMON_FONTS] : COMMON_FONTS;

  function apply(result: EditResult, onSuccess?: () => void): void {
    if (result.ok) {
      onChange(result.settings);
      setMessage(null);
      onSuccess?.();
    } else {
      setMessage(MESSAGES[result.reason]);
    }
  }

  function setTypography(patch: Partial<Typography>): void {
    onChange({ ...settings, typography: { ...typography, ...patch } });
  }

  function setPdf(patch: Partial<PdfSettings>): void {
    onChange({ ...settings, pdf: { ...settings.pdf, ...patch } });
  }

  function copyCode(): void {
    navigator.clipboard.writeText(encodeThemeCode(current)).then(
      () => {
        setMessage('Code copied.');
      },
      () => {
        setMessage('Could not copy. Select the code and copy it by hand.');
      },
    );
  }

  const groups: { title: string; themes: Theme[] }[] = [
    { title: 'Light', themes: all.filter((t) => themeGroup(t) === 'light') },
    { title: 'Dark', themes: all.filter((t) => themeGroup(t) === 'dark') },
  ];

  return (
    <section className="appearance-panel" aria-label="Appearance">
      <div className="appearance-head">
        <strong>Appearance</strong>
        <button type="button" className="appearance-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="appearance-body">
        <div className="appearance-section">
          <h3>Theme</h3>
          {groups.map((group) => (
            <div key={group.title}>
              <div className="theme-group-title">{group.title}</div>
              <div className="theme-grid">
                {group.themes.map((theme) => (
                  <Swatch
                    key={theme.name}
                    theme={theme}
                    selected={theme.name === settings.themeName}
                    onSelect={() => {
                      onChange(selectTheme(settings, theme.name));
                    }}
                    {...(customNames.has(theme.name)
                      ? {
                          onDelete: () => {
                            onChange(deleteCustomTheme(settings, theme.name));
                          },
                        }
                      : {})}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="appearance-section" hidden={showPdf}>
          <h3>Text</h3>

          <label className="appearance-field">
            <span>Font</span>
            <select
              value={family ?? ''}
              onChange={(e) => {
                setTypography({ fontFamily: e.target.value === '' ? null : e.target.value });
              }}
            >
              <option value="">Book&apos;s own</option>
              {fonts.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </label>

          <label className="appearance-field">
            <span className="appearance-field-head">
              <span>Size</span>
              <span className="appearance-value">{String(typography.fontSize)}%</span>
            </span>
            <input
              type="range"
              min={FONT_SIZE_RANGE.min}
              max={FONT_SIZE_RANGE.max}
              step={5}
              value={typography.fontSize}
              onChange={(e) => {
                setTypography({ fontSize: Number(e.target.value) });
              }}
            />
          </label>

          <Segmented
            label="Line spacing"
            options={LINE_HEIGHTS}
            value={typography.lineHeight}
            onChange={(lineHeight) => {
              setTypography({ lineHeight });
            }}
          />

          <Segmented
            label="Text width"
            options={TEXT_WIDTHS}
            value={typography.textWidth}
            onChange={(textWidth) => {
              setTypography({ textWidth });
            }}
          />

          <button
            type="button"
            onClick={() => {
              onChange({ ...settings, typography: defaultTypography() });
            }}
          >
            Reset text settings
          </button>
        </div>

        {showPdf && (
          <div className="appearance-section">
            <h3>PDF pages</h3>

            <label className="appearance-inline">
              <input
                type="checkbox"
                checked={settings.pdf.recolor}
                onChange={(e) => {
                  setPdf({ recolor: e.target.checked });
                }}
              />
              Recolor pages to the theme
            </label>

            <Segmented
              label="Zoom"
              options={PDF_ZOOMS}
              value={settings.pdf.zoom}
              onChange={(zoom) => {
                setPdf({ zoom });
              }}
            />
            <small className="appearance-hint">Ctrl + mouse wheel zooms too.</small>
          </div>
        )}

        <details className="appearance-more">
          <summary>Custom themes and sharing</summary>

          <div className="appearance-field">
            <span>New theme</span>
            <div className="appearance-inline">
              <input
                type="text"
                placeholder="Name"
                maxLength={MAX_THEME_NAME_LENGTH}
                value={draft.name}
                onChange={(e) => {
                  setDraft({ ...draft, name: e.target.value });
                }}
              />
              <label title="Background color">
                Bg{' '}
                <input
                  type="color"
                  value={draft.bg}
                  onChange={(e) => {
                    setDraft({ ...draft, bg: e.target.value });
                  }}
                />
              </label>
              <label title="Text color">
                Text{' '}
                <input
                  type="color"
                  value={draft.fg}
                  onChange={(e) => {
                    setDraft({ ...draft, fg: e.target.value });
                  }}
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                apply(addCustomTheme(settings, draft), () => {
                  setDraft({ ...draft, name: '' });
                });
              }}
            >
              Save theme
            </button>
          </div>

          <div className="appearance-field">
            <span>Share the current theme</span>
            <div className="appearance-inline">
              <input
                type="text"
                readOnly
                value={encodeThemeCode(current)}
                aria-label="Code of the current theme"
              />
              <button type="button" onClick={copyCode}>
                Copy
              </button>
            </div>
          </div>

          <div className="appearance-field">
            <span>Import a theme</span>
            <div className="appearance-inline">
              <input
                type="text"
                placeholder="Paste a code (EBR1:…)"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                }}
              />
              <button
                type="button"
                disabled={importText.trim() === ''}
                onClick={() => {
                  apply(importThemeCode(settings, importText), () => {
                    setImportText('');
                  });
                }}
              >
                Import
              </button>
            </div>
          </div>

          {message !== null && (
            <p role="status" className="appearance-message">
              {message}
            </p>
          )}
        </details>

        <details className="appearance-more">
          <summary>Advanced</summary>
          <label className="appearance-field">
            <span>Override strength</span>
            <select
              value={settings.overrideMode}
              onChange={(e) => {
                onChange({ ...settings, overrideMode: e.target.value as OverrideMode });
              }}
            >
              <option value="strong">Strong (every element)</option>
              <option value="basic">Basic (page and body only)</option>
            </select>
            <small className="appearance-hint">
              Use Basic if a book looks wrong with Strong; Strong fixes books that color their own
              text.
            </small>
          </label>
        </details>
      </div>
    </section>
  );
}
