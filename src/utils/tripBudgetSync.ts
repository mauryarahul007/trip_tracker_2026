// Trip budget sync (migration 0125). The server's trips.budget is the source of truth; localStorage keeps an
// offline cache. Budgets set before 0125 lived only in this browser: they are uploaded once, then the server wins.

export interface BudgetReconcile {
  /** Budget to show for the trip. */
  budget: number | undefined;
  /** True when this browser's value must be sent with set_trip_budget (`budget` is the value; undefined clears). */
  upload: boolean;
}

/**
 * @param serverBudget trips.budget from the server (undefined when null or the column is not deployed yet)
 * @param stored the budget cached in this browser
 * @param migrated whether this browser's budget for the trip has already been handed to the server
 * @param pending whether an edit made here (offline, or before 0125 was deployed) has not reached the server yet
 */
export function reconcileServerBudget(
  serverBudget: number | undefined,
  stored: number | undefined,
  migrated: boolean,
  pending = false
): BudgetReconcile {
  const local = typeof stored === 'number' && stored > 0 ? stored : undefined;
  if (pending) return { budget: local, upload: true };
  if (typeof serverBudget === 'number' && serverBudget > 0) return { budget: serverBudget, upload: false };
  if (!migrated && local !== undefined) return { budget: local, upload: true };
  // Already handed over and the server has none: someone cleared it.
  return { budget: migrated ? undefined : local, upload: false };
}
