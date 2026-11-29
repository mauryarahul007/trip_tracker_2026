import { useRef, useState } from 'react';
import type { Transfer } from '../utils/settlement';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useEscapeKey } from '../utils/useEscapeKey';
import { triggerHaptic } from '../utils/haptics';
import { formatMoneyNumber } from '../utils/currency';
import { useTripStore } from '../store/tripStore';

type Props = {
  tripName: string;
  currencySymbol: string;
  transfers: Transfer[];
  isFullySettled: boolean;
  showCloseoutPulse?: boolean;
  onGoToBalances: () => void;
  onLockTrip: () => void;
  onPulse?: (answer: 'yes' | 'no' | 'skip') => void;
  onOpenWrapped?: () => void;
  onClose: () => void;
};

export function TripCloseoutModal({
  tripName,
  currencySymbol,
  transfers,
  isFullySettled,
  showCloseoutPulse = false,
  onGoToBalances,
  onLockTrip,
  onPulse,
  onOpenWrapped,
  onClose,
}: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [locked, setLocked] = useState(false);
  const [pulseAsked, setPulseAsked] = useState(false);
  const isHorizonUi = useTripStore((s) => s.isFeatureEnabled('enableHorizonUi', { tripId: s.activeTripId || undefined }));
  useFocusTrap(sheetRef, true, false, onClose);
  useEscapeKey(true, onClose);

  const outstanding = transfers.reduce((sum, t) => sum + t.amount, 0);
  const openPayments = transfers.length;

  const handleFreezeAndClose = () => {
    triggerHaptic('medium');
    onLockTrip();
    if (showCloseoutPulse && onPulse) {
      setLocked(true);
      setPulseAsked(true);
      return;
    }
    if (onOpenWrapped) {
      onClose();
      onOpenWrapped();
      return;
    }
    setLocked(true);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="closeout-title"
        className={`glass-card fade-in modal-sheet${isHorizonUi ? ' horizon-closeout' : ''}`}
        data-testid={isHorizonUi ? 'horizon-closeout' : undefined}
        style={{ maxWidth: '400px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="closeout-title" style={{ fontSize: '17px', marginBottom: '8px' }}>
          {locked ? 'Trip locked' : isHorizonUi ? 'Close out' : `Close out ${tripName}`}
        </h3>

        {!locked ? (
          <>
            {isHorizonUi ? (
              <>
                <ul className="horizon-closeout-list">
                  <li className="horizon-closeout-row">
                    <div>
                      <strong>{openPayments} payment{openPayments === 1 ? '' : 's'} still open</strong>
                      <p>{isFullySettled ? 'Everyone is settled.' : `${currencySymbol}${formatMoneyNumber(outstanding, currencySymbol)} still to clear.`}</p>
                    </div>
                    {!isFullySettled && (
                      <button
                        type="button"
                        className="horizon-closeout-link"
                        onClick={() => {
                          triggerHaptic('light');
                          onGoToBalances();
                          onClose();
                        }}
                      >
                        Settle
                      </button>
                    )}
                  </li>
                  <li className="horizon-closeout-row">
                    <div>
                      <strong>Freeze note</strong>
                      <p>Closing freezes the trip so nobody adds more expenses.</p>
                    </div>
                  </li>
                </ul>
                <div className="u-col-8">
                  <button type="button" className="gradient-btn" onClick={handleFreezeAndClose}>
                    Freeze and close
                  </button>
                  <button type="button" className="secondary-btn" onClick={onClose}>
                    Not now
                  </button>
                </div>
              </>
            ) : (
              <>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              {isFullySettled
                ? 'Everyone is settled. Lock the trip so nobody adds more expenses.'
                : `${currencySymbol}${outstanding.toLocaleString(undefined, { maximumFractionDigits: 2 })} still outstanding across ${transfers.length} transfer${transfers.length === 1 ? '' : 's'}.`}
            </p>

            {!isFullySettled && (
              <ul style={{ margin: '0 0 16px', paddingLeft: '18px', fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {transfers.slice(0, 6).map((t) => (
                  <li key={`${t.fromMemberId}-${t.toMemberId}`}>
                    {t.fromLabel} → {t.toLabel} {currencySymbol}{formatMoneyNumber(t.amount, currencySymbol)}
                  </li>
                ))}
              </ul>
            )}

            <div className="u-col-8">
              {!isFullySettled && (
                <button
                  type="button"
                  className="gradient-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    onGoToBalances();
                    onClose();
                  }}
                >
                  Review & settle
                </button>
              )}
              <button
                type="button"
                className={isFullySettled ? 'gradient-btn' : 'secondary-btn'}
                onClick={handleFreezeAndClose}
              >
                {isFullySettled ? 'Lock trip' : 'Lock anyway'}
              </button>
              <button type="button" className="secondary-btn" onClick={onClose}>
                Not now
              </button>
            </div>
              </>
            )}
          </>
        ) : pulseAsked ? (
          <>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Would you use Trip Tracker for the next trip with this group?
            </p>
            <div className="u-col-8">
              <button
                type="button"
                className="gradient-btn"
                onClick={() => {
                  triggerHaptic('success');
                  onPulse?.('yes');
                  if (onOpenWrapped) {
                    onClose();
                    onOpenWrapped();
                    return;
                  }
                  setPulseAsked(false);
                }}
              >
                Yes
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  triggerHaptic('light');
                  onPulse?.('no');
                  if (onOpenWrapped) {
                    onClose();
                    onOpenWrapped();
                    return;
                  }
                  setPulseAsked(false);
                }}
              >
                Not this group
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  onPulse?.('skip');
                  if (onOpenWrapped) {
                    onClose();
                    onOpenWrapped();
                    return;
                  }
                  setPulseAsked(false);
                }}
              >
                Skip
              </button>
            </div>
          </>
        ) : (
          <>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              This trip is closed. Reopen it from Settings if you need to add something later.
            </p>
            <div className="u-col-8">
              {onOpenWrapped && (
                <button
                  type="button"
                  className="gradient-btn"
                  onClick={() => {
                    onClose();
                    onOpenWrapped();
                  }}
                >
                  See your trip recap
                </button>
              )}
              <button type="button" className="secondary-btn" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
