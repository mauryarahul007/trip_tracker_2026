import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItineraryItem } from '../types';

const server = vi.hoisted(() => ({ rows: [] as any[], error: null as { code: string; message: string } | null, upserts: [] as any[] }));
vi.mock('./supabaseClient', () => ({
  isMissingSupabaseEnv: false,
  supabase: {
    from: () => ({
      upsert: async (rows: any[], options: any) => {
        if (!server.error) server.upserts.push({ rows, options });
        return { error: server.error };
      },
      select: () => ({ eq: async () => ({ data: server.rows, error: null }) }),
    }),
  },
}));

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

const { flushItinerary, itemToRow, loadItinerary, pullItinerary, saveItineraryItems } = await import('./itinerarySync');

const stop = (id: string, patch: Partial<ItineraryItem> = {}): ItineraryItem => ({
  id,
  tripId: 't',
  date: '2026-01-01',
  title: id,
  updatedAt: 1,
  ...patch,
});

beforeEach(() => {
  store.clear();
  server.rows = [];
  server.error = null;
  server.upserts = [];
});

describe('itinerary sync', () => {
  it('keeps a change pending until the server accepts it', async () => {
    server.error = { code: '', message: 'offline' };
    saveItineraryItems('t', [stop('a')]);
    await flushItinerary();
    expect(server.upserts).toEqual([]);
    server.error = null;
    await flushItinerary();
    expect(server.upserts[0].rows.map((r: any) => r.id)).toEqual(['a']);
    await flushItinerary();
    expect(server.upserts).toHaveLength(1);
  });

  it('uploads stops kept only in this browser once, without overwriting shared ones', async () => {
    store.set('trip.itinerary.t', JSON.stringify([stop('a'), stop('old-random', { linkedExpenseId: 'e1' })]));
    store.set('trip_itinerary_t', JSON.stringify([stop('a')]));
    server.rows = [itemToRow(stop('a', { title: 'Shared title', updatedAt: 9 }))];
    const records = await pullItinerary('t');
    expect(server.upserts[0].options.ignoreDuplicates).toBe(true);
    expect(server.upserts[0].rows.map((r: any) => r.id)).toEqual(['a', 'x-e1']);
    expect(records.find((i) => i.id === 'a')?.title).toBe('Shared title');
    expect(store.has('trip.itinerary.t')).toBe(false);
    await pullItinerary('t');
    expect(server.upserts).toHaveLength(1);
  });

  it('takes removals from others but not over an unsent local edit', async () => {
    saveItineraryItems('t', [stop('a'), stop('b')]);
    await flushItinerary();
    server.error = { code: '', message: 'offline' };
    saveItineraryItems('t', [stop('b', { title: 'Mine', updatedAt: 2 })]);
    server.rows = [itemToRow(stop('a', { deletedAt: 5 })), itemToRow(stop('b', { title: 'Theirs' }))];
    await pullItinerary('t');
    const byId = Object.fromEntries(loadItinerary('t').map((i) => [i.id, i]));
    expect(byId.a.deletedAt).toBe(5);
    expect(byId.b.title).toBe('Mine');
  });
});
