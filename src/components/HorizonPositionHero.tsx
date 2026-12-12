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
  detailItems,
  who = '',
  whoItems,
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
  /** Calm desk: status, figure, who, then a clean breakdown that explains the figure. */
  calm?: boolean;
  /** Calm desk fallback single-line detail (e.g. "Spent on this trip ₹ 500.00."). */
  detail?: string;
  /** Calm desk structured paid/share metric cells shown above a subtle hairline with the Why pill. */
  detailItems?: Array<{ label: string; value: string }>;
  /** Calm desk fallback string: "Upama ₹ 166.67 · Suyog ₹ 166.66". */
  who?: string;
  /** Calm desk structured counterparty items so wrapping only happens between people, never mid-amount. */
  whoItems?: Array<{ name: string; amount: string }>;
  /** Calm desk primary settle CTA label. */
  settleLabel?: string;
  onSettle?: () => void;
  /** Opens the why-this-number sheet from the detail row. */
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
  const amountSizeClass =
    shownAmount.length >= 15 ? ' is-very-long' : shownAmount.length >= 12 ? ' is-long' : '';
  const hasDetailItems = Boolean(detailItems && detailItems.length > 0);
  const hasDetail = hasDetailItems || Boolean(detail);
  const hasWhoItems = Boolean(whoItems && whoItems.length > 0);
  const hasNestedActions = Boolean(onSettle || onWhy);

  const detailContent = hasDetailItems ? (
    <span className="horizon-position-hero-detail-grid">
      {detailItems!.map((item) => (
        <span key={item.label} className="horizon-position-hero-detail-cell">
          <span className="horizon-position-hero-detail-label">{item.label}</span>
          <span className="horizon-position-hero-detail-value amount-mono">{item.value}</span>
        </span>
      ))}
    </span>
  ) : (
    <span className="horizon-position-hero-detail-text">{detail}</span>
  );

  const inner = (
    <div className="horizon-position-hero-inner">
      <span className="horizon-position-hero-glow" aria-hidden="true" />
      <p className={`horizon-position-hero-eyebrow${calm ? toneClass : ''}`}>{calm ? eyebrow : eyebrow.toUpperCase()}</p>
      <div className="horizon-position-hero-amount-row">
        <span
          className={`horizon-position-hero-amount amount-mono${amountSizeClass}`}
          data-testid="horizon-position-amount"
          style={calm ? undefined : { color: amountColor }}
        >
          {shownAmount}
        </span>
        {caption ? <span className={`horizon-position-hero-caption${calm ? '' : toneClass}`}>{caption}</span> : null}
        {hasWhoItems ? (
          <span className="horizon-position-hero-who" data-testid="horizon-position-who">
            {whoItems!.map((item, idx) => (
              <span key={`${item.name}-${idx}`} className="horizon-position-hero-who-item">
                {idx > 0 ? <span className="horizon-position-hero-who-sep" aria-hidden="true">·</span> : null}
                <span className="horizon-position-hero-who-pair">
                  <span className="horizon-position-hero-who-name">{item.name}</span>{' '}
                  <span className="horizon-position-hero-who-amount amount-mono">{item.amount}</span>
                </span>
              </span>
            ))}
          </span>
        ) : who ? (
          <span className="horizon-position-hero-who" data-testid="horizon-position-who">{who}</span>
        ) : null}
      </div>
      {hasDetail ? (
        onWhy ? (
          <button
            type="button"
            className={`horizon-position-hero-detail is-why${hasDetailItems ? ' is-structured' : ''}`}
            data-testid="horizon-position-why"
            onClick={(e) => {
              e.stopPropagation();
              onWhy();
            }}
          >
            {detailContent}
            <span className="horizon-position-hero-why-label">Why</span>
          </button>
        ) : (
          <div className={`horizon-position-hero-detail${hasDetailItems ? ' is-structured' : ''}`}>
            {detailContent}
          </div>
        )
      ) : null}
      {!hasDetail && stats.length > 0 ? (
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
