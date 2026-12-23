import type { Expense, ItineraryCategory, ItineraryItem } from '../types';
import { isSettlementExpense } from './settlement';

/** Port of Flutter domain/logic/itinerary_from_expenses.dart. */

const CATEGORY_MAP: Record<string, ItineraryCategory> = {
  'cat-food': 'food',
  food: 'food',
  'cat-stay': 'lodging',
  stay: 'lodging',
  lodging: 'lodging',
  'cat-travel': 'transport',
  travel: 'transport',
  transport: 'transport',
  'cat-activities': 'sightseeing',
  activities: 'sightseeing',
  sightseeing: 'sightseeing',
};

export function isItineraryEligible(e: Expense): boolean {
  // Personal (excluded from totals) expenses stay off the plan: the plan is shared with the whole trip.
  return !e.deletedAt && !isSettlementExpense(e) && !e.excludeFromTotals && e.approvalStatus !== 'pending_approval' && e.title.trim() !== '';
}

export type ItinerarySyncResult = {
  /** The stops on the plan afterwards (removed ones left out). */
  activities: ItineraryItem[];
  /** Only the records that changed, to save and share. */
  writes: ItineraryItem[];
  added: number;
  updated: number;
  removed: number;
};

/** One id per expense, so two people building the plan end up with one stop. */
export const itineraryIdForExpense = (expenseId: string) => `x-${expenseId}`;

/**
 * Creates or refreshes one stop per expense. Manual stops are left alone, a
 * linked stop whose expense is gone is removed, and id, time, notes and the
 * done tick survive a refresh. A stop someone removed stays removed, unless
 * `revive` (an explicit Build). `existing` includes removed records;
 * `expenses` must belong to this trip only.
 */
export function syncItineraryFromExpenses({
  expenses,
  existing,
  tripId,
  now,
  revive = false,
}: {
  expenses: Expense[];
  existing: ItineraryItem[];
  tripId: string;
  now: number;
  revive?: boolean;
}): ItinerarySyncResult {
  const manual: ItineraryItem[] = [];
  const linked = new Map<string, ItineraryItem>();
  for (const item of existing) {
    if (!item.linkedExpenseId) {
      if (!item.deletedAt) manual.push(item);
    } else if (linked.get(item.linkedExpenseId)?.deletedAt ?? !linked.has(item.linkedExpenseId)) {
      linked.set(item.linkedExpenseId, item); // one stop per expense; a live one wins over a removed one
    }
  }

  let added = 0;
  let updated = 0;
  let removed = 0;
  const next: ItineraryItem[] = [];
  const writes: ItineraryItem[] = [];
  for (const e of expenses.filter(isItineraryEligible)) {
    const fields = {
      date: e.date,
      title: e.title.trim(),
      category: CATEGORY_MAP[e.category.trim().toLowerCase()] ?? ('other' as ItineraryCategory),
      location: (e.location?.placeName ?? e.location?.pendingName)?.trim() || undefined,
      costEstimate: e.amount,
    };
    const prev = linked.get(e.id);
    linked.delete(e.id);
    if (prev?.deletedAt && !revive) continue;
    let item: ItineraryItem;
    if (!prev) {
      item = { ...fields, id: itineraryIdForExpense(e.id), tripId, linkedExpenseId: e.id, completed: false, createdAt: now, updatedAt: now };
      added++;
    } else if (prev.deletedAt) {
      item = { ...prev, ...fields, deletedAt: undefined, updatedAt: now };
      added++;
    } else if ((Object.keys(fields) as Array<keyof typeof fields>).some((k) => prev[k] !== fields[k])) {
      item = { ...prev, ...fields, updatedAt: now };
      updated++;
    } else {
      next.push(prev);
      continue;
    }
    next.push(item);
    writes.push(item);
  }

  // Live linked stops whose expense is gone (or turned personal). The link is dropped, so the stop returns if
  // the expense does.
  for (const item of linked.values()) {
    if (item.deletedAt) continue;
    writes.push({ ...item, linkedExpenseId: undefined, deletedAt: now, updatedAt: now });
    removed++;
  }
  next.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

  return { activities: [...manual, ...next], writes, added, updated, removed };
}

export function itinerarySyncMessage({ added, updated, removed }: ItinerarySyncResult): string {
  const parts = [
    added > 0 ? `Added ${added}` : '',
    updated > 0 ? `Updated ${updated}` : '',
    removed > 0 ? `Removed ${removed}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Plan is up to date';
}
