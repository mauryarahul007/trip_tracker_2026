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
}) {
  const animated = useAnimatedNumber(countUp?.value ?? 0);
  const shownAmount = countUp ? countUp.format(animated) : amount;
  const amountColor =
    tone > 0 ? 'var(--horizon-success, #22C55E)' : tone < 0 ? 'var(--horizon-danger, #EF4444)' : '#FFFFFF';

  const inner = (
    <div className="horizon-position-hero-inner">
      <span className="horizon-position-hero-glow" aria-hidden="true" />
      <p className="horizon-position-hero-eyebrow">{eyebrow.toUpperCase()}</p>
      <div className="horizon-position-hero-amount-row">
        <span className="horizon-position-hero-amount amount-mono" data-testid="horizon-position-amount" style={{ color: amountColor }}>
          {shownAmount}
        </span>
        {caption ? <span className="horizon-position-hero-caption">{caption}</span> : null}
      </div>
      {stats.length > 0 ? (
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
        className="horizon-position-hero"
        data-testid="horizon-position"
        onClick={onTap}
        aria-label={`${eyebrow}: ${amount}${caption ? ` ${caption}` : ''}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className="horizon-position-hero" data-testid="horizon-position" role="region" aria-label={`${eyebrow}: ${amount}`}>
      {inner}
    </div>
  );
}
