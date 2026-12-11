import { useState } from 'react';
import type { Expense, Trip } from '../types';
import { buildHorizonBudgetPaceModel } from '../utils/horizonBudgetPace';
import { IconAlertCircle, IconChevronRight, IconEdit } from './Icons';
import { TripBudgetModal } from './TripBudgetModal';

type Props = {
  trip: Trip;
  expenses: Expense[];
  /** Calm desk settled trip: one quiet row, no bar. */
  quiet?: boolean;
};

/**
 * Flutter parity: HorizonBudgetPace under the Balances position hero
 * (horizon_ledger.dart). Shown when enableHorizonUi + enableWebVisualPolish.
 * Edit opens the shared TripBudgetModal (same as Spending breakdown).
 */
export function HorizonBudgetPace({ trip, expenses, quiet = false }: Props) {
  const model = buildHorizonBudgetPaceModel(trip, expenses);
  const [editing, setEditing] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`horizon-budget-pace${model.warn ? ' is-warn' : ''}${model.hasBudget ? '' : ' is-empty'}${quiet ? ' is-quiet' : ''}`}
        data-testid="horizon-budget-pace"
        onClick={() => setEditing(true)}
        aria-label={model.hasBudget ? 'Edit trip budget' : 'Set a budget'}
      >
        <div className="horizon-budget-pace-row">
          <span className="horizon-budget-pace-title">
            {model.hasBudget ? 'Budget pace' : 'Set a budget'}
          </span>
          {model.hasBudget && model.pill ? (
            <span className="horizon-budget-pace-trailing">
              <span className="horizon-budget-pace-pill" data-testid="horizon-budget-pill">
                {model.warn ? <IconAlertCircle size={14} aria-hidden /> : null}
                {model.pill}
              </span>
              <IconEdit size={16} className="horizon-budget-pace-edit" aria-hidden />
            </span>
          ) : (
            <IconChevronRight size={18} className="horizon-budget-pace-chevron" aria-hidden />
          )}
        </div>
        {!quiet && model.hasBudget ? (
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
        {!quiet ? <p className="horizon-budget-pace-caption">{model.caption}</p> : null}
      </button>

      <TripBudgetModal trip={trip} open={editing} onClose={() => setEditing(false)} />
    </>
  );
}
