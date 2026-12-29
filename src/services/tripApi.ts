import { supabase } from './supabaseClient';
import type { Category, ChecklistItem, Expense, Group, Member, PreviousMemberSuggestion, SplitMode, Trip, TripNote, TripStop } from '../types';
import type { Database } from '../types/database';
import type { AdminUserRow, AppConfigKey, AuditLogEntry, DevicePlatformCount, NotificationStats } from '../types/admin';
import { mapJoinPreviewRow, type JoinPreviewResult } from '../utils/joinPreview';
import { isSettlementExpense } from '../utils/settlement';

type TripRow = Database['public']['Tables']['trips']['Row'] & { checklist?: unknown; notes?: unknown };
type MemberRow = Database['public']['Tables']['members']['Row'];
type GroupRow = Database['public']['Tables']['groups']['Row'];
type CategoryRow = Database['public']['Tables']['categories']['Row'];
type ExpenseRow = Database['public']['Tables']['expenses']['Row'];

function mapTrip(row: TripRow, memberIds: string[], groupIds: string[]): Trip {
  return {
    id: row.id,
    name: row.name,
    startDate: row.start_date,
    endDate: row.end_date,
    baseCurrency: row.base_currency,
    destination: row.destination ?? undefined,
    ownerId: row.owner_id,
    joinCode: row.join_code,
    memberIds,
    groupIds,
    archived: row.archived,
    frozen: row.frozen,
    closed: row.closed,
    stops: Array.isArray(row.stops) ? (row.stops as unknown as TripStop[]) : undefined,
    checklist: Array.isArray(row.checklist) ? (row.checklist as unknown as ChecklistItem[]) : undefined,
    notes: Array.isArray(row.notes) ? (row.notes as unknown as TripNote[]) : undefined,
    passes: Array.isArray(row.passes) ? (row.passes as unknown as import('../types').TravelPass[]) : undefined,
    fxConfig: row.fx_config ? (row.fx_config as unknown as import('../types').TripFxConfig) : undefined,
    memberRoles: row.member_roles ? (row.member_roles as unknown as Record<string, import('../types').MemberRole>) : undefined,
    splitExclusionDefaults: row.split_exclusion_defaults ? (row.split_exclusion_defaults as unknown as Record<string, string[]>) : undefined,
    memberWeights: row.member_weights ? (row.member_weights as unknown as Record<string, number>) : undefined,
    memberCovers: row.member_covers ? (row.member_covers as unknown as Record<string, string>) : undefined,
    categoryOrder: Array.isArray(row.category_order) ? row.category_order : undefined,
    simplifyDebts: (row as any).simplify_debts !== undefined ? Boolean((row as any).simplify_debts) : true,
    shareToken: (row as any).share_token ?? null,
    shareEnabled: Boolean((row as any).share_enabled),
    shareExpiresAt: (row as any).share_expires_at ?? null,
    shareViewCount: Number((row as any).share_view_count ?? 0) || 0,
    joinPreviewCount: Number((row as any).join_preview_count ?? 0) || 0,
    closeoutPulse: ((row as any).closeout_pulse as Trip['closeoutPulse']) ?? null,
    closeoutPulseAt: (row as any).closeout_pulse_at ? new Date((row as any).closeout_pulse_at).getTime() : null,
    splitwiseImportedAt: (row as any).splitwise_imported_at ? new Date((row as any).splitwise_imported_at).getTime() : null,
    splitwiseImportCount: Number((row as any).splitwise_import_count ?? 0) || 0,
    approvalThreshold: (row as any).approval_threshold ?? null,
    budget: Number((row as any).budget) > 0 ? Number((row as any).budget) : undefined,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

function mapMember(row: MemberRow & { profile?: { avatar_url: string | null } | null }): Member {
  return {
    id: row.id,
    name: row.name,
    email: row.email ?? undefined,
    archived: row.archived,
    linkedUserId: row.linked_user_id,
    avatarUrl: row.profile?.avatar_url ?? undefined,
    joinDate: row.join_date,
    leaveDate: row.leave_date,
  };
}

function mapGroup(row: GroupRow, memberIds: string[]): Group {
  return { id: row.id, name: row.name, memberIds };
}

function mapCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, icon: row.icon ?? undefined, isCustom: row.is_custom };
}

