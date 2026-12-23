import { useEffect, useRef, type ReactNode } from 'react';
import '@material/chips/dist/mdc.chips.min.css';

export type HorizonFormChip = {
  key: string;
  /** Value shown (e.g. You paid, Equal · 3). */
  label: string;
  /** Optional leading glyph (person / split / camera). */
  icon?: ReactNode;
  /** Caption for choice controls (Paid by / Split). */
  fieldLabel?: string;
  /** Secondary text action (Receipt). */
  secondary?: boolean;
  onClick: () => void;
};

export type HorizonCategoryChip = {
  id: string;
  label: string;
  active: boolean;
  icon?: ReactNode;
  onClick: () => void;
};

/** Material (@material/chips) action / choice chip. */
function MdcChip({
  id,
  label,
  icon,
  selected,
  choice,
  onClick,
  testId,
  tabIndex = 0,
}: {
  id: string;
  label: string;
  icon?: ReactNode;
  selected?: boolean;
  choice?: boolean;
  onClick: () => void;
  testId?: string;
  tabIndex?: number;
}) {
  return (
    <div
      className={`mdc-chip${selected ? ' mdc-chip--selected' : ''}`}
      role="row"
      id={id}
    >
      <div className="mdc-chip__ripple" />
      {icon ? (
        <span className="mdc-chip__icon mdc-chip__icon--leading" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span role="gridcell">
        <button
          type="button"
          className="mdc-chip__primary-action"
          tabIndex={tabIndex}
          data-testid={testId}
          aria-pressed={choice ? Boolean(selected) : undefined}
          onClick={onClick}
        >
          <span className="mdc-chip__text">{label}</span>
        </button>
      </span>
    </div>
  );
}

/** "Food & Dining" → "Food" for compact labels. */
export function shortCategoryLabel(name: string): string {
  const head = name.split(/[&·|/–—]/)[0]?.trim() || name.trim();
  return head.split(/\s+/)[0] || name;
}

function groupAmount(raw: string): string {
  if (!raw) return raw;
  const parts = raw.split('.');
  const withCommas = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.length > 1 ? `${withCommas}.${parts[1]}` : withCommas;
}

export type HorizonFormNotice = {
  tone: 'warning' | 'info';
  message: string;
  actionLabel: string;
  onAction: () => void;
};

type Props = {
  symbol: string;
  amountText: string;
  title: string;
  onTitleChange: (v: string) => void;
  chips: HorizonFormChip[];
  /** Live share line, e.g. "₹ 166.67 each" (Tricount-style). */
  sharePreview?: string | null;
  /** Inline "Adjust" next to the split sentence. */
  onAdjustSplit?: () => void;
  /** Horizontal select-in-place category chips. */
  categoryChips?: HorizonCategoryChip[];
  onCategoryMore?: () => void;
  onKey: (key: string) => void;
  saveLabel: string;
  onSave: () => void;
  onMore: () => void;
  onCancel: () => void;
  onRepeatLast?: () => void;
  subLine?: string | null;
  notice?: HorizonFormNotice | null;
  error?: string | null;
  saving?: boolean;
  calmDesk?: boolean;
};

/**
 * Horizon amount-first add expense:
 * amount → note → Material choice chips (category) → centered Material
 * action chips (You paid / Equal) → live share → keypad → Save.
 */
export function HorizonAmountFirst({
  symbol,
  amountText,
  title,
  onTitleChange,
  chips,
  sharePreview,
  onAdjustSplit,
  categoryChips,
  onCategoryMore,
  onKey,
  saveLabel,
  onSave,
  onMore,
  onCancel,
  onRepeatLast,
  subLine,
  notice,
  error,
  saving,
  calmDesk = false,
}: Props) {
  const shown = amountText ? groupAmount(amountText) : '0';
  const rows: string[][] = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['.', '0', 'back'],
  ];
  const catScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!calmDesk) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'textarea') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
        return;
      }
      if (e.key !== 'Enter') return;
      if (/[+\-*/x()]/.test(amountText)) return;
      const n = parseFloat(amountText);
      if (!amountText || !Number.isFinite(n) || n <= 0 || saving) return;
      e.preventDefault();
      onSave();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [calmDesk, amountText, onCancel, onSave, saving]);

  useEffect(() => {
    const active = catScrollRef.current?.querySelector<HTMLElement>('.mdc-chip--selected');
    active?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [categoryChips?.find((c) => c.active)?.id]);

  const actionChips = chips.filter((c) => !c.secondary);
  const secondaryChips = chips.filter((c) => c.secondary);
  const showCatRail = Boolean(categoryChips && categoryChips.length > 0);

  return (
    <div className="horizon-amount-first" data-testid="horizon-amount-first">
      <header className="horizon-amount-first-header">
        <button type="button" className="horizon-amount-first-close" onClick={onCancel} aria-label="Cancel">
          ✕
        </button>
        <h2 id="expense-form-title" className="horizon-amount-first-title">
          New expense
        </h2>
        {onRepeatLast ? (
          <button
            type="button"
            className="horizon-amount-first-repeat"
            data-testid="horizon-repeat-last"
            onClick={onRepeatLast}
          >
            Repeat last
          </button>
        ) : (
          <span style={{ width: 36 }} />
        )}
      </header>

      <div className="horizon-amount-first-scroll">
        <p className="horizon-amount-first-label">AMOUNT</p>
        <p
          className={`horizon-amount-first-amount amount-mono${amountText ? '' : ' is-empty'}`}
          data-testid="horizon-amount"
        >
          {calmDesk ? `${symbol} ${shown}` : `${symbol}${shown}`}
        </p>
        {subLine ? <p className="horizon-amount-first-sub">{subLine}</p> : null}
        {error ? (
          <p className="horizon-amount-first-error" role="alert" data-testid="horizon-form-error">
            {error}
          </p>
        ) : null}

        {notice ? (
          <div className={`horizon-form-notice is-${notice.tone}`} role="status" data-testid="horizon-form-notice">
            <span className="horizon-form-notice-text">{notice.message}</span>
            <button type="button" className="horizon-form-notice-action" onClick={notice.onAction}>
              {notice.actionLabel}
            </button>
          </div>
        ) : null}

        <label className="horizon-what-for">
          <span className="horizon-what-for-label">What for?</span>
          <input
            data-testid="title-field"
            className="horizon-what-for-input"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Coffee, Uber, dinner…"
            autoComplete="off"
          />
        </label>

        {showCatRail ? (
          <div className="horizon-cat-rail" aria-label="Category">
            <div
              className="mdc-chip-set mdc-chip-set--choice horizon-cat-rail-scroll"
              role="grid"
              ref={catScrollRef}
            >
              {categoryChips!.map((c, i) => (
                <MdcChip
                  key={c.id}
                  id={`horizon-cat-${c.id}`}
                  label={c.label}
                  icon={c.icon}
                  choice
                  selected={c.active}
                  tabIndex={c.active || (i === 0 && !categoryChips!.some((x) => x.active)) ? 0 : -1}
                  testId={c.active ? 'horizon-chip-category' : undefined}
                  onClick={c.onClick}
                />
              ))}
            </div>
            {onCategoryMore ? (
              <button
                type="button"
                className="horizon-cat-more"
                aria-label="All categories"
                onClick={onCategoryMore}
              >
                ⋯
              </button>
            ) : null}
          </div>
        ) : null}

        {actionChips.length > 0 ? (
          <div
            className="mdc-chip-set horizon-form-chips"
            role="grid"
            aria-label="Paid by and split"
          >
            {actionChips.map((c) => (
              <MdcChip
                key={c.key}
                id={c.key}
                label={c.label}
                icon={c.icon}
                testId={c.key}
                onClick={c.onClick}
              />
            ))}
          </div>
        ) : null}

        {sharePreview ? (
          <p className="horizon-share-preview amount-mono" data-testid="horizon-share-preview">
            {sharePreview}
            {onAdjustSplit ? (
              <button type="button" className="horizon-share-adjust" data-testid="horizon-adjust-split" onClick={onAdjustSplit}>
                Adjust
              </button>
            ) : null}
          </p>
        ) : null}

        <div className="horizon-meta-secondary">
          {secondaryChips.map((c) => (
            <button
              key={c.key}
              type="button"
              className="horizon-meta-secondary-btn"
              data-testid={c.key}
              onClick={c.onClick}
            >
              {c.label}
            </button>
          ))}
          <button
            type="button"
            className="horizon-more-details-link"
            data-testid="horizon-more-details"
            onClick={onMore}
          >
            More details
          </button>
        </div>

        <div className="horizon-keypad" aria-label="Amount keypad">
          {rows.map((row) => (
            <div key={row.join('-')} className="horizon-keypad-row">
              {row.map((k) => (
                <button
                  key={k}
                  type="button"
                  className="horizon-keypad-key"
                  data-testid={`pad-${k}`}
                  onClick={() => onKey(k)}
                >
                  {k === 'back' ? '⌫' : k}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="horizon-amount-first-footer">
        <button
          type="button"
          className="horizon-amount-first-save"
          data-testid="save"
          disabled={!!saving}
          onClick={onSave}
        >
          {saving ? 'Saving…' : saveLabel}
        </button>
      </div>
    </div>
  );
}

export type HorizonSplitMemberRow = {
  id: string;
  name: string;
  selected: boolean;
  shareLabel: string | null;
  configValue: string;
};

type SplitProps = {
  title: string;
  modes: Array<{ id: string; label: string }>;
  mode: string;
  onMode: (id: string) => void;
  members: HorizonSplitMemberRow[];
  onToggle: (id: string) => void;
  onConfig: (id: string, value: string) => void;
  warning: string | null;
  canFinish: boolean;
  onReset: () => void;
  onFinish: () => void;
  onBack: () => void;
  needsInput: boolean;
};

/** Flutter HorizonSplitView — modes, rows, left-to-assign, Reset / Done. */
export function HorizonSplitPanel({
  title,
  modes,
  mode,
  onMode,
  members,
  onToggle,
  onConfig,
  warning,
  canFinish,
  onReset,
  onFinish,
  onBack,
  needsInput,
}: SplitProps) {
  return (
    <div className="horizon-split-panel" data-testid="horizon-split">
      <header className="horizon-split-header">
        <button type="button" className="horizon-split-back" data-testid="horizon-split-back" onClick={onBack} aria-label="Back">
          ←
        </button>
        <h2 className="horizon-split-title" data-testid="horizon-split-title">
          {title}
        </h2>
        <span style={{ width: 36 }} />
      </header>

      {modes.length > 1 ? (
        <div className="horizon-split-modes" role="tablist" aria-label="Split mode">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={m.id === mode}
              className={`horizon-split-mode${m.id === mode ? ' active' : ''}`}
              data-testid={`split-mode-${m.id}`}
              onClick={() => onMode(m.id)}
            >
              {m.id === 'percentage' ? '%' : m.label}
            </button>
          ))}
        </div>
      ) : null}

      {warning ? (
        <div className="horizon-left-to-assign" data-testid="horizon-left-to-assign" role="status">
          {warning}
        </div>
      ) : null}

      <ul className="horizon-split-members">
        {members.map((m) => (
          <li key={m.id} className="horizon-split-member">
            <button
              type="button"
              className={`horizon-split-tick${m.selected ? ' on' : ''}`}
              aria-pressed={m.selected}
              onClick={() => onToggle(m.id)}
            >
              {m.selected ? '✓' : ''}
            </button>
            <div className="horizon-split-member-copy">
              <span className={`horizon-split-member-name${m.selected ? '' : ' is-off'}`}>{m.name}</span>
            </div>
            {needsInput && m.selected ? (
              <input
                className="horizon-split-config input-field"
                inputMode="decimal"
                value={m.configValue}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^\d*\.?\d*$/.test(v)) onConfig(m.id, v);
                }}
                aria-label={`Amount for ${m.name}`}
              />
            ) : (
              <span className={`horizon-split-member-share amount-mono${m.selected ? '' : ' is-off'}`}>
                {m.selected && m.shareLabel ? m.shareLabel : '—'}
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className="horizon-split-footer">
        <button type="button" className="horizon-split-reset" data-testid="horizon-split-reset" onClick={onReset}>
          Reset
        </button>
        <button
          type="button"
          className="horizon-split-done"
          data-testid="horizon-split-done"
          disabled={!canFinish}
          onClick={onFinish}
        >
          Done
        </button>
      </div>
    </div>
  );
}
