export type HorizonFormChip = {
  key: string;
  label: string;
  onClick: () => void;
};

export type HorizonCategoryChip = {
  id: string;
  label: string;
  active: boolean;
  onClick: () => void;
};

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
  /** Calm desk: one scrolling row of categories, instead of a category sheet. */
  categoryChips?: HorizonCategoryChip[];
  onKey: (key: string) => void;
  saveLabel: string;
  onSave: () => void;
  onMore: () => void;
  onCancel: () => void;
  subLine?: string | null;
  /** One notice under the amount: duplicate warning or restored draft. */
  notice?: HorizonFormNotice | null;
  error?: string | null;
  saving?: boolean;
};

/** Flutter HorizonAmountFirst — amount, What for?, chips, keypad, Save. */
export function HorizonAmountFirst({
  symbol,
  amountText,
  title,
  onTitleChange,
  chips,
  categoryChips,
  onKey,
  saveLabel,
  onSave,
  onMore,
  onCancel,
  subLine,
  notice,
  error,
  saving,
}: Props) {
  const shown = amountText ? groupAmount(amountText) : '0';
  const rows: string[][] = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['.', '0', 'back'],
  ];

  return (
    <div className="horizon-amount-first" data-testid="horizon-amount-first">
      <header className="horizon-amount-first-header">
        <button type="button" className="horizon-amount-first-close" onClick={onCancel} aria-label="Cancel">
          ✕
        </button>
        <h2 id="expense-form-title" className="horizon-amount-first-title">New expense</h2>
        <span style={{ width: 36 }} />
      </header>

      <div className="horizon-amount-first-scroll">
        <p className="horizon-amount-first-label">AMOUNT</p>
        <p
          className={`horizon-amount-first-amount amount-mono${amountText ? '' : ' is-empty'}`}
          data-testid="horizon-amount"
        >
          {symbol}{shown}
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

        {categoryChips && categoryChips.length > 0 ? (
          <div className="horizon-category-row" role="group" aria-label="Category">
            {categoryChips.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`horizon-form-chip${c.active ? ' is-active' : ''}`}
                aria-pressed={c.active}
                onClick={c.onClick}
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="horizon-form-chips">
          {chips.map((c) => (
            <button key={c.key} type="button" className="horizon-form-chip" data-testid={c.key} onClick={c.onClick}>
              {c.label}
            </button>
          ))}
        </div>

        <button type="button" className="horizon-more-details-link" data-testid="horizon-more-details" onClick={onMore}>
          More details
        </button>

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