function mapExpense(row: ExpenseRow & { location?: any }): Expense {
  return {
    id: row.id,
    tripId: row.trip_id,
    title: row.title,
    amount: Number(row.amount),
    currency: row.currency,
    category: row.category,
    date: row.date,
    paidBy: row.paid_by,
    paidByShares: (row as any).paid_by_shares ?? undefined,
    splitMode: row.split_mode as SplitMode,
    splitMemberIds: row.split_member_ids,
    splitConfig: row.split_config ?? undefined,
    // itemized_config also carries { refundOfExpenseId } on a refund row; only a real breakdown has items.
    itemizedConfig: (row.itemized_config as any)?.items ? (row.itemized_config as unknown as import('../types').ItemizedReceiptConfig) : undefined,
    refundOfExpenseId: (row.itemized_config as any)?.refundOfExpenseId ?? null,
    excludeFromTotals: (row.itemized_config as any)?.excludeFromTotals === true,
    resolvedShares: row.resolved_shares,
    receiptPath: row.receipt_path ?? undefined,
    photoPaths: row.photo_paths ?? undefined,
    disputedAt: row.disputed_at ? new Date(row.disputed_at).getTime() : null,
    disputedByUserId: row.disputed_by_user_id ?? null,
    disputeNote: row.dispute_note ?? null,
    isSettlement: row.is_settlement,
    settlementConfirmedAt: (row as any).settlement_confirmed_at ? new Date((row as any).settlement_confirmed_at).getTime() : null,
    settlementConfirmedByUserId: (row as any).settlement_confirmed_by_user_id ?? null,
    approvalStatus: ((row as any).approval_status as 'confirmed' | 'pending_approval' | undefined) ?? 'confirmed',
    approvedByUserId: (row as any).approved_by_user_id ?? null,
    createdByUserId: row.created_by_user_id,
    location: row.location ?? undefined,
    deletedAt: row.deleted_at ? new Date(row.deleted_at).getTime() : null,
    deletedByUserId: row.deleted_by_user_id,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

export interface TripGraph {
  trips: Trip[];
  members: Record<string, Member>;
  groups: Record<string, Group>;
}

// Fetches every trip the current user can see (RLS-scoped to admin or
// claimed participant) plus all members/groups for those trips. Expense
// *rows* are fetched lazily when a trip becomes active. Card badges only
// need a count, which PostgREST can return as `{ expenses: [{ count: N }] }`
// instead of downloading every trip_id.
export function expenseCountFromEmbedded(row: unknown): number {
  if (!row || typeof row !== 'object') return 0;
  const embedded = (row as { expenses?: unknown }).expenses;
  if (Array.isArray(embedded) && embedded[0] && typeof (embedded[0] as { count?: unknown }).count === 'number') {
    return (embedded[0] as { count: number }).count;
  }
  return 0;
}

function buildTripGraph(
  tripRows: TripRow[],
  memberRows: (MemberRow & { profile?: { avatar_url: string | null } | null })[],
  groupRows: GroupRow[],
  groupMemberRows: { group_id: string; member_id: string }[],
  expenseCounts: Record<string, number>
): TripGraph {
  const members: Record<string, Member> = {};
  const memberIdsByTrip: Record<string, string[]> = {};
  memberRows.forEach((row) => {
    members[row.id] = mapMember(row);
    (memberIdsByTrip[row.trip_id] ??= []).push(row.id);
  });

  const memberIdsByGroup: Record<string, string[]> = {};
  groupMemberRows.forEach((row) => {
    (memberIdsByGroup[row.group_id] ??= []).push(row.member_id);
  });

  const groups: Record<string, Group> = {};
  const groupIdsByTrip: Record<string, string[]> = {};
  groupRows.forEach((row) => {
    groups[row.id] = mapGroup(row, memberIdsByGroup[row.id] ?? []);
    (groupIdsByTrip[row.trip_id] ??= []).push(row.id);
  });

  const trips: Trip[] = tripRows.map((row) => {
    const trip = mapTrip(row, memberIdsByTrip[row.id] ?? [], groupIdsByTrip[row.id] ?? []);
    trip.expenseCount = expenseCounts[row.id] || 0;
    return trip;
  });

  return { trips, members, groups };
}

// Foreign keys are named because trips and members are also joined through
// chat read cursors and live locations; PostgREST refuses an ambiguous embed.
export const TRIP_GRAPH_SELECT =
  '*, expenses(count), members!members_trip_id_fkey(*, profile:linked_user_id(avatar_url)), groups!groups_trip_id_fkey(*, group_members!group_members_group_id_fkey(group_id, member_id))';

type EmbeddedTripRow = TripRow & {
  members: (MemberRow & { profile?: { avatar_url: string | null } | null })[];
  groups: (GroupRow & { group_members: { group_id: string; member_id: string }[] })[];
};

// One request for the whole home list. Falls back to the step-by-step reads
// only when the server rejects the embed itself (a PGRST schema error); a
// network failure is thrown as is, not retried three more times.
export async function fetchMyTripGraph(): Promise<TripGraph> {
  const { data, error } = await supabase
    .from('trips')
    .select(TRIP_GRAPH_SELECT)
    .order('created_at', { ascending: true });
  if (error) {
    if (error.code?.startsWith('PGRST2')) return fetchTripGraphInSteps();
    throw error;
  }
  const rows = (data ?? []) as unknown as EmbeddedTripRow[];
  const expenseCounts: Record<string, number> = {};
  rows.forEach((row) => {
    expenseCounts[row.id] = expenseCountFromEmbedded(row);
  });
  const groupRows = rows.flatMap((row) => row.groups);
  return buildTripGraph(
    rows,
    rows.flatMap((row) => row.members),
    groupRows,
    groupRows.flatMap((g) => g.group_members),
    expenseCounts
  );
}

async function fetchTripGraphInSteps(): Promise<TripGraph> {
  const embedded = await supabase
    .from('trips')
    .select('*, expenses(count)')
    .order('created_at', { ascending: true });
  // Older PostgREST / missing FK name: fall back to a plain trips select
  // plus a trip_id-only expense scan (previous behavior).
  const tripsRes = embedded.error
    ? await supabase.from('trips').select('*').order('created_at', { ascending: true })
    : embedded;
  const tripRows = tripsRes.data;
  const tripsErr = tripsRes.error;
  if (tripsErr) throw tripsErr;

  const tripIds = (tripRows ?? []).map((t) => t.id);
  if (tripIds.length === 0) {
    return { trips: [], members: {}, groups: {} };
  }

  const usedEmbed = !embedded.error;
  const [membersRes, groupsRes, expensesRes] = await Promise.all([
    supabase.from('members').select('*, profile:linked_user_id(avatar_url)').in('trip_id', tripIds),
    supabase.from('groups').select('*').in('trip_id', tripIds),
    usedEmbed
      ? Promise.resolve({ data: [] as { trip_id: string }[], error: null })
      : supabase.from('expenses').select('trip_id').in('trip_id', tripIds),
  ]);
  if (membersRes.error) throw membersRes.error;
  if (groupsRes.error) throw groupsRes.error;
  if (expensesRes.error) throw expensesRes.error;

  const expenseCounts: Record<string, number> = {};
  if (usedEmbed) {
    (tripRows ?? []).forEach((row) => {
      expenseCounts[row.id] = expenseCountFromEmbedded(row);
    });
  } else {
    (expensesRes.data ?? []).forEach((row) => {
      expenseCounts[row.trip_id] = (expenseCounts[row.trip_id] || 0) + 1;
    });
  }

  const groupIds = (groupsRes.data ?? []).map((g) => g.id);
  const groupMembersRes = groupIds.length
    ? await supabase.from('group_members').select('*').in('group_id', groupIds)
    : { data: [] as { group_id: string; member_id: string }[], error: null };
  if (groupMembersRes.error) throw groupMembersRes.error;

  return buildTripGraph(tripRows ?? [], membersRes.data ?? [], groupsRes.data ?? [], groupMembersRes.data ?? [], expenseCounts);
}

export async function fetchCategoriesForTrip(tripId: string): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').eq('trip_id', tripId);
  if (error) throw error;
  return (data ?? []).map(mapCategory);
}

export async function fetchExpensesForTrip(tripId: string): Promise<Expense[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('trip_id', tripId)
    .is('deleted_at', null)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapExpense);
}

// Admin Portal only: fetchMyTripGraph() deliberately fetches just trip_id
// (a count, not amounts) since the traveler app only ever needs one trip's
// expenses at a time via fetchExpensesForTrip. Cross-trip analytics needs
// real rows for every trip the caller can see, which for a superadmin is
// every trip (RLS via is_superadmin(), see migration 0054).
//
// `titleQuery` also powers the traveler-facing cross-trip search in
// CommandPalette: same query, filtered + capped instead of hauling every
// row across every trip the user belongs to. Ops Deck analytics needs the
// split math, not receipts, GPS, or itemized JSON.
const ADMIN_EXPENSE_COLUMNS =
  'id, trip_id, title, amount, currency, category, date, paid_by, paid_by_shares, split_mode, split_member_ids, split_config, resolved_shares, receipt_path, is_settlement, approval_status, created_by_user_id, created_at, updated_at';

// PostgREST returns at most this many rows per request (`max_rows`), and
// says nothing when it cuts the rest off.
const EXPENSE_PAGE_SIZE = 1000;

