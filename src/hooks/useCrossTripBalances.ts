import { useEffect, useMemo, useState } from 'react';
import type { Expense, Group, Member, Trip } from '../types';
import { useTripStore } from '../store/tripStore';
import { fetchAllExpensesForTrips } from '../services/tripApi';
import { calculateSettlements, isSettlementExpense } from '../utils/settlement';

export interface CrossTripBalances {
  // Net "you owe / you're owed" balance, summed per currency across every
  // trip the user belongs to. Grouped by currency rather than converted to
  // one number: FX rates drift, and a wrong blended total is worse than no
  // total for a money screen.
  byCurrency: Record<string, number>;
  // Sum of positive trip nets / absolute negative trip nets per currency
  // (Flutter tripNetPositions → Horizon Get/Pay pills). Same currency only
  // for display; never blended across FX.
  getByCurrency: Record<string, number>;
  payByCurrency: Record<string, number>;
  // Trip-wide settled state (no transfers needed among any member), keyed
  // by trip id. Not user-specific -- matches the "Settled" state shown in
  // the trip's own detail view.
  settledTripIds: Record<string, boolean>;
  // Total spending per trip id computed from all logged expenses.
  tripSpending: Record<string, number>;
  // Personal net per trip (positive = owed to you). 0 when settled or no membership.
  netByTripId: Record<string, number>;
}

function getLocalSpending(): Record<string, number> {
  const local = useTripStore.getState().expenses || [];
  const spending: Record<string, number> = {};
  local.forEach((exp) => {
    if (!isSettlementExpense(exp) && !exp.deletedAt) {
      spending[exp.tripId] = (spending[exp.tripId] || 0) + (Number(exp.amount) || 0);
    }
  });
  return spending;
}

type SpendRow = Pick<Expense, 'id' | 'tripId' | 'amount' | 'isSettlement' | 'deletedAt'>;

/**
 * Per-trip spend with each expense counted once: the server copy, plus local
 * expenses the server doesn't have yet (queued offline). Starting from the
 * local totals and then adding every server row counted each expense of an
 * already-opened trip twice ("Spent" doubled on the Journeys cards).
 */
export function sumTripSpending(server: SpendRow[], local: SpendRow[]): Record<string, number> {
  const byId = new Map(server.map((exp) => [exp.id, exp]));
  for (const exp of local) if (!byId.has(exp.id)) byId.set(exp.id, exp);
  const spending: Record<string, number> = {};
  byId.forEach((exp) => {
    if (!isSettlementExpense(exp) && !exp.deletedAt) {
      spending[exp.tripId] = (spending[exp.tripId] || 0) + (Number(exp.amount) || 0);
    }
  });
  return spending;
}

// Fetches fresh expenses server-side (not the possibly-partial local
// store) so a trip's true settled state is reflected even for trips the
// user hasn't opened this session -- the local zustand `expenses` store
// only holds a trip's full expense set once that trip has actually been
// opened, so computing balances from it for other trips can be wrong.
export function useCrossTripBalances(trips: Trip[], userId: string | null): CrossTripBalances {
  const [loaded, setLoaded] = useState<{ key: string; expenses: Expense[] } | null>(null);
  const members = useTripStore((s) => s.members);
  const groups = useTripStore((s) => s.groups);
  const tripIdsKey = trips.map((t) => t.id).join(',');
  const loadKey = `${userId ?? ''}|${tripIdsKey}`;

  useEffect(() => {
    if (!userId || !tripIdsKey || !navigator.onLine) {
      setLoaded(null);
      return;
    }
    let cancelled = false;
    fetchAllExpensesForTrips(tripIdsKey.split(','))
      .then((expenses) => { if (!cancelled) setLoaded({ key: loadKey, expenses }); })
      .catch(() => { if (!cancelled) setLoaded(null); });
    return () => { cancelled = true; };
  }, [tripIdsKey, userId, loadKey]);

  // Members and groups can arrive after the expenses (saved trips paint
  // first, the server copy follows), so the totals follow them too.
  return useMemo(
    () => (userId && loaded?.key === loadKey
      ? computeCrossTripBalances(trips, userId, members, groups, loaded.expenses)
      : {
          byCurrency: {},
          getByCurrency: {},
          payByCurrency: {},
          settledTripIds: {},
          tripSpending: getLocalSpending(),
          netByTripId: {},
        }),
    [trips, userId, members, groups, loaded, loadKey]
  );
}

export function computeCrossTripBalances(
  trips: Trip[],
  userId: string,
  members: Record<string, Member>,
  groups: Record<string, Group>,
  allExpenses: Expense[]
): CrossTripBalances {
  const byCurrency: Record<string, number> = {};
  const getByCurrency: Record<string, number> = {};
  const payByCurrency: Record<string, number> = {};
  const settledTripIds: Record<string, boolean> = {};
  const netByTripId: Record<string, number> = {};
  const tripSpending = sumTripSpending(allExpenses, useTripStore.getState().expenses || []);

  trips.forEach((trip) => {
    const tripGroups = Object.values(groups).filter((g) => trip.groupIds.includes(g.id));
    const { balances: tripBalances, transfers } = calculateSettlements(trip, members, allExpenses, tripGroups);
    settledTripIds[trip.id] = transfers.length === 0;

    const myMemberId = trip.memberIds.find((id) => members[id]?.linkedUserId === userId);
    if (!myMemberId) return;
    const mine = tripBalances.find((b) => b.memberId === myMemberId)?.balance ?? 0;
    netByTripId[trip.id] = Math.abs(mine) < 0.01 ? 0 : Number(mine.toFixed(2));
    if (Math.abs(mine) < 0.01) return;
    const cur = trip.baseCurrency;
    byCurrency[cur] = Number(((byCurrency[cur] || 0) + mine).toFixed(2));
    if (mine > 0) {
      getByCurrency[cur] = Number(((getByCurrency[cur] || 0) + mine).toFixed(2));
    } else {
      payByCurrency[cur] = Number(((payByCurrency[cur] || 0) + -mine).toFixed(2));
    }
  });
  return { byCurrency, getByCurrency, payByCurrency, settledTripIds, tripSpending, netByTripId };
}
