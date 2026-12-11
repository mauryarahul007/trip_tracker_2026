import React from 'react';
import { avatarColorForName } from '../utils/avatarColor';
import { initial } from '../utils/initials';

export type HorizonPlanRowModel = {
  key: string;
  fromName: string;
  fromAvatarUrl?: string | null;
  title: string;
  subtitle: string;
  /** Signed display amount including currency, without +/− prefix */
  amount: string;
  /** 1 owed to you, -1 you pay, 0 not you */
  sign: -1 | 0 | 1;
  onTap: () => void;
};

type Props = {
  rows: HorizonPlanRowModel[];
  onSettleUp?: () => void;
  /** When true, Settle up is a quiet text control (hero owns the primary CTA). */
  settleSecondary?: boolean;
  /** Compact Simplified / Direct control for calm desk. */
  simplify?: {
    isSimplified: boolean;
    onSimplified: () => void;
    onDirect: () => void;
    onHowItWorks: () => void;
  };
};

/**
 * Flutter HorizonSettlePlan — compact Balances settle list
 * (horizon_ledger.dart). Gated by enableWebVisualPolish on web.
 */
export function HorizonSettlePlan({ rows, onSettleUp, settleSecondary = false, simplify }: Props) {
  const header =
    rows.length === 0
      ? 'Settle plan · all square'
      : rows.length === 1
        ? 'Settle plan · 1 payment'
        : `Settle plan · ${rows.length} payments`;

  return (
    <div className="horizon-settle-plan" data-testid="horizon-settle-plan">
      <div className="horizon-settle-plan-head">
        <h2 className="horizon-settle-plan-title">{header}</h2>
        {rows.length > 0 && onSettleUp ? (
          <button
            type="button"
            className={`horizon-settle-plan-up${settleSecondary ? ' is-secondary' : ''}`}
            data-testid="horizon-settle-up"
            onClick={onSettleUp}
          >
            Settle up
          </button>
        ) : null}
      </div>

      {simplify ? (
        <div className="horizon-settle-plan-mode" data-testid="horizon-settle-mode">
          <div className="horizon-settle-plan-mode-seg" role="group" aria-label="Settlement mode">
            <button
              type="button"
              className={simplify.isSimplified ? 'is-active' : undefined}
              aria-pressed={simplify.isSimplified}
              onClick={simplify.onSimplified}
            >
              Simplified
            </button>
            <button
              type="button"
              className={!simplify.isSimplified ? 'is-active' : undefined}
              aria-pressed={!simplify.isSimplified}
              onClick={simplify.onDirect}
            >
              Direct
            </button>
          </div>
          <button type="button" className="horizon-settle-plan-mode-how" onClick={simplify.onHowItWorks}>
            How it works
          </button>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="horizon-settle-empty" data-testid="all-settled">
          <p className="horizon-settle-empty-title">All settled up</p>
          <p className="horizon-settle-empty-sub">Nobody owes anything.</p>
        </div>
      ) : (
        <div className="horizon-settle-plan-card">
          {rows.map((r, i) => (
            <React.Fragment key={r.key}>
              {i > 0 ? <div className="horizon-settle-plan-divider" aria-hidden /> : null}
              <button type="button" className="horizon-settle-plan-row" onClick={r.onTap}>
                {r.fromAvatarUrl ? (
                  <img src={r.fromAvatarUrl} alt="" className="horizon-settle-plan-avatar" loading="lazy" decoding="async" />
                ) : (
                  <span
                    className="horizon-settle-plan-avatar horizon-settle-plan-avatar-fallback"
                    style={{ background: avatarColorForName(r.fromName) }}
                  >
                    {initial(r.fromName)}
                  </span>
                )}
                <span className="horizon-settle-plan-copy">
                  <span className="horizon-settle-plan-row-title">{r.title}</span>
                  <span className="horizon-settle-plan-row-sub">{r.subtitle}</span>
                </span>
                <span
                  className={`horizon-settle-plan-amt amount-mono${
                    r.sign > 0 ? ' is-owed' : r.sign < 0 ? ' is-owe' : ' is-neutral'
                  }`}
                >
                  {r.sign > 0 ? '+' : r.sign < 0 ? '−' : ''}
                  {r.amount}
                </span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
