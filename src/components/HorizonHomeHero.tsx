import { avatarColor } from '../utils/flutterAvatar';
import { triggerHaptic } from '../utils/haptics';

/**
 * Flutter HorizonPositionHero "progress flow": settle ring beside status, paid / share and travelers,
 * then who to pay and Settle up. Shown on trip Home (`enableWebTripHome`).
 */
export function HorizonHomeHero({
  eyebrow,
  amount,
  tone,
  settled,
  progress,
  stats,
  crew,
  who,
  onSettle,
}: {
  eyebrow: string;
  amount: string;
  /** > 0 owed to you, < 0 you owe, 0 neither. */
  tone: number;
  settled: boolean;
  /** 0..1 of the trip's settling already paid. */
  progress: number;
  stats: Array<{ label: string; value: string }>;
  crew: string[];
  who: Array<{ name: string; amount: string }>;
  onSettle?: () => void;
}) {
  const owe = !settled && tone < 0;
  const owed = !settled && tone > 0;
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const status = settled
    ? 'You are settled • All clear'
    : `${owe ? 'You owe' : owed ? 'Owed to you' : eyebrow} · ${amount}`;
  const caption = settled ? 'Settled' : owe ? 'You owe' : owed ? 'Owed' : 'Open';
  const crewLabel = settled ? `All ${crew.length} settled` : owe ? `${crew.length} open` : `${crew.length} members`;

  return (
    <div className={`home-hero${settled ? ' is-settled' : owe ? ' is-owe' : ''}`} data-testid="horizon-position" role="region" aria-label={status}>
      <div className="home-hero-main">
        <span className="home-hero-ring" style={{ ['--ring' as string]: `${pct}%` }} data-testid="horizon-position-progress">
          <span>
            <i aria-hidden="true">{settled ? '✓' : owe ? '↙' : '↗'}</i>
            <b>{pct}%</b>
            <small>{caption}</small>
          </span>
        </span>
        <div className="home-hero-info">
          <p className="home-hero-status" data-testid="horizon-position-amount">{status}</p>
          {stats.length > 0 && (
            <div className="home-hero-stats">
              {stats.map((s) => (
                <span key={s.label}>
                  <small>{s.label}</small>
                  <b className="amount-mono">{s.value}</b>
                </span>
              ))}
            </div>
          )}
          {crew.length > 0 && (
            <span className="home-hero-crew">
              {crew.slice(0, 3).map((name, i) => (
                <i key={`${name}-${i}`} aria-hidden="true" style={{ background: avatarColor(name) }}>{name.trim().charAt(0).toUpperCase()}</i>
              ))}
              <span>{crewLabel}</span>
            </span>
          )}
        </div>
      </div>
      {!settled && (who.length > 0 || onSettle) && (
        <div className="home-hero-foot">
          <span className="home-hero-who" data-testid="horizon-position-who">
            {who.length > 0 ? (
              <>
                <span>{who[0].name}{who.length > 1 ? ` +${who.length - 1} more` : ''}</span>
                <b className="amount-mono">{who[0].amount}</b>
              </>
            ) : (
              <span>{owe ? 'Open balance to pay' : 'Open balance to collect'}</span>
            )}
          </span>
          {onSettle && (
            <button
              type="button"
              className="home-hero-settle"
              data-testid="horizon-position-settle"
              onClick={() => {
                triggerHaptic('light');
                onSettle();
              }}
            >
              Settle up
            </button>
          )}
        </div>
      )}
    </div>
  );
}
