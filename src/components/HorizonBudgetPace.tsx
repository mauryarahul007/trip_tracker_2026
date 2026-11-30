import React, { useState } from 'react';
import type { Expense, Trip } from '../types';
import { useTripStore } from '../store/tripStore';
import { triggerHaptic } from '../utils/haptics';
import { buildHorizonBudgetPaceModel } from '../utils/horizonBudgetPace';
import { IconAlertCircle, IconChevronRight, IconClose, IconCheck } from './Icons';

type Props = {
  trip: Trip;
  expenses: Expense[];
};

/**
 * Flutter parity: HorizonBudgetPace under the Balances position hero
 * (horizon_ledger.dart). Shown when enableHorizonUi + enableWebVisualPolish.
 */
export function HorizonBudgetPace({ trip, expenses }: Props) {
  const setTripBudget = useTripStore((s) => s.setTripBudget);
  const model = buildHorizonBudgetPaceModel(trip, expenses);
  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState(
    model.hasBudget ? String(Math.round(trip.budget ?? 0)) : '',
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const openEdit = () => {
    triggerHaptic('light');
    setInputValue(model.hasBudget ? String(Math.round(trip.budget ?? 0)) : '');
    setSaveError(null);
    setEditing(true);
  };

  const save = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      await setTripBudget(trip.id, undefined);
      triggerHaptic('success');
      setEditing(false);
      return;
    }
    const num = parseFloat(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      setSaveError('Enter a valid positive budget');
      triggerHaptic('warning');
      return;
    }
    await setTripBudget(trip.id, num);
    triggerHaptic('success');
    setEditing(false);
  };

  return (
    <>
      <button
        type="button"
        className={`horizon-budget-pace${model.warn ? ' is-warn' : ''}${model.hasBudget ? '' : ' is-empty'}`}
        data-testid="horizon-budget-pace"
        onClick={openEdit}
        aria-label={model.hasBudget ? 'Budget pace' : 'Set a budget'}
      >
        <div className="horizon-budget-pace-row">
          <span className="horizon-budget-pace-title">
            {model.hasBudget ? 'Budget pace' : 'Set a budget'}
          </span>
          {model.hasBudget && model.pill ? (
            <span className="horizon-budget-pace-pill" data-testid="horizon-budget-pill">
              {model.warn ? <IconAlertCircle size={14} aria-hidden /> : null}
              {model.pill}
            </span>
          ) : (
            <IconChevronRight size={18} className="horizon-budget-pace-chevron" aria-hidden />
          )}
        </div>
        {model.hasBudget ? (
          <div
            className="horizon-budget-pace-track"
            data-testid="horizon-budget-bar"
            role="progressbar"
            aria-valuenow={Math.round(model.fraction * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="horizon-budget-pace-fill"
              style={{ width: `${Math.round(model.fraction * 100)}%` }}
            />
          </div>
        ) : null}
        <p className="horizon-budget-pace-caption">{model.caption}</p>
      </button>

      {editing ? (
        <div className="horizon-budget-pace-modal" role="dialog" aria-modal="true" aria-label="Edit trip budget">
          <div className="horizon-budget-pace-modal-card">
            <div className="horizon-budget-pace-modal-head">
              <strong>Trip budget</strong>
              <button
                type="button"
                className="horizon-budget-pace-icon-btn"
                onClick={() => setEditing(false)}
                aria-label="Close"
              >
                <IconClose size={18} />
              </button>
            </div>
            <input
              type="number"
              inputMode="decimal"
              autoFocus
              placeholder="0"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setSaveError(null);
              }}
              className="horizon-budget-pace-input"
            />
            {saveError ? <p className="horizon-budget-pace-error">{saveError}</p> : null}
            <div className="horizon-budget-pace-modal-actions">
              {model.hasBudget ? (
                <button
                  type="button"
                  className="horizon-budget-pace-btn ghost"
                  onClick={async () => {
                    await setTripBudget(trip.id, undefined);
                    triggerHaptic('light');
                    setEditing(false);
                  }}
                >
                  Clear
                </button>
              ) : null}
              <button type="button" className="horizon-budget-pace-btn primary" onClick={() => void save()}>
                <IconCheck size={16} aria-hidden /> Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