export async function fetchAllExpensesForTrips(tripIds: string[], titleQuery?: string): Promise<Expense[]> {
  if (tripIds.length === 0) return [];
  const base = () => supabase
    .from('expenses')
    .select(ADMIN_EXPENSE_COLUMNS)
    .in('trip_id', tripIds)
    .is('deleted_at', null);
  if (titleQuery) {
    const escaped = titleQuery.replace(/[%_]/g, '\\$&');
    const { data, error } = await base().ilike('title', `%${escaped}%`).order('date', { ascending: false }).limit(50);
    if (error) throw error;
    return (data ?? []).map((row) => mapExpense(row as ExpenseRow));
  }
  const all: Expense[] = [];
  for (;;) {
    const { data, error } = await base().order('id').range(all.length, all.length + EXPENSE_PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data ?? [];
    all.push(...rows.map((row) => mapExpense(row as ExpenseRow)));
    if (rows.length < EXPENSE_PAGE_SIZE) return all;
  }
}

export async function fetchDeletedExpensesForTrip(tripId: string): Promise<Expense[]> {
  const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('trip_id', tripId)
    .not('deleted_at', 'is', null)
    .gt('deleted_at', cutoffIso)
    .order('deleted_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapExpense);
}

// ---------------------------------------------------------------------------
// Trips
// ---------------------------------------------------------------------------

export async function insertTrip(input: {
  name: string;
  startDate: string;
  endDate: string;
  baseCurrency: string;
  ownerId: string;
  destination?: string;
  id?: string;
  stops?: TripStop[];
}): Promise<Trip> {
  const { data, error } = await supabase
    .from('trips')
    .insert({
      ...(input.id ? { id: input.id } : {}),
      name: input.name,
      start_date: input.startDate,
      end_date: input.endDate,
      base_currency: input.baseCurrency,
      owner_id: input.ownerId,
      destination: input.destination || null,
      stops: input.stops ?? [],
    })
    .select()
    .single();
  if (error) throw error;
  return mapTrip(data, [], []);
}

export async function updateTripRow(id: string, patch: { name: string; startDate: string; endDate: string; destination?: string; stops?: TripStop[] }): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({
      name: patch.name,
      start_date: patch.startDate,
      end_date: patch.endDate,
      destination: patch.destination || null,
      stops: patch.stops ?? [],
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw error;
}

// Shared trip budget (migration 0125). Any participant may set it; undefined clears it. Throws when the function is
// not deployed yet, so the caller keeps the budget in this browser and retries on the next load.
export async function updateTripBudget(id: string, budget: number | undefined): Promise<void> {
  const { error } = await supabase.rpc('set_trip_budget' as never, { p_trip_id: id, p_budget: budget ?? null } as never);
  if (error) throw error;
}

function isMissingCollabRpc(error: { message?: string; code?: string }): boolean {
  const msg = error.message || '';
  return error.code === 'PGRST202' || /schema cache|Could not find the function/i.test(msg);
}

// Participants write checklist / notes / passes / FX through a definer RPC
// (migration 0109). A direct trips UPDATE is owner-only, so a member's edit
// used to fail RLS and never leave their phone. If the RPC is not deployed
// yet, fall back to the owner update so organizers do not regress.
async function writeTripCollabField(
  id: string,
  field: 'checklist' | 'notes' | 'passes' | 'fx_config',
  value: unknown
): Promise<void> {
  const { error } = await supabase.rpc('set_trip_collab_field', {
    p_trip_id: id,
    p_field: field,
    p_value: value as never,
  });
  if (!error) return;
  if (!isMissingCollabRpc(error)) throw error;
  const { error: fallbackError } = await supabase
    .from('trips')
    .update({ [field]: value, updated_at: new Date().toISOString() } as never)
    .eq('id', id);
  if (fallbackError) throw fallbackError;
}

export async function updateTripChecklist(id: string, checklist: ChecklistItem[]): Promise<void> {
  await writeTripCollabField(id, 'checklist', checklist);
}

export async function updateTripNotes(id: string, notes: TripNote[]): Promise<void> {
  await writeTripCollabField(id, 'notes', notes);
}

export async function fetchTripRoster(tripId: string): Promise<{ trip: Trip; members: Record<string, Member>; groups: Record<string, Group> } | null> {
  const { data: row, error } = await supabase.from('trips').select('*').eq('id', tripId).maybeSingle();
  if (error) throw error;
  if (!row) return null;

  const [membersRes, groupsRes] = await Promise.all([
    supabase.from('members').select('*, profile:linked_user_id(avatar_url)').eq('trip_id', tripId),
    supabase.from('groups').select('*').eq('trip_id', tripId),
  ]);
  if (membersRes.error) throw membersRes.error;
  if (groupsRes.error) throw groupsRes.error;

  const groupIds = (groupsRes.data ?? []).map((g) => g.id);
  const groupMembersRes = groupIds.length
    ? await supabase.from('group_members').select('*').in('group_id', groupIds)
    : { data: [] as { group_id: string; member_id: string }[], error: null };
  if (groupMembersRes.error) throw groupMembersRes.error;

  const members: Record<string, Member> = {};
  (membersRes.data ?? []).forEach((memberRow) => {
    members[memberRow.id] = mapMember(memberRow);
  });

  const memberIdsByGroup: Record<string, string[]> = {};
  (groupMembersRes.data ?? []).forEach((link) => {
    (memberIdsByGroup[link.group_id] ??= []).push(link.member_id);
  });

  const groups: Record<string, Group> = {};
  (groupsRes.data ?? []).forEach((groupRow) => {
    groups[groupRow.id] = mapGroup(groupRow, memberIdsByGroup[groupRow.id] ?? []);
  });

  const memberIds = (membersRes.data ?? []).map((memberRow) => memberRow.id);
  const gIds = (groupsRes.data ?? []).map((groupRow) => groupRow.id);
  return { trip: mapTrip(row, memberIds, gIds), members, groups };
}

export async function updateTripMemberRoles(id: string, memberRoles: Record<string, import('../types').MemberRole>): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({
      member_roles: memberRoles,
      updated_at: new Date().toISOString(),
    } as any)
    .eq('id', id);
  if (error) throw error;
}

export async function updateTripSplitExclusionDefaults(id: string, splitExclusionDefaults: Record<string, string[]>): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({
      split_exclusion_defaults: splitExclusionDefaults,
      updated_at: new Date().toISOString(),
    } as any)
    .eq('id', id);
  if (error) throw error;
}

export async function updateTripCategoryOrder(id: string, categoryOrder: string[]): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({
      category_order: categoryOrder,
      updated_at: new Date().toISOString(),
    } as any)
    .eq('id', id);
  if (error) throw error;
}

export async function updateTripSimplifyDebts(id: string, simplifyDebts: boolean): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({
      simplify_debts: simplifyDebts,
      updated_at: new Date().toISOString(),
    } as any)
    .eq('id', id);
  if (error) {
    console.warn('[tripApi] updateTripSimplifyDebts remote warning:', error.message);
  }
}

export async function updateTripPasses(id: string, passes: import('../types').TravelPass[]): Promise<void> {
  await writeTripCollabField(id, 'passes', passes);
}

export async function updateTripFxConfig(id: string, fxConfig: import('../types').TripFxConfig): Promise<void> {
  await writeTripCollabField(id, 'fx_config', fxConfig);
}

