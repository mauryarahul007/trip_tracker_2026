import type { ChecklistItem, Group, Member, Trip, TripFxConfig, TripNote, TravelPass } from '../types';

export interface TripRoster {
  trip: Trip;
  members: Record<string, Member>;
  groups: Record<string, Group>;
}

/**
 * Overlay a freshly fetched trip onto the local copy.
 * While a checklist / notes / pass / FX write is still in flight, keep those
 * local arrays so a peer refresh cannot wipe the edit that has not landed yet.
 */
export function applyRemoteTrip(local: Trip, remote: Trip, keepLocalCollab: boolean): Trip {
  return {
    ...local,
    name: remote.name,
    startDate: remote.startDate,
    endDate: remote.endDate,
    baseCurrency: remote.baseCurrency,
    destination: remote.destination,
    stops: remote.stops,
    ownerId: remote.ownerId,
    joinCode: remote.joinCode,
    archived: remote.archived,
    frozen: remote.frozen,
    closed: remote.closed,
    memberIds: remote.memberIds,
    groupIds: remote.groupIds,
    memberRoles: remote.memberRoles,
    splitExclusionDefaults: remote.splitExclusionDefaults,
    memberWeights: remote.memberWeights,
    memberCovers: remote.memberCovers,
    categoryOrder: remote.categoryOrder,
    simplifyDebts: remote.simplifyDebts,
    checklist: keepLocalCollab ? local.checklist : remote.checklist,
    notes: keepLocalCollab ? local.notes : remote.notes,
    passes: keepLocalCollab ? local.passes : remote.passes,
    fxConfig: keepLocalCollab ? local.fxConfig : remote.fxConfig,
    // A server without the 0125 column sends no budget: keep this browser's until the graph load hands it over.
    budget: keepLocalCollab ? local.budget : remote.budget ?? local.budget,
    updatedAt: remote.updatedAt,
    expenseCount: local.expenseCount,
  };
}

/**
 * Paint a realtime trips UPDATE the way chat paints a new message: the
 * payload is the new list. A partial payload (replica identity not full)
 * leaves the local lists alone so a later refetch can fill them in.
 */
export function applyLiveCollabRow(local: Trip, row: Record<string, unknown>, keepLocalCollab: boolean): Trip {
  const next: Trip = { ...local };
  if (typeof row.name === 'string') next.name = row.name;
  if (typeof row.updated_at === 'string') {
    const updatedAt = new Date(row.updated_at).getTime();
    if (!Number.isNaN(updatedAt)) next.updatedAt = updatedAt;
  }
  if (keepLocalCollab) return next;
  if (Array.isArray(row.checklist)) next.checklist = row.checklist as ChecklistItem[];
  if (Array.isArray(row.notes)) next.notes = row.notes as TripNote[];
  if (Array.isArray(row.passes)) next.passes = row.passes as TravelPass[];
  if (row.fx_config && typeof row.fx_config === 'object' && !Array.isArray(row.fx_config)) {
    next.fxConfig = row.fx_config as TripFxConfig;
  }
  return next;
}

export function mergeTripRoster(
  trips: Trip[],
  members: Record<string, Member>,
  groups: Record<string, Group>,
  tripId: string,
  roster: TripRoster,
  keepLocalCollab: boolean
): { trips: Trip[]; members: Record<string, Member>; groups: Record<string, Group> } {
  const local = trips.find((t) => t.id === tripId);
  if (!local) return { trips, members, groups };

  const remoteMemberIds = new Set(roster.trip.memberIds);
  const nextMembers = { ...members };
  for (const id of local.memberIds) {
    if (!remoteMemberIds.has(id)) delete nextMembers[id];
  }
  Object.assign(nextMembers, roster.members);

  const remoteGroupIds = new Set(roster.trip.groupIds);
  const nextGroups = { ...groups };
  for (const id of local.groupIds) {
    if (!remoteGroupIds.has(id)) delete nextGroups[id];
  }
  Object.assign(nextGroups, roster.groups);

  return {
    trips: trips.map((t) => (t.id === tripId ? applyRemoteTrip(t, roster.trip, keepLocalCollab) : t)),
    members: nextMembers,
    groups: nextGroups,
  };
}

/**
 * Replace the home list with a fresh server copy that was fetched while the
 * app was already usable. Trips the server cannot know about yet stay: ones
 * still queued offline (`queuedTripIds`), and ones added after the fetch
 * began (not in `idsAtStart`).
 */
export function mergeHomeGraph(
  local: { trips: Trip[]; members: Record<string, Member>; groups: Record<string, Group> },
  graph: { trips: Trip[]; members: Record<string, Member>; groups: Record<string, Group> },
  idsAtStart: Set<string>,
  queuedTripIds: Set<string>,
  keepLocalCollab: boolean
): { trips: Trip[]; members: Record<string, Member>; groups: Record<string, Group> } {
  const localById = new Map(local.trips.map((t) => [t.id, t]));
  const remoteIds = new Set(graph.trips.map((t) => t.id));
  const unsent = local.trips.filter((t) => !remoteIds.has(t.id) && (queuedTripIds.has(t.id) || !idsAtStart.has(t.id)));
  const members = { ...graph.members };
  const groups = { ...graph.groups };
  for (const trip of unsent) {
    for (const id of trip.memberIds) if (local.members[id]) members[id] = local.members[id];
    for (const id of trip.groupIds) if (local.groups[id]) groups[id] = local.groups[id];
  }
  const trips = graph.trips.map((remote) => {
    const mine = keepLocalCollab ? localById.get(remote.id) : undefined;
    return mine
      ? { ...remote, checklist: mine.checklist, notes: mine.notes, passes: mine.passes, fxConfig: mine.fxConfig, budget: mine.budget }
      : remote;
  });
  return { trips: [...trips, ...unsent], members, groups };
}
