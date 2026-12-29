import { describe, it, expect, vi, beforeEach } from 'vitest';

type Result = { data: unknown; error: { code?: string; message: string } | null };
const requests: { table: string; select: string; range?: [number, number] }[] = [];
let answer: (req: (typeof requests)[number]) => Result;

vi.mock('./supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      const req: (typeof requests)[number] = { table, select: '' };
      const chain: Record<string, unknown> = {};
      for (const m of ['in', 'is', 'eq', 'order', 'ilike', 'limit']) chain[m] = () => chain;
      chain.select = (s: string) => { req.select = s; return chain; };
      chain.range = (a: number, b: number) => { req.range = [a, b]; return chain; };
      chain.then = (ok: (r: Result) => unknown, bad: (e: unknown) => unknown) => {
        requests.push(req);
        return Promise.resolve(answer(req)).then(ok, bad);
      };
      return chain;
    },
  },
}));

import { fetchAllExpensesForTrips, fetchMyTripGraph } from './tripApi';

const trip = { id: 't1', name: 'Goa', owner_id: 'u1', created_at: '2026-01-01', updated_at: '2026-01-01' };
const member = { id: 'm1', trip_id: 't1', name: 'Asha', linked_user_id: 'u1' };
const group = { id: 'g1', trip_id: 't1', name: 'Us' };

beforeEach(() => { requests.length = 0; });

describe('fetchMyTripGraph', () => {
  it('loads trips, members, groups and counts in one request', async () => {
    answer = () => ({
      data: [{ ...trip, expenses: [{ count: 3 }], members: [member], groups: [{ ...group, group_members: [{ group_id: 'g1', member_id: 'm1' }] }] }],
      error: null,
    });
    const graph = await fetchMyTripGraph();
    expect(requests).toHaveLength(1);
    expect(graph.trips[0]).toMatchObject({ id: 't1', memberIds: ['m1'], groupIds: ['g1'], expenseCount: 3 });
    expect(graph.members.m1.name).toBe('Asha');
    expect(graph.groups.g1.memberIds).toEqual(['m1']);
  });

  it('reads step by step when the server rejects the embed', async () => {
    answer = ({ table, select }) => {
      if (select.includes('members!')) return { data: null, error: { code: 'PGRST200', message: 'no relationship' } };
      if (table === 'trips') return { data: [{ ...trip, expenses: [{ count: 3 }] }], error: null };
      if (table === 'members') return { data: [member], error: null };
      if (table === 'groups') return { data: [group], error: null };
      return { data: [{ group_id: 'g1', member_id: 'm1' }], error: null };
    };
    const graph = await fetchMyTripGraph();
    expect(graph.trips[0]).toMatchObject({ memberIds: ['m1'], groupIds: ['g1'], expenseCount: 3 });
    expect(graph.groups.g1.memberIds).toEqual(['m1']);
  });

  it('does not repeat a request that failed for another reason', async () => {
    answer = () => ({ data: null, error: { code: '', message: 'Failed to fetch' } });
    await expect(fetchMyTripGraph()).rejects.toMatchObject({ message: 'Failed to fetch' });
    expect(requests).toHaveLength(1);
  });
});

describe('fetchAllExpensesForTrips', () => {
  it('keeps reading past the 1,000 row limit', async () => {
    const all = Array.from({ length: 2300 }, (_, i) => ({ id: `e${i}`, trip_id: 't1', amount: 1, created_at: '2026-01-01', updated_at: '2026-01-01' }));
    answer = ({ range }) => ({ data: all.slice(range![0], range![1] + 1), error: null });
    const expenses = await fetchAllExpensesForTrips(['t1']);
    expect(new Set(expenses.map((e) => e.id)).size).toBe(2300);
    expect(requests.map((r) => r.range)).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });
});
