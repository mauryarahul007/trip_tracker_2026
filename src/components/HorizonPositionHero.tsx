import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

/**
 * Horizon trip Balances hero — port of Flutter HorizonPositionHero.
 * Night-navy card: eyebrow, big mono amount, optional caption, Your share / You paid / Total spent.
 * Calm desk: status, figure, optional who·amount, paid/share, Settle up, freshness.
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
  who = '',
  settleLabel = '',
  onSettle,
  onWhy,
  updatedLabel = '',
  receipt = '',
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
  /** Calm desk: "Upama ₹166.67 · Suyog ₹166.66" — names only with amounts. */
  who?: string;
  /** Calm desk primary settle CTA label. */
  settleLabel?: string;
  onSettle?: () => void;
  /** Opens the why-this-number sheet from the detail line. */
  onWhy?: () => void;
  /** Quiet "Updated …" under the card body. */
  updatedLabel?: string;
  /** Short settle receipt under the hero. */
  receipt?: string;
}) {
  const animated = useAnimatedNumber(countUp?.value ?? 0);
  const shownAmount = countUp ? countUp.format(animated) : amount;
  const amountColor =
    tone > 0 ? 'var(--horizon-success, #22C55E)' : tone < 0 ? 'var(--horizon-danger, #EF4444)' : '#FFFFFF';
  const toneClass = tone > 0 ? ' is-owed' : tone < 0 ? ' is-owe' : '';
  const hasNestedActions = Boolean(onSettle || onWhy);

  const inner = (
    <div className="horizon-position-hero-inner">
      <span className="horizon-position-hero-glow" aria-hidden="true" />
      <p className={`horizon-position-hero-eyebrow${calm ? toneClass : ''}`}>{calm ? eyebrow : eyebrow.toUpperCase()}</p>
      <div className="horizon-position-hero-amount-row">
        <span
          className="horizon-position-hero-amount amount-mono"
          data-testid="horizon-position-amount"
          style={calm ? undefined : { color: amountColor }}
        >
          {shownAmount}
        </span>
        {caption ? <span className={`horizon-position-hero-caption${calm ? '' : toneClass}`}>{caption}</span> : null}
        {who ? <span className="horizon-position-hero-who" data-testid="horizon-position-who">{who}</span> : null}
      </div>
      {detail ? (
        onWhy ? (
          <button
            type="button"
            className="horizon-position-hero-detail is-why"
            data-testid="horizon-position-why"
            onClick={(e) => {
              e.stopPropagation();
              onWhy();
            }}
          >
            {detail}
            <span className="horizon-position-hero-why-label">Why</span>
          </button>
        ) : (
          <p className="horizon-position-hero-detail">{detail}</p>
        )
      ) : null}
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
      {settleLabel && onSettle ? (
        <button
          type="button"
          className="horizon-position-hero-settle"
          data-testid="horizon-position-settle"
          onClick={(e) => {
            e.stopPropagation();
            onSettle();
          }}
        >
          {settleLabel}
        </button>
      ) : null}
      {updatedLabel ? (
        <p className="horizon-position-hero-updated" data-testid="horizon-position-updated">
          {updatedLabel}
        </p>
      ) : null}
      {receipt ? (
        <p className="horizon-position-hero-receipt" role="status" data-testid="horizon-position-receipt">
          {receipt}
        </p>
      ) : null}
    </div>
  );

  if (onTap && !hasNestedActions) {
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
    <div
      className={`horizon-position-hero${calm ? ' is-calm' : ''}`}
      data-testid="horizon-position"
      role="region"
      aria-label={`${eyebrow}: ${amount}`}
    >
      {inner}
    </div>
  );
}
