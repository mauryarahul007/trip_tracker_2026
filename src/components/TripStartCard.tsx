import { IconCheckCircle, IconPlus, IconShare } from './Icons';
import { formatAmount } from '../utils/currency';

type Props = {
  /** Travelers other than you who have actually joined (linked an account). */
  joinedCount: number;
  onInvite?: () => void;
  onAddExpense: () => void;
  /** Calm desk: night-green hero frame matching Balances. */
  calm?: boolean;
  currencySymbol?: string;
};

// enableCompactSummary: Summary for a trip with no expenses yet. Replaces a
// "settled at 0" hero that read as if the trip were already finished.
export function TripStartCard({
  joinedCount,
  onInvite,
  onAddExpense,
  calm = false,
  currencySymbol = '₹',
}: Props) {
  const invited = joinedCount > 0;

  if (calm) {
    return (
      <section className="trip-start-card is-calm" aria-labelledby="trip-start-title" data-testid="trip-start-calm">
        <div className="trip-start-hero horizon-position-hero is-calm">
          <div className="horizon-position-hero-inner">
            <p className="horizon-position-hero-eyebrow">Nothing logged yet</p>
            <div className="horizon-position-hero-amount-row">
              <span className="horizon-position-hero-amount amount-mono">{formatAmount(0, currencySymbol)}</span>
            </div>
            <p className="horizon-position-hero-detail">Add a shared cost to start the balance.</p>
            <button type="button" className="horizon-position-hero-settle" onClick={onAddExpense}>
              Add expense
            </button>
            {onInvite ? (
              <button type="button" className="trip-start-invite-text" onClick={onInvite}>
                Invite your group
              </button>
            ) : null}
          </div>
        </div>

        <ol className="trip-start-steps is-calm">
          <li className={`trip-start-step${invited ? ' is-done' : ''}`}>
            <span className="trip-start-step-num" aria-hidden="true">
              {invited ? <IconCheckCircle size={16} /> : '1'}
            </span>
            <span className="trip-start-step-text">
              <strong>Invite your group</strong>
              <span>{invited ? `${joinedCount} joined so far` : 'Share a link or QR so everyone can add expenses'}</span>
            </span>
          </li>
          <li className="trip-start-step">
            <span className="trip-start-step-num" aria-hidden="true">2</span>
            <span className="trip-start-step-text">
              <strong>Add the first expense</strong>
              <span>Tickets, the hotel, tonight's dinner</span>
            </span>
          </li>
        </ol>
      </section>
    );
  }

  return (
    <section className="trip-start-card" aria-labelledby="trip-start-title">
      <div className="trip-start-eyebrow">Boarding soon</div>
      <h2 id="trip-start-title" className="trip-start-title">Get this trip rolling</h2>
      <p className="trip-start-sub">Balances and charts show up here after the first expense.</p>

      <ol className="trip-start-steps">
        <li className={`trip-start-step${invited ? ' is-done' : ''}`}>
          <span className="trip-start-step-num" aria-hidden="true">
            {invited ? <IconCheckCircle size={16} /> : '1'}
          </span>
          <span className="trip-start-step-text">
            <strong>Invite your group</strong>
            <span>{invited ? `${joinedCount} joined so far` : 'Share a link or QR so everyone can add expenses'}</span>
          </span>
          {onInvite && (
            <button type="button" className="secondary-btn trip-start-step-btn" onClick={onInvite}>
              <IconShare size={14} className="icon-sm" /> {invited ? 'Invite more' : 'Invite'}
            </button>
          )}
        </li>
        <li className="trip-start-step">
          <span className="trip-start-step-num" aria-hidden="true">2</span>
          <span className="trip-start-step-text">
            <strong>Add the first expense</strong>
            <span>Tickets, the hotel, tonight's dinner: anything shared</span>
          </span>
          <button type="button" className="gradient-btn trip-start-step-btn" onClick={onAddExpense}>
            <IconPlus size={14} className="icon-sm" /> Add
          </button>
        </li>
      </ol>
    </section>
  );
}
