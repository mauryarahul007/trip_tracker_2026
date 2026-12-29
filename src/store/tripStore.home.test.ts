import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Member, Trip } from '../types';

const api = vi.hoisted(() => ({
  fetchMyTripGraph: vi.fn(),
  fetchExpensesForTrip: vi.fn(),
  fetchCategoriesForTrip: vi.fn(),
  fetchMutedTripIds: vi.fn(),
}));

vi.mock('../services/tripApi', async () => ({
  ...(await vi.importActual<typeof import('../services/tripApi')>('../services/tripApi')),
  ...api,
}));
vi.mock('../services/featureFlagApi', async () => ({
  ...(await vi.importActual<typeof import('../services/featureFlagApi')>('../services/featureFlagApi')),
  fetchResolvedFeatureFlags: vi.fn().mockResolvedValue(null),
}));
vi.mock('../services/supabaseClient', () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return {
    isMissingSupabaseEnv: false,
    supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@x.co', user_metadata: {} } } } }) },
      channel: () => channel,
      removeChannel: vi.fn(),
    },
  };
});

import { useTripStore } from './tripStore';
import { mergeHomeGraph } from '../utils/tripCollabMerge';

const trip = (id: string, extra: Partial<Trip> = {}) =>
  ({ id, name: id, memberIds: [], groupIds: [], baseCurrency: 'INR', ...extra }) as unknown as Trip;
const graph = (...trips: Trip[]) => ({ trips, members: {}, groups: {} });
const ids = () => useTripStore.getState().trips.map((t) => t.id);

beforeEach(() => {
  vi.stubGlobal('window', { addEventListener: vi.fn() });
  vi.stubGlobal('navigator', { onLine: true });
  Object.values(api).forEach((m) => m.mockReset());
  api.fetchExpensesForTrip.mockResolvedValue([]);
  api.fetchCategoriesForTrip.mockResolvedValue([]);
  api.fetchMutedTripIds.mockResolvedValue([]);
  useTripStore.setState({
    initialized: false, homeRefreshing: false, cachedTripsUserId: null, trips: [], members: {}, groups: {},
    expenses: [], syncQueue: [], activeTripId: null, storageError: null,
  });
});

describe('initialize', () => {
  it('shows the same account\'s saved trips before the server answers, then the server copy', async () => {
    let answer!: (g: unknown) => void;
    api.fetchMyTripGraph.mockReturnValue(new Promise((r) => { answer = r; }));
    useTripStore.setState({ trips: [trip('old')], cachedTripsUserId: 'u1' });
    const done = useTripStore.getState().initialize();
    await vi.waitFor(() => expect(useTripStore.getState().initialized).toBe(true));
    expect(ids()).toEqual(['old']);
    expect(useTripStore.getState().homeRefreshing).toBe(true);
    answer(graph(trip('new')));
    await done;
    expect(ids()).toEqual(['new']);
    expect(useTripStore.getState().homeRefreshing).toBe(false);
  });

  it.each([['another account', 'someone-else'], ['an unknown account', null]])(
    'keeps trips saved by %s behind the loader', async (_, owner) => {
      let answer!: (g: unknown) => void;
      api.fetchMyTripGraph.mockReturnValue(new Promise((r) => { answer = r; }));
      useTripStore.setState({ trips: [trip('private')], cachedTripsUserId: owner });
      const done = useTripStore.getState().initialize();
      await vi.waitFor(() => expect(api.fetchMyTripGraph).toHaveBeenCalled());
      expect(useTripStore.getState().initialized).toBe(false);
      answer(graph(trip('mine')));
      await done;
      expect(ids()).toEqual(['mine']);
      expect(useTripStore.getState().cachedTripsUserId).toBe('u1');
    });

  it('reads again when a trip was edited while the server copy was on its way', async () => {
    useTripStore.setState({ trips: [trip('t1')], cachedTripsUserId: 'u1' });
    api.fetchMyTripGraph.mockImplementationOnce(async () => {
      useTripStore.setState({ trips: [trip('t1', { name: 'Renamed' })] });
      return graph(trip('t1'));
    });
    api.fetchMyTripGraph.mockResolvedValue(graph(trip('t1', { name: 'Renamed' })));
    await useTripStore.getState().initialize();
    expect(api.fetchMyTripGraph).toHaveBeenCalledTimes(2);
    expect(useTripStore.getState().trips[0].name).toBe('Renamed');
  });

  it('keeps the saved trips on screen when the refresh fails', async () => {
    useTripStore.setState({ trips: [trip('t1')], cachedTripsUserId: 'u1' });
    api.fetchMyTripGraph.mockRejectedValue(new Error('down'));
    await useTripStore.getState().initialize();
    expect(ids()).toEqual(['t1']);
    expect(useTripStore.getState().homeRefreshing).toBe(false);
    expect(useTripStore.getState().storageError).toMatch(/Failed to load/);
  });
});

describe('mergeHomeGraph', () => {
  it('drops trips the server no longer has, keeps queued and just-added ones with their members', () => {
    const me = { id: 'm9', name: 'Me' } as Member;
    const local = { trips: [trip('left'), trip('queued', { memberIds: ['m9'] }), trip('fresh'), trip('t1')], members: { m9: me }, groups: {} };
    const out = mergeHomeGraph(local, graph(trip('t1')), new Set(['left', 'queued', 't1']), new Set(['queued']), false);
    expect(out.trips.map((t) => t.id)).toEqual(['t1', 'queued', 'fresh']);
    expect(out.members).toEqual({ m9: me });
  });
  it('keeps a checklist whose save is still in flight', () => {
    const mine = [{ id: 'c1', text: 'Tent' }] as unknown as Trip['checklist'];
    const local = { trips: [trip('t1', { checklist: mine })], members: {}, groups: {} };
    expect(mergeHomeGraph(local, graph(trip('t1', { name: 'New' })), new Set(['t1']), new Set(), true).trips[0])
      .toMatchObject({ name: 'New', checklist: mine });
  });
});
