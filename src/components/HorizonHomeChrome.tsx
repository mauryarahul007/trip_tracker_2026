import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { formatAmount, getCurrencySymbol } from '../utils/currency';

/** Flutter HorizonGreeting — time-of-day line over first name. */
export function HorizonGreeting({ name, now = new Date() }: { name: string; now?: Date }) {
  const hour = now.getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = name.trim().split(/[\s@]/)[0] || '';
  return (
    <div className="horizon-greeting" data-testid="horizon-greeting">
      <p className="horizon-greeting-hello">{hello}</p>
      {first ? <p className="horizon-greeting-name">{first}</p> : null}
    </div>
  );
}

export type HorizonNet = { currency: string; net: number };

/** Flutter HorizonBalanceHero — ACROSS N TRIPS + net + optional Get/Pay pills. */
export function HorizonBalanceHero({
  nets,
  tripCount,
  getAmount,
  payAmount,
  onTap,
  calm = false,
}: {
  nets: HorizonNet[];
  tripCount: number;
  /** Formatted Get pill amount when single-currency; null hides pills. */
  getAmount: string | null;
  payAmount: string | null;
  onTap: () => void;
  /** Calm desk: status first, amount without +/−. */
  calm?: boolean;
}) {
  const single = nets.length === 1 ? nets[0] : null;
  const animatedNet = useAnimatedNumber(single?.net ?? 0, 320);
  let amount: string;
  let caption = '';
  let status = '';
  let tone: 'owed' | 'owe' | 'neutral' = 'neutral';
  if (nets.length === 0) {
    amount = 'All square';
    status = "You're settled";
  } else if (nets.length > 1) {
    amount = `${nets.length} currencies`;
    status = 'Still open';
  } else if (animatedNet > 0) {
    const sym = getCurrencySymbol(nets[0].currency);
    amount = calm ? formatAmount(animatedNet, sym) : `+${formatAmount(animatedNet, sym)}`;
    caption = calm ? '' : 'owed to you';
    status = 'Owed to you';
    tone = 'owed';
  } else if (animatedNet < 0) {
    const sym = getCurrencySymbol(nets[0].currency);
    amount = calm ? formatAmount(-animatedNet, sym) : `−${formatAmount(-animatedNet, sym)}`;
    caption = calm ? '' : 'you owe';
    status = 'You owe';
    tone = 'owe';
  } else {
    amount = calm ? `${getCurrencySymbol(nets[0].currency)}0` : 'All square';
    status = "You're settled";
  }

  const across =
    tripCount === 1 ? 'Across 1 trip' : `Across ${tripCount} trips`;
  const eyebrow = calm ? status : across.toUpperCase();
  const aria = calm
    ? `${status}: ${amount} · ${across}`
    : `${across}: ${amount}${caption ? ` ${caption}` : ''}`;

  return (
    <button
      type="button"
      className={`horizon-balance-hero${calm ? ' is-calm' : ''}`}
      data-testid="horizon-balance-hero"
      onClick={onTap}
      aria-label={aria}
    >
      <span className="horizon-balance-hero-glow" aria-hidden="true" />
      <p className={`horizon-balance-hero-eyebrow${calm ? ` is-${tone}` : ''}`}>{eyebrow}</p>
      {calm ? <p className="horizon-balance-hero-across">{across}</p> : null}
      <div className="horizon-balance-hero-amount-row">
        <span
          className={`horizon-balance-hero-amount amount-mono horizon-balance-hero-amount-${tone}`}
          data-testid="horizon-hero-amount"
        >
          {amount}
        </span>
        {caption ? <span className="horizon-balance-hero-caption">{caption}</span> : null}
      </div>
      {getAmount != null && payAmount != null ? (
        <div className="horizon-balance-hero-pills">
          <span className="horizon-balance-hero-pill" data-testid="horizon-hero-get">
            ↓ Get {getAmount}
          </span>
          <span className="horizon-balance-hero-pill" data-testid="horizon-hero-pay">
            ↑ Pay {payAmount}
          </span>
        </div>
      ) : null}
    </button>
  );
}

