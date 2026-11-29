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
import {
  FONT_SIZE_RANGE,
  LINE_HEIGHT_RANGE,
  TEXT_WIDTH_RANGE,
  defaultTypography,
  parseTypography,
} from '@shared/pure/typography';
import type { OverrideMode, Settings, Theme, Typography } from '@shared/types';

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

const MESSAGES: Record<EditFailure, string> = {
  INVALID_THEME: 'Enter a name and two valid colors.',
  NAME_TAKEN: 'A theme with this name already exists.',
  TOO_MANY: 'Too many custom themes. Delete one first.',
  BAD_CODE: 'This is not a valid theme code.',
};

interface Props {
  settings: Settings;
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
        Aa {theme.name}
      </button>
      {onDelete && (
        <button
          type="button"
          className="theme-delete"
          aria-label={`Delete ${theme.name}`}
          onClick={onDelete}
        >
          ×
        </button>
      )}
    </div>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  suffix = '',
  disabled = false,
  onChange,
}: SliderProps) {
  return (
    <label className="appearance-row">
      <span>
        {label}: {String(value)}
        {suffix}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange(Number(e.target.value));
        }}
      />
    </label>
  );
}

export function AppearancePanel({ settings, onChange, onClose }: Props) {
  const current = resolveAppearance(settings).theme;
  const [draft, setDraft] = useState<Theme>({ name: '', bg: current.bg, fg: current.fg });
  const [importText, setImportText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [fontText, setFontText] = useState(settings.typography.fontFamily ?? '');

  const customNames = new Set(settings.customThemes.map((t) => t.name));
  const all = [...settings.customThemes, ...BUILT_IN_THEMES];
  const typography = settings.typography;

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

  function onFontInput(text: string): void {
    setFontText(text);
    if (text.trim() === '') setTypography({ fontFamily: null });
    else {
      const valid = parseTypography({ fontFamily: text }).fontFamily;
      if (valid !== null) setTypography({ fontFamily: valid });
    }
  }

  const fontInvalid =
    fontText.trim() !== '' && parseTypography({ fontFamily: fontText }).fontFamily === null;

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
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>

      {groups.map((group) => (
        <div key={group.title}>
          <h3>{group.title}</h3>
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

      <h3>New theme</h3>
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
        <label>
          Background{' '}
          <input
            type="color"
            value={draft.bg}
            onChange={(e) => {
              setDraft({ ...draft, bg: e.target.value });
            }}
          />
        </label>
        <label>
          Text{' '}
          <input
            type="color"
            value={draft.fg}
            onChange={(e) => {
              setDraft({ ...draft, fg: e.target.value });
            }}
          />
        </label>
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

      <h3>Share</h3>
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

      <h3>Text</h3>
      <label className="appearance-row">
        <span>Font (empty keeps the book's own)</span>
        <input
          type="text"
          list="ebr-fonts"
          value={fontText}
          maxLength={60}
          aria-invalid={fontInvalid}
          onChange={(e) => {
            onFontInput(e.target.value);
          }}
        />
        <datalist id="ebr-fonts">
          {COMMON_FONTS.map((font) => (
            <option key={font} value={font} />
          ))}
        </datalist>
        {fontInvalid && <small>Use letters, digits, spaces, dots and hyphens only.</small>}
      </label>
      <Slider
        label="Size"
        suffix="%"
        value={typography.fontSize}
        min={FONT_SIZE_RANGE.min}
        max={FONT_SIZE_RANGE.max}
        step={5}
        onChange={(fontSize) => {
          setTypography({ fontSize });
        }}
      />
      <label className="appearance-check">
        <input
          type="checkbox"
          checked={typography.lineHeight === null}
          onChange={(e) => {
            setTypography({ lineHeight: e.target.checked ? null : 1.5 });
          }}
        />{' '}
        Line height from the book
      </label>
      <Slider
        label="Line height"
        value={typography.lineHeight ?? 1.5}
        min={LINE_HEIGHT_RANGE.min}
        max={LINE_HEIGHT_RANGE.max}
        step={0.05}
        disabled={typography.lineHeight === null}
        onChange={(lineHeight) => {
          setTypography({ lineHeight: Math.round(lineHeight * 100) / 100 });
        }}
      />
      <Slider
        label="Text width"
        suffix=" px"
        value={typography.textWidth}
        min={TEXT_WIDTH_RANGE.min}
        max={TEXT_WIDTH_RANGE.max}
        step={20}
        onChange={(textWidth) => {
          setTypography({ textWidth });
        }}
      />
      <label className="appearance-row">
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
      </label>
      <button
        type="button"
        onClick={() => {
          setFontText('');
          onChange({ ...settings, typography: defaultTypography() });
        }}
      >
        Reset text settings
      </button>

      {message !== null && (
        <p role="status" className="appearance-message">
          {message}
        </p>
      )}
    </section>
  );
}