export async function archiveTripRow(id: string, archived: boolean): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({ archived, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function freezeTripRow(id: string, frozen: boolean): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({ frozen, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function closeTripRow(id: string, closed: boolean): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({ closed, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchMutedTripIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('trip_mutes').select('trip_id').eq('user_id', userId);
  if (error) throw error;
  return (data || []).map((row) => row.trip_id);
}

export async function setTripMutedRow(tripId: string, userId: string, muted: boolean): Promise<void> {
  if (muted) {
    const { error } = await supabase.from('trip_mutes').upsert({ trip_id: tripId, user_id: userId });
    if (error) throw error;
  } else {
    const { error } = await supabase.from('trip_mutes').delete().eq('trip_id', tripId).eq('user_id', userId);
    if (error) throw error;
  }
}

export async function deleteTripRow(id: string): Promise<void> {
  const { data, error } = await supabase.from('trips').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Trip could not be deleted: permission denied or trip not found');
  }
}

export async function deleteAllMyTrips(ownerId: string): Promise<void> {
  const { error } = await supabase.from('trips').delete().eq('owner_id', ownerId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export async function insertMember(tripId: string, name: string, linkedUserId?: string, id?: string, email?: string): Promise<Member> {
  const { data, error } = await supabase
    .from('members')
    .insert({
      ...(id ? { id } : {}),
      trip_id: tripId,
      name,
      ...(email ? { email: email.trim().toLowerCase() } : {}),
      ...(linkedUserId ? { linked_user_id: linkedUserId } : {}),
    })
    .select('*, profile:linked_user_id(avatar_url)')
    .single();
  if (error) throw error;
  return mapMember(data);
}

export async function settleRemovedMemberRpc(
  tripId: string,
  memberId: string,
  date: string,
  entries: Array<{ from: string; to: string; amount: number; title: string }>
): Promise<void> {
  const { error } = await supabase.rpc('settle_removed_member', { p_trip_id: tripId, p_member_id: memberId, p_date: date, p_entries: entries });
  if (error) throw error;
}

export async function updateMemberRow(
  id: string,
  patch: Partial<{ name: string; email: string | null; archived: boolean; join_date: string | null; leave_date: string | null }>
): Promise<void> {
  const { error } = await supabase
    .from('members')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteMemberRow(id: string): Promise<void> {
  const { error } = await supabase.from('members').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

export async function insertGroup(tripId: string, name: string, memberIds: string[], id?: string): Promise<Group> {
  const { data, error } = await supabase.from('groups').insert({ ...(id ? { id } : {}), trip_id: tripId, name }).select().single();
  if (error) throw error;
  if (memberIds.length) {
    const { error: gmErr } = await supabase
      .from('group_members')
      .insert(memberIds.map((member_id) => ({ group_id: data.id, member_id })));
    if (gmErr) throw gmErr;
  }
  return mapGroup(data, memberIds);
}

export async function updateGroupRow(id: string, name: string, memberIds: string[]): Promise<void> {
  const { error } = await supabase.from('groups').update({ name, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;

  const { error: delErr } = await supabase.from('group_members').delete().eq('group_id', id);
  if (delErr) throw delErr;

  if (memberIds.length) {
    const { error: insErr } = await supabase.from('group_members').insert(memberIds.map((member_id) => ({ group_id: id, member_id })));
    if (insErr) throw insErr;
  }
}

export async function deleteGroupRow(id: string): Promise<void> {
  const { error } = await supabase.from('groups').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function insertCategory(tripId: string, name: string, icon?: string, id?: string): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .insert({ ...(id ? { id } : {}), trip_id: tripId, name, icon: icon ?? null, is_custom: true })
    .select()
    .single();
  if (error) throw error;
  return mapCategory(data);
}

export async function deleteCategoryRow(id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

// The DB stores raw GPS coordinates only — never a reverse-geocoded place
// name. placeName is a client-side display convenience, resolved locally.
function coordsOnly(location: import('../types').ExpenseLocation | null | undefined): { lat: number; lng: number } | null {
  // An unresolved manual place name (no confirmed coords yet) must never
  // reach the DB as a location row — omit it entirely rather than writing
  // the 0,0 placeholder used locally to flag the pending/failed state.
  if (!location || location.locationUnresolved || location.pendingName) return null;
  return { lat: location.lat, lng: location.lng };
}

export interface ExpenseInput {
  id?: string; // pre-generated client-side so a receipt can be uploaded before the row exists
  title: string;
  amount: number;
  currency: string;
  category: string;
  date: string;
  paidBy: string;
  paidByShares?: Record<string, number>;
  splitMode: SplitMode;
  splitMemberIds: string[];
  splitConfig?: Record<string, number>;
  itemizedConfig?: import('../types').ItemizedReceiptConfig;
  refundOfExpenseId?: string | null; // refund row: stored inside itemized_config, no column
  resolvedShares: Record<string, number>;
  receiptPath?: string; // set only when a new receipt was just uploaded — omit to leave existing untouched
  location?: import('../types').ExpenseLocation | null;
  approvalStatus?: 'confirmed' | 'pending_approval'; // enableExpenseApprovalThreshold; omit/confirmed = no gate
  excludeFromTotals?: boolean;
}

export async function insertExpense(tripId: string, createdByUserId: string, input: ExpenseInput): Promise<Expense> {
  const basePayload = {
    ...(input.id ? { id: input.id } : {}),
    trip_id: tripId,
    title: input.title,
    amount: input.amount,
    currency: input.currency,
    category: input.category,
    date: input.date,
    paid_by: input.paidBy,
    paid_by_shares: input.paidByShares ?? null,
    split_mode: input.splitMode,
    split_member_ids: input.splitMemberIds,
    split_config: input.splitConfig ?? null,
    itemized_config: (() => {
      const cfg: Record<string, unknown> = {};
      if (input.itemizedConfig) Object.assign(cfg, input.itemizedConfig);
      if (input.refundOfExpenseId) cfg.refundOfExpenseId = input.refundOfExpenseId;
      if (input.excludeFromTotals) cfg.excludeFromTotals = true;
      return Object.keys(cfg).length > 0 ? cfg : null;
    })(),
    resolved_shares: input.resolvedShares,
    receipt_path: input.receiptPath ?? null,
    is_settlement: isSettlementExpense({ title: input.title }),
    approval_status: input.approvalStatus ?? 'confirmed',
    created_by_user_id: createdByUserId,
  };

  const payloadWithLoc = {
    ...basePayload,
    ...(input.location ? { location: coordsOnly(input.location) } : {}),
  };

  const { data, error } = await supabase
    .from('expenses')
    .insert(payloadWithLoc)
    .select()
    .single();

  if (error) throw error;

  return mapExpense(data);
}

export async function updateExpenseRow(id: string, input: ExpenseInput): Promise<void> {
  const basePayload: any = {
    title: input.title,
    amount: input.amount,
    currency: input.currency,
    category: input.category,
    date: input.date,
    paid_by: input.paidBy,
    ...(input.paidByShares !== undefined ? { paid_by_shares: input.paidByShares } : {}),
    split_mode: input.splitMode,
    split_member_ids: input.splitMemberIds,
    split_config: input.splitConfig ?? null,
    itemized_config: (() => {
      const cfg: Record<string, unknown> = {};
      if (input.itemizedConfig) Object.assign(cfg, input.itemizedConfig);
      if (input.refundOfExpenseId) cfg.refundOfExpenseId = input.refundOfExpenseId;
      if (input.excludeFromTotals) cfg.excludeFromTotals = true;
      return Object.keys(cfg).length > 0 ? cfg : null;
    })(),
    resolved_shares: input.resolvedShares,
    updated_at: new Date().toISOString(),
    ...(input.receiptPath ? { receipt_path: input.receiptPath } : {}),
  };

  const payloadWithLoc = {
    ...basePayload,
    ...(input.location !== undefined ? { location: coordsOnly(input.location) } : {}),
  };

  // .select('id') is required, not cosmetic: without it, a row silently
  // rejected by the UPDATE policy's WITH CHECK (e.g. RLS blocking a
  // non-admin editor's edit) comes back as `error: null` with zero rows
  // touched -- the caller sees "success" for a write that never happened.
  // The optimistic local state then looks fixed until the next refresh
  // re-fetches the untouched server row and silently reverts it.
  const { data, error } = await supabase
    .from('expenses')
    .update(payloadWithLoc)
    .eq('id', id)
    .select('id');

  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error(`Expense update for ${id} affected 0 rows (blocked by a database policy or the expense no longer exists)`);
  }
}

// ---------------------------------------------------------------------------
// Receipt images (Supabase Storage — private bucket, signed URLs to read)
// ---------------------------------------------------------------------------

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

// Path convention (matches the storage.objects RLS policy, which reads the
// trip id out of the first path segment): {tripId}/{expenseId}.jpg
export async function uploadReceipt(tripId: string, expenseId: string, dataUrl: string): Promise<string> {
  const path = `${tripId}/${expenseId}.jpg`;
  const blob = dataUrlToBlob(dataUrl);
  const { error } = await supabase.storage.from('receipts').upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) throw error;
  return path;
}

export async function getReceiptSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 60 * 60); // 1 hour
  if (error) throw error;
  return data.signedUrl;
}

// Appends/removes an expense's extra photo paths (beyond the single OCR
// receipt) -- online-only, called from the edit view once the expense
// already has a stable id. Reuses the same 'receipts' bucket/RLS as the
// primary receipt, so no storage policy changes are needed.
export async function updateExpensePhotoPaths(id: string, photoPaths: string[]): Promise<void> {
  const { error } = await supabase.from('expenses').update({ photo_paths: photoPaths }).eq('id', id);
  if (error) throw error;
}

// Both routed through SECURITY DEFINER RPCs (migration 0085) rather than a
// direct table update -- flagging must work for any trip participant, not
// just the expense's admin/author that the normal update RLS policy allows,
// and resolving is restricted to the flagger or a trip admin server-side.
export async function flagExpenseDispute(expenseId: string, note?: string): Promise<void> {
  const { error } = await supabase.rpc('flag_expense_dispute', { p_expense_id: expenseId, p_note: note ?? null });
  if (error) throw error;
}

export async function resolveExpenseDispute(expenseId: string): Promise<void> {
  const { error } = await supabase.rpc('resolve_expense_dispute', { p_expense_id: expenseId });
  if (error) throw error;
}

// enableExpenseExclusion: "count in trip totals" toggle. No dedicated column -- rides in
// itemized_config like refundOfExpenseId, same as flutter_app's row_mappers.dart
// expenseToUpsertArgs. A targeted PATCH (not the full updateExpenseRow path) so toggling this
// never touches amount/split/payer fields.
export async function setExpenseExcludeFromTotals(expense: Expense, exclude: boolean): Promise<void> {
  const itemizedConfig: Record<string, unknown> = {};
  if (expense.refundOfExpenseId) itemizedConfig.refundOfExpenseId = expense.refundOfExpenseId;
  if (expense.itemizedConfig) Object.assign(itemizedConfig, expense.itemizedConfig);
  if (exclude) itemizedConfig.excludeFromTotals = true;
  else delete itemizedConfig.excludeFromTotals;

  const { error } = await supabase
    .from('expenses')
    .update({
      itemized_config: Object.keys(itemizedConfig).length > 0 ? itemizedConfig : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', expense.id);
  if (error) throw error;
}

export async function deleteExpenseRow(id: string, deletedByUserId: string): Promise<void> {
  const { error } = await supabase
    .from('expenses')
    .update({ deleted_at: new Date().toISOString(), deleted_by_user_id: deletedByUserId })
    .eq('id', id);
  if (error) throw error;
}

export async function restoreExpenseRow(id: string): Promise<void> {
  const { error } = await supabase
    .from('expenses')
    .update({ deleted_at: null, deleted_by_user_id: null })
    .eq('id', id);
  if (error) throw error;
}

export async function permanentlyDeleteExpenseRow(id: string): Promise<void> {
  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

export async function purgeDeletedExpensesForTrip(tripId: string): Promise<void> {
  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('trip_id', tripId)
    .not('deleted_at', 'is', null);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Bulk trip creation (demo seed + local->cloud import share this)
// ---------------------------------------------------------------------------

export interface TripGraphSeed {
  trip: Pick<Trip, 'name' | 'startDate' | 'endDate' | 'baseCurrency'> & { destination?: string; stops?: TripStop[] };
  members: Record<string, Member>;
  groups: Record<string, Group>;
  categories?: Category[];
  // is_settlement/created_by_user_id are derived (from title / the owner
  // doing the import), never read from the seed — callers don't have them.
  expenses: Omit<Expense, 'isSettlement' | 'createdByUserId'>[];
}

export interface InsertedTripGraph {
  trip: Trip;
  members: Record<string, Member>;
  groups: Record<string, Group>;
  categories: Category[];
  expenses: Expense[];
}

// Recreates a whole trip (members, groups, categories, expenses) under
// `ownerId`, remapping every id to a fresh DB-generated uuid so the source
// ids (demo-seed placeholders, or another account's exported ids) never
// collide with real data.
export async function insertTripGraph(ownerId: string, seed: TripGraphSeed): Promise<InsertedTripGraph> {
  const trip = await insertTrip({ ...seed.trip, ownerId });

  const memberIdMap = new Map<string, string>();
  let members: Member[] = [];
  const oldMembers = Object.values(seed.members);
  if (oldMembers.length) {
    // Determine which member corresponds to the creator/owner
    const ownerMemberIndex = oldMembers.findIndex((m) => m.linkedUserId === ownerId);
    const effectiveOwnerIndex = ownerMemberIndex >= 0 ? ownerMemberIndex : 0;

    // Ensure the owner member is inserted first with linked_user_id so auth.uid()
    // is immediately a linked participant in the trip for all subsequent RLS checks.
    const orderedOldMembers = [
      oldMembers[effectiveOwnerIndex],
      ...oldMembers.filter((_, i) => i !== effectiveOwnerIndex),
    ];

    for (let i = 0; i < orderedOldMembers.length; i++) {
      const old = orderedOldMembers[i];
      const isOwner = i === 0;
      const { data, error } = await supabase
        .from('members')
        .insert({
          trip_id: trip.id,
          name: old.name,
          archived: !!old.archived,
          ...(isOwner ? { linked_user_id: ownerId } : {}),
        })
        .select()
        .single();
      if (error) throw error;
      const member = mapMember(data);
      members.push(member);
      memberIdMap.set(old.id, member.id);
    }
  }

  const groupIdMap = new Map<string, string>();
  let groups: Group[] = [];
  const oldGroups = Object.values(seed.groups);
  if (oldGroups.length) {
    for (const old of oldGroups) {
      const { data, error } = await supabase
        .from('groups')
        .insert({ trip_id: trip.id, name: old.name })
        .select()
        .single();
      if (error) throw error;
      groupIdMap.set(old.id, data.id);

      const groupMemberRows = old.memberIds
        .map((oldMemberId) => ({ group_id: data.id, member_id: memberIdMap.get(oldMemberId)! }))
        .filter((r) => r.member_id);
      if (groupMemberRows.length) {
        const { error: gmErr } = await supabase.from('group_members').insert(groupMemberRows);
        if (gmErr) throw gmErr;
      }
      groups.push(mapGroup(data, old.memberIds.map((mid) => memberIdMap.get(mid)!).filter(Boolean)));
    }
  }

  let categories: Category[] = [];
  const customCategories = (seed.categories ?? []).filter((c) => c.isCustom);
  if (customCategories.length) {
    const { data, error } = await supabase
      .from('categories')
      .insert(customCategories.map((c) => ({ trip_id: trip.id, name: c.name, icon: c.icon ?? null, is_custom: true })))
      .select();
    if (error) throw error;
    categories = (data ?? []).map(mapCategory);
  }

  let expenses: Expense[] = [];
  if (seed.expenses.length) {
    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isValidUuid = (str?: string): boolean => typeof str === 'string' && UUID_REGEX.test(str);
    const defaultMemberId = members[0]?.id || trip.id;
    const remapId = (id: string): string => {
      const mapped = memberIdMap.get(id);
      if (mapped) return mapped;
      if (isValidUuid(id)) return id;
      return defaultMemberId;
    };
    const remapIds = (ids: string[]) => (ids || []).map(remapId);
    const remapShares = (shares: Record<string, number>) =>
      Object.fromEntries(Object.entries(shares || {}).map(([k, v]) => [remapId(k), v]));

    const rows = seed.expenses.map((e) => ({
      trip_id: trip.id,
      title: e.title,
      amount: e.amount,
      currency: e.currency,
      category: e.category,
      date: e.date,
      paid_by: memberIdMap.get(e.paidBy) || (isValidUuid(e.paidBy) ? e.paidBy : defaultMemberId),
      split_mode: e.splitMode,
      split_member_ids: remapIds(e.splitMemberIds),
      split_config: e.splitConfig ? remapShares(e.splitConfig) : null,
      resolved_shares: remapShares(e.resolvedShares),
      location: coordsOnly((e as any).location),
      is_settlement: isSettlementExpense({ title: e.title }),
      created_by_user_id: ownerId,
    }));
    let data: any = null;
    const { data: insertData, error } = await supabase.from('expenses').insert(rows).select();
    if (error) {
      const isLocationColError = error.message?.toLowerCase().includes('location') ||
        error.details?.toLowerCase().includes('location') ||
        error.hint?.toLowerCase().includes('location') ||
        error.code === 'PGRST204';

      if (isLocationColError) {
        console.warn('Remote Supabase expenses table missing location column; inserting seed expenses without remote location column.');
        const rowsWithoutLoc = rows.map(({ location: _loc, ...rest }) => rest);
        const fallbackRes = await supabase.from('expenses').insert(rowsWithoutLoc).select();
        if (fallbackRes.error) throw fallbackRes.error;
        data = fallbackRes.data;
      } else {
        throw error;
      }
    } else {
      data = insertData;
    }

    expenses = (data ?? []).map((row: any, i: number) => ({
      ...mapExpense(row),
      location: (seed.expenses[i] as any)?.location ?? row.location ?? undefined,
    }));
  }

  const finalTrip: Trip = { ...trip, memberIds: members.map((m) => m.id), groupIds: groups.map((g) => g.id), expenseCount: expenses.length };
  const membersMap: Record<string, Member> = {};
  members.forEach((m) => (membersMap[m.id] = m));
  const groupsMap: Record<string, Group> = {};
  groups.forEach((g) => (groupsMap[g.id] = g));

  return { trip: finalTrip, members: membersMap, groups: groupsMap, categories, expenses };
}

// ---------------------------------------------------------------------------
// Join flow
// ---------------------------------------------------------------------------

export interface JoinLookupResult {
  tripId: string;
  tripName: string;
  isAdmin: boolean;
  myMemberId: string | null;
  unclaimedMembers: { id: string; name: string }[];
}

export type { JoinPreviewResult };

export async function previewTripByJoinCode(code: string): Promise<JoinPreviewResult | null> {
  const { data, error } = await supabase.rpc('preview_trip_by_join_code', { p_code: code });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return mapJoinPreviewRow(row ?? null);
}

// Returns null for an invalid/unknown code. A valid code always yields a
// result (unclaimedMembers may be empty if everyone's already claimed).
export async function lookupTripByJoinCode(code: string): Promise<JoinLookupResult | null> {
  const { data, error } = await supabase.rpc('lookup_trip_by_join_code', { p_code: code });
  if (error) throw error;
  if (!data || data.length === 0) return null;

  const [first] = data;
  return {
    tripId: first.trip_id,
    tripName: first.trip_name,
    isAdmin: first.is_admin,
    myMemberId: first.my_member_id,
    unclaimedMembers: data
      .filter((row): row is typeof row & { member_id: string; member_name: string } => row.member_id !== null && row.member_name !== null)
      .map((row) => ({ id: row.member_id, name: row.member_name })),
  };
}

// True if the claim succeeded; false if someone else claimed that member first.
export async function claimTripMember(memberId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('claim_trip_member', { p_member_id: memberId });
  if (error) throw error;
  return data === true;
}

// Recipient-only confirmation that a settlement was actually received
// (migration 0099). Throws if the caller isn't the recorded creditor or
// the settlement is already confirmed -- surface the error to the user
// rather than swallowing it, since a silent no-op here would look like a
// successful confirm.
export async function confirmSettlement(expenseId: string): Promise<void> {
  const { error } = await supabase.rpc('confirm_settlement', { p_expense_id: expenseId });
  if (error) throw error;
}

// Owner-only, via the trip's existing "only admin can update trip" RLS
// policy -- null/0 disables the gate for this trip.
export async function updateApprovalThreshold(tripId: string, threshold: number | null): Promise<void> {
  const { error } = await supabase.from('trips').update({ approval_threshold: threshold }).eq('id', tripId);
  if (error) throw error;
}

// Approves a pending-approval expense (migration 0100). Throws if the
// caller is the expense's own creator -- self-approval defeats the point
// of a second-person check, enforced server-side in approve_expense.
export async function approveExpense(expenseId: string): Promise<void> {
  const { error } = await supabase.rpc('approve_expense', { p_expense_id: expenseId });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Read-only trip share link (migration 0098) -- owner-only generate/revoke
// via the trip's existing "only admin can update trip" RLS policy, no RPC
// needed for that half. The public read side is the get_trip_share RPC.
// ---------------------------------------------------------------------------

const SHARE_LINK_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days, revocable earlier

export interface TripShareLinkState {
  shareToken: string;
  shareEnabled: boolean;
  shareExpiresAt: string;
}

export async function generateTripShareLink(tripId: string): Promise<TripShareLinkState> {
  const expiresAt = new Date(Date.now() + SHARE_LINK_DURATION_MS).toISOString();
  const { data, error } = await supabase
    .from('trips')
    .update({ share_token: crypto.randomUUID(), share_enabled: true, share_expires_at: expiresAt })
    .eq('id', tripId)
    .select('share_token, share_enabled, share_expires_at')
    .single();
  if (error) throw error;
  return { shareToken: (data as any).share_token, shareEnabled: (data as any).share_enabled, shareExpiresAt: (data as any).share_expires_at };
}

export async function recordTripShareView(shareToken: string): Promise<number> {
  const { data, error } = await supabase.rpc('record_trip_share_view', { p_token: shareToken });
  if (error) return 0;
  return Number(data ?? 0) || 0;
}

export async function recordTripCloseoutPulse(tripId: string, answer: 'yes' | 'no' | 'skip'): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({ closeout_pulse: answer, closeout_pulse_at: new Date().toISOString() } as never)
    .eq('id', tripId);
  if (error) throw error;
}

export async function recordTripSplitwiseImport(tripId: string, count: number): Promise<void> {
  const { error } = await supabase
    .from('trips')
    .update({
      splitwise_imported_at: new Date().toISOString(),
      splitwise_import_count: count,
    } as never)
    .eq('id', tripId);
  if (error) throw error;
}

export async function persistSignupSource(
  userId: string,
  source: { utm_source?: string; utm_medium?: string; utm_campaign?: string; capturedAt?: number }
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ signup_source: source } as never)
    .eq('id', userId)
    .is('signup_source', null);
  if (error) throw error;
}

export async function revokeTripShareLink(tripId: string): Promise<void> {
  const { error } = await supabase.from('trips').update({ share_enabled: false }).eq('id', tripId);
  if (error) throw error;
}

export interface TripShareSummary {
  tripName: string;
  startDate: string;
  endDate: string;
  destination: string | null;
  memberCount: number;
  expenseCount: number;
  spendByCurrency: Record<string, number>;
}

// Public, unauthenticated -- reads only through the SECURITY DEFINER
// get_trip_share RPC, which already refuses to return anything once the
// link is disabled or expired.
export async function getTripShare(shareToken: string): Promise<TripShareSummary | null> {
  const { data, error } = await supabase.rpc('get_trip_share', { p_token: shareToken });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    tripName: row.trip_name,
    startDate: row.start_date,
    endDate: row.end_date,
    destination: row.destination,
    memberCount: Number(row.member_count),
    expenseCount: Number(row.expense_count),
    spendByCurrency: row.spend_by_currency ?? {},
  };
}

// ---------------------------------------------------------------------------
// Previous Members Typeahead Cache & API
// ---------------------------------------------------------------------------

let previousMembersCache: { userId: string; timestamp: number; data: PreviousMemberSuggestion[] } | null = null;
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

export function invalidatePreviousMembersCache() {
  previousMembersCache = null;
}

export async function fetchPreviousTripMembers(userId: string | null | undefined): Promise<PreviousMemberSuggestion[]> {
  const cacheKey = userId || 'anonymous';
  const now = Date.now();
  if (previousMembersCache && previousMembersCache.userId === cacheKey && now - previousMembersCache.timestamp < CACHE_TTL_MS) {
    return previousMembersCache.data;
  }

  try {
    // Fetch all trips visible
    const { data: tripsData, error: tripsErr } = await supabase.from('trips').select('id');
    if (tripsErr || !tripsData || tripsData.length === 0) {
      previousMembersCache = { userId: cacheKey, timestamp: now, data: [] };
      return [];
    }

    const tripIds = tripsData.map((t) => t.id);

    // Fetch members associated with these trips
    const { data: membersData, error: membersErr } = await supabase
      .from('members')
      .select('name, email, linked_user_id, profile:linked_user_id(avatar_url, display_name)')
      .in('trip_id', tripIds);

    if (membersErr) {
      previousMembersCache = { userId: cacheKey, timestamp: now, data: [] };
      return [];
    }

  // Deduplicate and prioritize linked Google accounts
  const memberMap = new Map<string, PreviousMemberSuggestion>();

  (membersData ?? []).forEach((row: any) => {
    const rawName = (row.profile?.display_name || row.name || '').trim();
    if (!rawName) return;

    // Exclude the current user themselves
    if (row.linked_user_id === userId) return;

    const normalizedName = rawName.toLowerCase();
    const existing = memberMap.get(normalizedName);

    const suggestion: PreviousMemberSuggestion = {
      name: rawName,
      linkedUserId: row.linked_user_id || null,
      avatarUrl: row.profile?.avatar_url || null,
      email: row.email || null,
    };

    if (!existing) {
      memberMap.set(normalizedName, suggestion);
    } else {
      // If the new one has a linked account and the existing one does not, prioritize the linked one
      if (!existing.linkedUserId && suggestion.linkedUserId) {
        memberMap.set(normalizedName, suggestion);
      } else if (!existing.avatarUrl && suggestion.avatarUrl) {
        existing.avatarUrl = suggestion.avatarUrl;
      }
      if (!existing.email && suggestion.email) {
        existing.email = suggestion.email;
      }
    }
  });

  // Sort: Google linked members first, then alphabetically
  const results = Array.from(memberMap.values()).sort((a, b) => {
    if (Boolean(a.linkedUserId) !== Boolean(b.linkedUserId)) {
      return a.linkedUserId ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });

    previousMembersCache = { userId: cacheKey, timestamp: now, data: results };
    return results;
  } catch {
    previousMembersCache = { userId: cacheKey, timestamp: now, data: [] };
    return [];
  }
}

export async function searchRemoteMemberSuggestions(
  query: string,
  userId: string | null | undefined
): Promise<PreviousMemberSuggestion[]> {
  const trimmed = query.trim();
  if (!trimmed || !userId) return [];

  try {
    // 1. Search profiles for Google accounts
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, email')
      .ilike('display_name', `%${trimmed}%`)
      .limit(10);

    // 2. Search all members for previous trip participant names
    const { data: membersData } = await supabase
      .from('members')
      .select('name, email, linked_user_id, profile:linked_user_id(avatar_url, display_name)')
      .ilike('name', `%${trimmed}%`)
      .limit(10);

    const memberMap = new Map<string, PreviousMemberSuggestion>();

    (profilesData ?? []).forEach((p: any) => {
      const name = (p.display_name || '').trim();
      if (!name || p.id === userId) return;
      memberMap.set(name.toLowerCase(), {
        name,
        linkedUserId: p.id,
        avatarUrl: p.avatar_url || null,
        email: p.email || null,
      });
    });

    (membersData ?? []).forEach((m: any) => {
      const name = (m.profile?.display_name || m.name || '').trim();
      if (!name || m.linked_user_id === userId) return;
      const norm = name.toLowerCase();
      const existing = memberMap.get(norm);
      if (!existing) {
        memberMap.set(norm, {
          name,
          linkedUserId: m.linked_user_id || null,
          avatarUrl: m.profile?.avatar_url || null,
          email: m.email || null,
        });
      } else if (!existing.linkedUserId && m.linked_user_id) {
        memberMap.set(norm, {
          name,
          linkedUserId: m.linked_user_id,
          avatarUrl: m.profile?.avatar_url || existing.avatarUrl,
          email: m.email || existing.email || null,
        });
      }
    });

    return Array.from(memberMap.values()).sort((a, b) => {
      if (Boolean(a.linkedUserId) !== Boolean(b.linkedUserId)) {
        return a.linkedUserId ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  } catch (err) {
    console.error('Remote member search error:', err);
    return [];
  }
}

export async function lookupProfileByEmail(
  email: string
): Promise<{ id: string; display_name: string | null; avatar_url: string | null } | null> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const { data, error } = await supabase.rpc('lookup_profile_by_email', { p_email: trimmed });
    if (!error && Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    // Fallback direct profile query
    const { data: directData } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .eq('email', trimmed)
      .maybeSingle();
    return (directData as { id: string; display_name: string | null; avatar_url: string | null } | null) || null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Ops Deck: user directory, app config, broadcast, recycle-bin purge
// ---------------------------------------------------------------------------

export async function fetchAllProfilesForAdmin(): Promise<AdminUserRow[]> {
  const withSource = await supabase
    .from('profiles')
    .select('id, email, display_name, banned, created_at, signup_source')
    .order('created_at', { ascending: false });
  const result = withSource.error
    ? await supabase
        .from('profiles')
        .select('id, email, display_name, banned, created_at')
        .order('created_at', { ascending: false })
    : withSource;
  if (result.error) throw result.error;
  return (result.data ?? []).map((p) => ({
    id: p.id,
    email: p.email,
    displayName: p.display_name,
    banned: p.banned,
    createdAt: p.created_at,
    signupSource: (p as { signup_source?: AdminUserRow['signupSource'] }).signup_source ?? null,
  }));
}

export async function fetchSuperadminIds(): Promise<string[]> {
  const { data, error } = await supabase.rpc('get_superadmin_ids');
  if (error) throw error;
  return data ?? [];
}

export async function setUserBanned(userId: string, banned: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_user_banned', { p_user_id: userId, p_banned: banned });
  if (error) throw error;
}

export async function deleteUserAccount(userId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_user', { p_user_id: userId });
  if (error) throw error;
}

// One row per device, so a multi-device user counts once per platform they
// use -- fine for a rough fleet split, not meant to be a unique-user count.
export async function fetchDevicePlatformCounts(): Promise<DevicePlatformCount[]> {
  const [ios, android] = await Promise.all([
    supabase.from('device_push_tokens').select('id', { count: 'exact', head: true }).eq('platform', 'ios'),
    supabase.from('device_push_tokens').select('id', { count: 'exact', head: true }).eq('platform', 'android'),
  ]);
  if (ios.error) throw ios.error;
  if (android.error) throw android.error;
  const counts: DevicePlatformCount[] = [
    { platform: 'ios', count: ios.count ?? 0 },
    { platform: 'android', count: android.count ?? 0 },
  ];
  return counts.filter((row) => row.count > 0);
}

export async function fetchAppConfig(): Promise<Partial<Record<AppConfigKey, unknown>>> {
  const { data, error } = await supabase.rpc('get_app_config');
  if (error) throw error;
  const map: Partial<Record<AppConfigKey, unknown>> = {};
  (data ?? []).forEach((row) => {
    map[row.key as AppConfigKey] = row.value;
  });
  return map;
}

// Single-key read, works for anon (pre-login) callers too -- used by the
// login screen (signup_gate) and the app shell (maintenance_mode), neither
// of which should need the full superadmin-only get_app_config() list.
export async function fetchAppFlag(key: AppConfigKey): Promise<unknown> {
  const { data, error } = await supabase.rpc('get_app_flag', { p_key: key });
  if (error) throw error;
  return data;
}

export async function setAppConfigValue(key: AppConfigKey, value: unknown): Promise<void> {
  const { error } = await supabase.rpc('set_app_config', { p_key: key, p_value: value });
  if (error) throw error;
}

export async function broadcastNotification(title: string, body: string, tripId?: string | null): Promise<number> {
  const { data, error } = await supabase.rpc('broadcast_notification', {
    p_title: title,
    p_body: body,
    p_trip_id: tripId ?? null,
  });
  if (error) throw error;
  return data ?? 0;
}

export async function purgeRecycleBinOlderThan(days: number): Promise<number> {
  const { data, error } = await supabase.rpc('purge_recycle_bin_older_than', { p_days: days });
  if (error) throw error;
  return data ?? 0;
}

export async function fetchNotificationStats(): Promise<NotificationStats> {
  const { data, error } = await supabase.rpc('get_notification_stats');
  if (error) throw error;
  const row = data?.[0];
  return {
    totalCount: row?.total_count ?? 0,
    readCount: row?.read_count ?? 0,
    last7dCount: row?.last_7d_count ?? 0,
  };
}

export async function fetchRecycledExpenseCount(): Promise<number> {
  const { data, error } = await supabase.rpc('count_recycled_expenses');
  if (error) throw error;
  return data ?? 0;
}

// trip_id is null OR is_trip_admin(trip_id) per the RLS policy (0048) --
// a superadmin's is_trip_admin() bypass means this returns every row.
export async function fetchAuditLogs(limit = 200): Promise<AuditLogEntry[]> {
  const { data, error } = await supabase
    .from('security_audit_logs')
    .select('id, trip_id, actor_user_id, action, details, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    tripId: r.trip_id,
    actorUserId: r.actor_user_id,
    action: r.action,
    details: r.details,
    createdAt: r.created_at,
  }));
}

export async function purgeAuditLogsOlderThan(days: number): Promise<number> {
  const { data, error } = await supabase.rpc('purge_audit_logs_older_than', { p_days: days });
  if (error) throw error;
  return data ?? 0;
}

// For actions the superadmin portal performs via plain table writes (trip
// ground/archive/delete, feature-request edits) that have no dedicated
// logging RPC of their own -- log_security_event (0048) is grantable to any
// authenticated user, so the portal calls it directly after the write
// succeeds instead of needing a new RPC per action.
export async function logSuperadminAction(
  tripId: string | null,
  action: string,
  details: Record<string, unknown> = {}
): Promise<void> {
  const { error } = await supabase.rpc('log_security_event', { p_trip_id: tripId, p_action: action, p_details: details });
  if (error) throw error;
}
