import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Trip } from '../types';
import { getCurrencySymbol } from '../utils/currency';
import { getCalendarDayDiff, toLocalDateString } from '../utils/budgetPacing';
import { useTripStore } from '../store/tripStore';
import { triggerHaptic } from '../utils/haptics';
import { IconWallet, IconClose, IconCheck } from './Icons';

const PRESETS = [5000, 10000, 25000] as const;

type Props = {
  trip: Trip;
  open: boolean;
  onClose: () => void;
  /** Prefill when opening; defaults to current trip.budget */
  initialValue?: string;
};

function tripDayCount(trip: Trip): number {
  if (!trip.startDate || !trip.endDate) return 1;
  return getCalendarDayDiff(toLocalDateString(trip.startDate), toLocalDateString(trip.endDate));
}

/**
 * Shared Set Trip Budget dialog (Balances pace + Spending breakdown).
 * Matches the professional BudgetPacingCard modal: wallet title, day copy,
 * currency-prefixed input, quick-add chips, Clear / Cancel / Save Budget.
 */
export function TripBudgetModal({ trip, open, onClose, initialValue }: Props) {
  const setTripBudget = useTripStore((s) => s.setTripBudget);
  const currencySymbol = getCurrencySymbol(trip.baseCurrency || 'INR');
  const hasBudget = typeof trip.budget === 'number' && Number.isFinite(trip.budget) && trip.budget > 0;
  const days = tripDayCount(trip);

  const [inputValue, setInputValue] = useState(
    initialValue ?? (hasBudget ? String(Math.round(trip.budget as number)) : ''),
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setInputValue(initialValue ?? (hasBudget ? String(Math.round(trip.budget as number)) : ''));
    setSaveError(null);
  }, [open, trip.id, trip.budget, hasBudget, initialValue]);

  if (!open) return null;

  const close = () => {
    setSaveError(null);
    onClose();
  };

  const save = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      await setTripBudget(trip.id, undefined);
      triggerHaptic('success');
      close();
      return;
    }
    const num = parseFloat(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      setSaveError('Please enter a valid positive budget amount');
      triggerHaptic('warning');
      return;
    }
    await setTripBudget(trip.id, num);
    triggerHaptic('success');
    close();
  };

  const clear = async () => {
    await setTripBudget(trip.id, undefined);
    triggerHaptic('light');
    close();
  };

  const addPreset = (amount: number) => {
    triggerHaptic('light');
    const curr = parseFloat(inputValue) || 0;
    setInputValue(String(Math.round(curr + amount)));
    setSaveError(null);
  };

  return createPortal(
    <div
      className="trip-budget-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Set trip budget"
      data-testid="trip-budget-modal"
      onClick={close}
    >
      <div className="trip-budget-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="trip-budget-modal-head">
          <div className="trip-budget-modal-title-row">
            <IconWallet size={19} className="trip-budget-modal-wallet" aria-hidden />
            <h3 className="trip-budget-modal-title">Set Trip Budget</h3>
          </div>
          <button type="button" className="trip-budget-modal-icon-btn" onClick={close} aria-label="Close">
            <IconClose size={18} />
          </button>
        </div>

        <p className="trip-budget-modal-copy">
          Set your target spending budget for <strong>{trip.name}</strong> ({days} day
          {days === 1 ? '' : 's'}). Stored on this device only.
        </p>

        <div className={`trip-budget-modal-input-wrap${saveError ? ' is-error' : ''}`}>
          <span className="trip-budget-modal-currency" aria-hidden>
            {currencySymbol}
          </span>
          <input
            type="number"
            inputMode="decimal"
            autoFocus
            placeholder="0"
            value={inputValue}
            className="trip-budget-modal-input"
            onChange={(e) => {
              setInputValue(e.target.value);
              setSaveError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void save();
              }
            }}
          />
        </div>

        {saveError ? <p className="trip-budget-modal-error">{saveError}</p> : null}

        <div className="trip-budget-modal-presets">
          <span className="trip-budget-modal-presets-label">Quick add:</span>
          {PRESETS.map((amount) => (
            <button
              key={amount}
              type="button"
              className="trip-budget-modal-preset"
              onClick={() => addPreset(amount)}
            >
              +{currencySymbol} {amount.toLocaleString()}
            </button>
          ))}
        </div>

        <div className="trip-budget-modal-actions">
          {hasBudget ? (
            <button type="button" className="trip-budget-modal-btn clear" onClick={() => void clear()}>
              Clear
            </button>
          ) : null}
          <button type="button" className="trip-budget-modal-btn cancel" onClick={close}>
            Cancel
          </button>
          <button type="button" className="trip-budget-modal-btn save" onClick={() => void save()}>
            <IconCheck size={15} aria-hidden /> Save Budget
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