/** Status + amount for the calm desk side panel. */
export function calmDeskMoneyBits(byCurrency: Record<string, number>): {
  status: string;
  amount: string;
  tone: 'owed' | 'owe' | 'neutral';
} {
  const nets = netsFromByCurrency(byCurrency);
  if (nets.length === 0) {
    return { status: "You're settled", amount: '', tone: 'neutral' };
  }
  if (nets.length > 1) {
    return { status: 'Still open', amount: `${nets.length} currencies`, tone: 'neutral' };
  }
  const sym = getCurrencySymbol(nets[0].currency);
  if (nets[0].net > 0) {
    return { status: 'Owed to you', amount: formatAmount(nets[0].net, sym), tone: 'owed' };
  }
  if (nets[0].net < 0) {
    return { status: 'You owe', amount: formatAmount(-nets[0].net, sym), tone: 'owe' };
  }
  return { status: "You're settled", amount: formatAmount(0, sym), tone: 'neutral' };
}

export type HorizonQuickActionItem = {
  key: string;
  label: string;
  tone: 'sky' | 'peach' | 'mint' | 'lilac';
  onClick: () => void;
};

/** Flutter HorizonQuickActions — New trip, Join code, Quick add, Settle. */
export function HorizonQuickActions({ actions }: { actions: HorizonQuickActionItem[] }) {
  return (
    <div className="horizon-quick-actions" data-testid="horizon-quick-actions" role="group" aria-label="Quick actions">
      {actions.map((a) => (
        <button
          key={a.key}
          type="button"
          className={`horizon-quick-action horizon-quick-action-${a.tone}`}
          onClick={a.onClick}
        >
          <span className="horizon-quick-action-icon" aria-hidden="true">
            {a.key === 'new' ? '+' : a.key === 'join' ? '#' : a.key === 'quick-add' ? '⚡' : '⚖'}
          </span>
          <span className="horizon-quick-action-label">{a.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Flutter empty home — soft tile + Where to first? */
export function HorizonEmptyHome({
  onStartTrip,
  onJoin,
  onDemo,
  destinationFirst = false,
  destination = '',
  onDestinationChange,
  autoFocus = false,
}: {
  onStartTrip: () => void;
  onJoin: () => void;
  onDemo?: () => void;
  /** Calm desk: destination on the card, one filled button, Join as text. */
  destinationFirst?: boolean;
  destination?: string;
  onDestinationChange?: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="horizon-empty-home" data-testid="horizon-empty">
      <div className="horizon-empty-tile" aria-hidden="true">
        <span className="horizon-empty-tile-icon">✈</span>
      </div>
      <h2 className="horizon-empty-title">Where to first?</h2>
      <p className="horizon-empty-body">Start a trip or join one with a code from your group.</p>
      {destinationFirst ? (
        <label className="horizon-empty-destination">
          <span className="sr-only">Destination</span>
          <input
            className="horizon-empty-destination-input"
            placeholder="Where to?"
            value={destination}
            autoFocus={autoFocus}
            onChange={(e) => onDestinationChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onStartTrip();
            }}
          />
        </label>
      ) : null}
      <button type="button" className="horizon-empty-primary" onClick={onStartTrip}>
        Start a trip
      </button>
      <button
        type="button"
        className={destinationFirst ? 'horizon-empty-text' : 'horizon-empty-secondary'}
        onClick={onJoin}
      >
        Join with code
      </button>
      {onDemo ? (
        <button type="button" className="horizon-empty-demo" onClick={onDemo}>
          or try a demo trip
        </button>
      ) : null}
    </div>
  );
}

/** One line for the desktop home panel. Same nets as the home hero. */
export function calmDeskOweLine(byCurrency: Record<string, number>): string {
  const nets = netsFromByCurrency(byCurrency);
  if (nets.length === 0) return "You're settled";
  if (nets.length > 1) return `${nets.length} currencies still open`;
  const sym = getCurrencySymbol(nets[0].currency);
  if (nets[0].net > 0) return `You're owed ${formatAmount(nets[0].net, sym)}`;
  return `You owe ${formatAmount(-nets[0].net, sym)}`;
}

/** Build nets list from byCurrency (skip near-zero). */
export function netsFromByCurrency(byCurrency: Record<string, number>): HorizonNet[] {
  return Object.entries(byCurrency)
    .filter(([, net]) => Math.abs(net) >= 0.01)
    .map(([currency, net]) => ({ currency, net }));
}
