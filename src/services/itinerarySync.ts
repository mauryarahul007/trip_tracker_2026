import { supabase, isMissingSupabaseEnv } from './supabaseClient';
import { itineraryIdForExpense } from '../utils/itineraryFromExpenses';
import type { ItineraryItem, ItineraryCategory } from '../types';
import type { Database } from '../types/database';

/**
 * The shared trip plan (table trip_itinerary_items, migration 0127). This browser keeps every record, removed ones
 * included, plus a "pending" set of stops the server has not confirmed. Only the latest version of a stop is pending,
 * so writes cannot arrive out of order. Same table and rules as the Flutter app.
 */

type Row = Database['public']['Tables']['trip_itinerary_items']['Row'];
type Pending = Record<string, { item: ItineraryItem; insertOnly?: boolean }>;

const itemsKey = (tripId: string) => `trip.itinerary.v2.${tripId}`;
const legacyKeys = (tripId: string) => [`trip.itinerary.${tripId}`, `trip_itinerary_${tripId}`];
const PENDING_KEY = 'trip.itinerary.pending';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Failed to store the itinerary:', e);
  }
}

export const onPlan = (items: ItineraryItem[]) => items.filter((i) => !i.deletedAt);

export const itemToRow = (i: ItineraryItem): Row => ({
  id: i.id,
  trip_id: i.tripId,
  date: i.date,
  time: i.time || null,
  title: i.title,
  category: i.category ?? 'activity',
  location: i.location || null,
  notes: i.notes || null,
  completed: Boolean(i.completed),
  cost_estimate: i.costEstimate ?? null,
  linked_expense_id: i.linkedExpenseId || null,
  created_at: i.createdAt ?? 0,
  updated_at: i.updatedAt ?? 0,
  deleted_at: i.deletedAt ?? null,
});

export const rowToItem = (r: Row): ItineraryItem => ({
  id: r.id,
  tripId: r.trip_id,
  date: r.date,
  time: r.time ?? undefined,
  title: r.title,
  category: r.category as ItineraryCategory,
  location: r.location ?? undefined,
  notes: r.notes ?? undefined,
  completed: r.completed,
  costEstimate: r.cost_estimate == null ? undefined : Number(r.cost_estimate),
  linkedExpenseId: r.linked_expense_id ?? undefined,
  createdAt: Number(r.created_at),
  updatedAt: Number(r.updated_at),
  deletedAt: r.deleted_at == null ? undefined : Number(r.deleted_at),
});

const merge = (base: ItineraryItem[], over: ItineraryItem[]) => {
  const byId = new Map(base.map((i) => [i.id, i]));
  for (const i of over) byId.set(i.id, i);
  return [...byId.values()];
};

/** Every record for the trip. Stops an earlier version kept only in this browser are queued once for sharing. */
export function loadItinerary(tripId: string): ItineraryItem[] {
  let items = read<ItineraryItem[]>(itemsKey(tripId), []);
  const old = legacyKeys(tripId).flatMap((k) => read<ItineraryItem[]>(k, []));
  if (old.length > 0) {
    const have = new Set(items.map((i) => i.id));
    const pending = read<Pending>(PENDING_KEY, {});
    for (const i of old) {
      const item = { ...i, tripId, id: i.linkedExpenseId ? itineraryIdForExpense(i.linkedExpenseId) : i.id };
      if (have.has(item.id)) continue;
      have.add(item.id);
      items = [...items, item];
      pending[item.id] = { item, insertOnly: true }; // anything already shared wins
    }
    write(itemsKey(tripId), items);
    write(PENDING_KEY, pending);
    for (const k of legacyKeys(tripId)) localStorage.removeItem(k);
  }
  return items;
}

/** Saves locally, then shares. Returns every record for the trip. */
export function saveItineraryItems(tripId: string, changed: ItineraryItem[]): ItineraryItem[] {
  if (changed.length === 0) return loadItinerary(tripId);
  const all = merge(loadItinerary(tripId), changed);
  write(itemsKey(tripId), all);
  const pending = read<Pending>(PENDING_KEY, {});
  for (const item of changed) pending[item.id] = { item };
  write(PENDING_KEY, pending);
  void flushItinerary();
  return all;
}

let flushing: Promise<void> = Promise.resolve();

/** Sends what is pending, one flush at a time. A network failure leaves it pending for the next call. */
export function flushItinerary(): Promise<void> {
  flushing = flushing.then(send).catch((e) => console.warn('Itinerary sync failed:', e));
  return flushing;
}

async function send(): Promise<void> {
  if (isMissingSupabaseEnv || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  const batch = Object.values(read<Pending>(PENDING_KEY, {}));
  // One trip and kind per request, so a trip this account cannot write to never blocks the others.
  const groups = new Map<string, typeof batch>();
  for (const p of batch) {
    const key = `${p.item.tripId}|${Boolean(p.insertOnly)}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  for (const group of groups.values()) {
    const { error } = await supabase
      .from('trip_itinerary_items')
      .upsert(group.map((p) => itemToRow(p.item)), { ignoreDuplicates: Boolean(group[0].insertOnly) });
    // Bad data would fail forever, so it is dropped. Everything else is retried, including "not allowed" and
    // "no such trip": a trip created offline may simply not be uploaded yet.
    const rejected = error && error.code !== '23503' && /^(22|23)/.test(error.code ?? '');
    if (error && !rejected) continue;
    if (rejected) console.warn('Itinerary change rejected:', error.message);
    const now = read<Pending>(PENDING_KEY, {});
    for (const p of group) {
      if (now[p.item.id]?.item.updatedAt === p.item.updatedAt) delete now[p.item.id]; // unchanged since we sent it
    }
    write(PENDING_KEY, now);
  }
}

/** Sends pending changes, then takes the server's copy. Returns every record for the trip. */
export async function pullItinerary(tripId: string): Promise<ItineraryItem[]> {
  loadItinerary(tripId); // queues older browser-only stops first
  await flushItinerary();
  if (isMissingSupabaseEnv) return loadItinerary(tripId);
  const { data, error } = await supabase.from('trip_itinerary_items').select('*').eq('trip_id', tripId);
  if (error || !data) return loadItinerary(tripId);
  const pending = read<Pending>(PENDING_KEY, {});
  const fresh = data.map(rowToItem).filter((i) => !pending[i.id] || pending[i.id].insertOnly);
  const all = merge(loadItinerary(tripId), fresh);
  write(itemsKey(tripId), all);
  return all;
}

if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', () => void flushItinerary());
