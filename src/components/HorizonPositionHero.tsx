import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

/**
 * Horizon trip Balances hero — port of Flutter HorizonPositionHero.
 * Night-navy card: eyebrow, big mono amount, optional caption, Your share / You paid / Total spent.
 * Same numbers as the Calm boarding pass; only the layout changes.
 */
export function HorizonPositionHero({
  eyebrow,
  amount,
  caption,
  tone,
  stats,
  onTap,
  countUp,
  calm = false,
  detail = '',
}: {
  eyebrow: string;
  amount: string;
  caption: string;
  /** > 0 owed (green), < 0 owe (red), 0 neutral (white). */
  tone: number;
  stats: Array<{ label: string; value: string }>;
  onTap?: () => void;
  /** Tween the headline when the balance changes. `amount` stays the accessible value. */
  countUp?: { value: number; format: (value: number) => string };
  /** Calm desk: status, figure, who, then one line that explains the figure. */
  calm?: boolean;
  /** Calm desk: "You paid ₹500. Your share is ₹167." Replaces the three columns. */
  detail?: string;
}) {
  const animated = useAnimatedNumber(countUp?.value ?? 0);
  const shownAmount = countUp ? countUp.format(animated) : amount;
  const amountColor =
    tone > 0 ? 'var(--horizon-success, #22C55E)' : tone < 0 ? 'var(--horizon-danger, #EF4444)' : '#FFFFFF';
  const toneClass = tone > 0 ? ' is-owed' : tone < 0 ? ' is-owe' : '';
  const showFigure = !(calm && tone === 0);

  const inner = (
    <div className="horizon-position-hero-inner">
      <span className="horizon-position-hero-glow" aria-hidden="true" />
      <p className={`horizon-position-hero-eyebrow${calm ? toneClass : ''}`}>{calm ? eyebrow : eyebrow.toUpperCase()}</p>
      {showFigure || caption ? (
      <div className="horizon-position-hero-amount-row">
        {showFigure ? (
        <span
          className="horizon-position-hero-amount amount-mono"
          data-testid="horizon-position-amount"
          style={calm ? undefined : { color: amountColor }}
        >
          {shownAmount}
        </span>
        ) : null}
        {caption ? <span className={`horizon-position-hero-caption${calm ? '' : toneClass}`}>{caption}</span> : null}
      </div>
      ) : null}
      {detail ? <p className="horizon-position-hero-detail">{detail}</p> : null}
      {!detail && stats.length > 0 ? (
        <div className="horizon-position-hero-stats">
          {stats.map((s) => (
            <div
              key={s.label}
              className={`horizon-position-hero-stat${s.label === 'Total spent' ? ' horizon-position-hero-stat--muted' : ''}`}
            >
              <span className="horizon-position-hero-stat-label">{s.label}</span>
              <span className="horizon-position-hero-stat-value amount-mono">{s.value}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );

  if (onTap) {
    return (
      <button
        type="button"
        className={`horizon-position-hero${calm ? ' is-calm' : ''}`}
        data-testid="horizon-position"
        onClick={onTap}
        aria-label={`${eyebrow}: ${amount}${caption ? ` ${caption}` : ''}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className={`horizon-position-hero${calm ? ' is-calm' : ''}`} data-testid="horizon-position" role="region" aria-label={`${eyebrow}: ${amount}`}>
      {inner}
    </div>
  );
}
