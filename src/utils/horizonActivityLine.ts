import type { AppNotification } from '../types';
import { formatAmount, getCurrencySymbol } from './currency';
import { getNotificationHeadline } from './notificationText';

export type HorizonActivityLine = {
  title: string;
  sub: string;
  actor: string | null;
};

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay === 1) return 'yesterday';
  return `${diffDay}d ago`;
}

/** Flutter `_horizonLine` — "Asha added Dinner" over "₹900 · 6:40 PM". */
export function horizonActivityLine(notification: AppNotification): HorizonActivityLine | null {
  const d = notification.data;
  const type = d?.type;
  const expenseTitle = d?.expenseTitle?.trim();
  if (!type || !expenseTitle || !type.startsWith('expense_')) return null;

  const actor = d?.actorName?.trim() || null;
  const title = (() => {
    switch (type) {
      case 'expense_added':
        return actor ? `${actor} added ${expenseTitle}` : `${expenseTitle} added`;
      case 'expense_refunded':
        return actor ? `${actor} refunded ${expenseTitle}` : `Refund on ${expenseTitle}`;
      case 'expense_deleted':
        return actor ? `${actor} deleted ${expenseTitle}` : `${expenseTitle} was deleted`;
      case 'expense_updated':
        return `${expenseTitle} was edited`;
      case 'expense_restored':
        return `${expenseTitle} was restored`;
      default:
        return null;
    }
  })();
  if (!title) return null;

  const when = formatActivityWhen(notification.createdAt);
  const amountRaw = d?.amount;
  const amount = amountRaw != null && amountRaw !== '' ? Number(amountRaw) : NaN;
  const currency = d?.currency || '';
  const sub =
    Number.isFinite(amount) && currency
      ? `${formatAmount(amount, getCurrencySymbol(currency))} · ${when}`
      : when;

  return { title, sub, actor };
}

/** Fallback Horizon sub when `_horizonLine` does not apply: "Expense added · 2h ago". */
export function horizonActivityFallbackSub(notification: AppNotification): string {
  const headline = getNotificationHeadline(notification.data?.type);
  return `${headline} · ${relativeTime(notification.createdAt)}`;
}

function formatActivityWhen(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return relativeTime(iso);
  const now = new Date();
  const sameDay =
    at.getFullYear() === now.getFullYear() &&
    at.getMonth() === now.getMonth() &&
    at.getDate() === now.getDate();
  if (!sameDay) return relativeTime(iso);
  return at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
