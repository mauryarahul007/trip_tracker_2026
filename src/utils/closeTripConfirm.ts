import type { ConfirmRequest } from '../components/ConfirmDialog';
import { formatAmount } from './currency';
import type { SettlementCloseoutSummary } from './settlement';

/** The "are you sure" shown before locking a trip, shared by Settings and Trip settings. */
export function closeTripConfirm(
  summary: SettlementCloseoutSummary,
  currencySymbol: string,
  onClose: () => void,
  onReview?: () => void
): ConfirmRequest {
  if (summary.isFullySettled) {
    return {
      title: 'Close & Lock Trip',
      message: 'All balances are settled! This locks the trip so no new expenses or members can be added. Existing data remains safe and viewable.',
      confirmLabel: 'Close Trip',
      onConfirm: onClose,
    };
  }
  const owed = `There is still ${formatAmount(summary.totalOutstanding, currencySymbol)} in unsettled balances across ${summary.unsettledMemberCount} member${summary.unsettledMemberCount === 1 ? '' : 's'}.`;
  if (onReview) {
    return {
      title: 'Outstanding Balances Remain',
      message: `${owed} We recommend reviewing and settling debts before closing. You can review balances now, or lock the trip if already settled off-app.`,
      confirmLabel: 'Review & Settle',
      onConfirm: onReview,
      tertiaryLabel: 'Close & Lock Anyway',
      onTertiary: onClose,
    };
  }
  return {
    title: 'Close Trip with Unsettled Balances',
    message: `${owed} Are you sure you want to lock this trip?`,
    confirmLabel: 'Close & Lock Anyway',
    danger: true,
    onConfirm: onClose,
  };
}
