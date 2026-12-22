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
  return !e.deletedAt && !isSettlementExpense(e) && e.approvalStatus !== 'pending_approval' && e.title.trim() !== '';
}

export type ItinerarySyncResult = {
  activities: ItineraryItem[];
  added: number;
  updated: number;
  removed: number;
};

/**
 * Creates or refreshes one stop per expense. Manual stops are left alone, a
 * linked stop whose expense is gone is removed, and id, time, notes and the
 * done tick survive a refresh. `expenses` must belong to this trip only.
 */
export function syncItineraryFromExpenses({
  expenses,
  existing,
  tripId,
  now,
  newId,
}: {
  expenses: Expense[];
  existing: ItineraryItem[];
  tripId: string;
  now: number;
  newId: () => string;
}): ItinerarySyncResult {
  const manual: ItineraryItem[] = [];
  const linked = new Map<string, ItineraryItem>();
  for (const item of existing) {
    if (!item.linkedExpenseId) manual.push(item);
    else if (!linked.has(item.linkedExpenseId)) linked.set(item.linkedExpenseId, item);
  }

  let added = 0;
  let updated = 0;
  const next: ItineraryItem[] = [];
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
    if (!prev) {
      next.push({ ...fields, id: newId(), tripId, linkedExpenseId: e.id, completed: false, createdAt: now, updatedAt: now });
      added++;
    } else if ((Object.keys(fields) as Array<keyof typeof fields>).some((k) => prev[k] !== fields[k])) {
      next.push({ ...prev, ...fields, updatedAt: now });
      updated++;
    } else {
      next.push(prev);
    }
  }
  next.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

  return { activities: [...manual, ...next], added, updated, removed: linked.size };
}

export function itinerarySyncMessage({ added, updated, removed }: ItinerarySyncResult): string {
  const parts = [
    added > 0 ? `Added ${added}` : '',
    updated > 0 ? `Updated ${updated}` : '',
    removed > 0 ? `Removed ${removed}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Plan is up to date';
}
