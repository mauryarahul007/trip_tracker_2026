import type { Expense, Trip } from '../types';
import { formatAmount, getCurrencySymbol } from './currency';
import { calculateBudgetPacing } from './budgetPacing';

export type HorizonBudgetPaceModel = {
  hasBudget: boolean;
  /** 0..1 of budget used */
  fraction: number;
  /** e.g. "81% used, day 4/7" */
  pill: string;
  /** e.g. "₹ 11,380 left · about ₹ 3,790 a day" */
  caption: string;
  /** Spending ahead of calendar share or over budget */
  warn: boolean;
};

/**
 * Flutter-matching props for HorizonBudgetPace (ledger_tab.dart).
 * Math reuses calculateBudgetPacing; copy matches Flutter l10n.
 */
export function buildHorizonBudgetPaceModel(
  trip: Trip,
  expenses: Expense[],
): HorizonBudgetPaceModel {
  const symbol = getCurrencySymbol(trip.baseCurrency || 'INR');
  const pacing = calculateBudgetPacing(trip, expenses, { currencySymbol: symbol });
  const money = (n: number) => formatAmount(Math.max(0, Math.round(n)), symbol);

  if (!pacing.hasBudget) {
    return {
      hasBudget: false,
      fraction: 0,
      pill: '',
      caption: 'See how fast the trip is spending.',
      warn: false,
    };
  }

  const used = pacing.budgetUsedPercent;
  const over = pacing.totalSpent > pacing.totalBudget;
  const dayShare =
    pacing.totalTripDays > 0 ? pacing.elapsedDays / pacing.totalTripDays : 0;
  const spentShare =
    pacing.totalBudget > 0 ? pacing.totalSpent / pacing.totalBudget : 0;
  const ahead = pacing.isOngoing && spentShare > dayShare + 0.05;

  const pill = pacing.isOngoing && pacing.totalTripDays > 0
    ? `${used}% used, day ${pacing.elapsedDays}/${pacing.totalTripDays}`
    : `${used}% used`;

  let caption: string;
  if (over) {
    caption = `${money(pacing.totalSpent - pacing.totalBudget)} over budget`;
  } else if (pacing.isOngoing && pacing.remainingDays > 0) {
    caption = `${money(pacing.remainingBudget)} left · about ${money(pacing.adjustedDailyAllowance)} a day`;
  } else {
    caption = `${money(pacing.remainingBudget)} left`;
  }

  return {
    hasBudget: true,
    fraction: Math.min(1, Math.max(0, spentShare)),
    pill,
    caption,
    warn: over || ahead,
  };
}
