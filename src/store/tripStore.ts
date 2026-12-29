import { syncItineraryFromExpenses, type ItinerarySyncResult } from '../utils/itineraryFromExpenses';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Member, Group, Expense, Category, TripState, ExpenseLocation, Trip, TripStop, ChecklistItem, TripNote, MemberRole, ItemizedReceiptConfig, TravelPass, TripFxConfig, ItineraryItem } from '../types';
import type { FeatureFlagKey, ConsumerPackId } from '../types/admin';
import { DEFAULT_FEATURE_FLAGS, isFeatureActive, getPackFlagKeys } from '../utils/featureFlags';
import { trackGrowthEvent } from '../utils/growthTelemetry';
import { hydrateFlagSet } from '../utils/flagPresets';
import { buildAutoGroupName } from '../utils/groupNaming';
import { copyDefaultSplit } from '../utils/defaultSplit';
import { splitConfigForSave } from '../utils/splitConfigForSave';
import { getCurrencyDecimals } from '../utils/currency';
import { isSettlementExpense } from '../utils/settlement';
import { FORMER_MEMBER, type RemovedEntry } from '../utils/coverShare';
import { newId } from '../utils/uuid';
import { applyLiveCollabRow, mergeHomeGraph, mergeTripRoster } from '../utils/tripCollabMerge';
import { reconcileServerBudget } from '../utils/tripBudgetSync';
import { fetchResolvedFeatureFlags, fetchAllFeatureFlagOverrides, setFeatureFlagOverride } from '../services/featureFlagApi';
import { supabase, isMissingSupabaseEnv } from '../services/supabaseClient';
import { loadItinerary, onPlan, pullItinerary, saveItineraryItems } from '../services/itinerarySync';
import {
  fetchMyTripGraph,
  fetchTripRoster,
  fetchExpensesForTrip,
  fetchCategoriesForTrip,
  insertTrip,
  updateTripRow,
  updateTripSimplifyDebts,
  updateTripChecklist,
  updateTripNotes,
  updateTripMemberRoles,
  updateTripSplitExclusionDefaults,
  updateTripCategoryOrder,
  updateTripPasses,
  updateTripFxConfig,
  updateTripBudget,
  archiveTripRow,
  freezeTripRow,
  closeTripRow,
  recordTripCloseoutPulse,
  recordTripSplitwiseImport,
  logSuperadminAction,
  fetchMutedTripIds,
  setTripMutedRow,
  deleteTripRow,
  deleteAllMyTrips,
  insertMember,
  settleRemovedMemberRpc,
  updateMemberRow,
  deleteMemberRow,
  insertGroup,
  updateGroupRow,
  deleteGroupRow,
  insertCategory,
  deleteCategoryRow,
  insertExpense,
  updateExpenseRow,
  deleteExpenseRow,
  restoreExpenseRow,
  permanentlyDeleteExpenseRow,
  purgeDeletedExpensesForTrip,
  fetchDeletedExpensesForTrip,
  insertTripGraph,
  uploadReceipt,
  updateExpensePhotoPaths,
  flagExpenseDispute,
  resolveExpenseDispute,
  setExpenseExcludeFromTotals,
  confirmSettlement,
  approveExpense,
  updateApprovalThreshold,
  invalidatePreviousMembersCache,
  type ExpenseInput,
} from '../services/tripApi';
import { fetchPlaceCoverImage } from '../services/placeImageService';
import { generateDemoData } from '../utils/demoSeed';
import { reverseGeocode, searchPlaces, resolveTripStopCoordinates } from '../utils/geolocation';
import { sendPushNotification } from '../services/pushApi';
import {
  sendExpenseAddedEventMessage,
  sendRefundRecordedEventMessage,
  sendExpenseDisputedEventMessage,
  sendExpenseDisputeResolvedEventMessage,
  sendSettlementRecordedEventMessage,
} from '../services/tripMessagesApi';
import { saveOfflineReceipt, getOfflineReceipt, deleteOfflineReceipt } from '../services/offlineReceiptStore';
import { savePassAttachment, deletePassAttachment } from '../services/passAttachmentStore';
import { schedulePassReminders, cancelPassReminders, rescheduleTripPassReminders } from '../utils/passReminders';
import { validateAndSanitizeBackup } from '../utils/backupValidation';

export function getStoredTripBudget(tripId: string): number | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(`trip.budget.${tripId}`) || localStorage.getItem(`trip_budget_${tripId}`);
    if (!raw) return undefined;
    const val = parseFloat(raw);
    return Number.isFinite(val) && val > 0 ? val : undefined;
  } catch {
    return undefined;
  }
}

const budgetMigratedKey = (tripId: string) => `trip.budget.synced.${tripId}`;

function isTripBudgetMigrated(tripId: string): boolean {
  try {
    return localStorage.getItem(budgetMigratedKey(tripId)) === '1';
  } catch {
    return false;
  }
}

const budgetPendingKey = (tripId: string) => `trip.budget.pending.${tripId}`;

function isTripBudgetPending(tripId: string): boolean {
  try {
    return localStorage.getItem(budgetPendingKey(tripId)) === '1';
  } catch {
    return false;
  }
}

/** The server has this browser's budget: stop uploading it, and let the server value win from now on. */
function markTripBudgetMigrated(tripId: string): void {
  try {
    localStorage.setItem(budgetMigratedKey(tripId), '1');
    localStorage.removeItem(budgetPendingKey(tripId));
  } catch {
    /* storage full or blocked: the upload simply runs again next load */
  }
}

function markTripBudgetPending(tripId: string): void {
  try {
    localStorage.setItem(budgetPendingKey(tripId), '1');
  } catch {
    /* nothing to do */
  }
}

/**
 * Server trips -> budgets to show. The server value wins and is cached here; a budget that lived only in this
 * browser (before migration 0125) is uploaded once. Uploads run in the background.
 */
export function reconcileGraphBudgets(trips: Trip[], canUpload: boolean): Trip[] {
  if (typeof window === 'undefined') return trips;
  return trips.map((t) => {
    const migrated = isTripBudgetMigrated(t.id);
    const r = reconcileServerBudget(t.budget, getStoredTripBudget(t.id), migrated, isTripBudgetPending(t.id));
    if (r.upload) {
      if (canUpload) {
        updateTripBudget(t.id, r.budget)
          .then(() => markTripBudgetMigrated(t.id))
          .catch((err) => console.warn('Trip budget upload deferred:', err));
      }
    } else if (typeof t.budget === 'number' || migrated) {
      setStoredTripBudget(t.id, r.budget);
      markTripBudgetMigrated(t.id);
    }
    return r.budget === t.budget ? t : { ...t, budget: r.budget };
  });
}

export function setStoredTripBudget(tripId: string, budget: number | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    if (!budget || budget <= 0) {
      localStorage.removeItem(`trip.budget.${tripId}`);
      localStorage.removeItem(`trip_budget_${tripId}`);
    } else {
      localStorage.setItem(`trip.budget.${tripId}`, String(budget));
      localStorage.setItem(`trip_budget_${tripId}`, String(budget));
    }
  } catch (e) {
    console.warn('Failed to store trip budget:', e);
  }
}

// Offline capture falls back to a raw-coordinate placeName (see geolocation.ts).
// Once we're syncing (guaranteed online), upgrade it to a real place name.
const COORD_FALLBACK_PATTERN = /^-?\d+\.\d+°, -?\d+\.\d+°$/;

// A manually typed place name (no coords yet, see ExpenseForm's search-place
// fallback) or a raw-coordinate placeName captured while offline both need a
// network round trip to finish resolving. processQueue runs only when online,
// so this is the one place it's safe to do it.
export async function resolvePendingLocation(location: ExpenseLocation | null | undefined): Promise<ExpenseLocation | null | undefined> {
  if (!location) return location;

  if (location.pendingName) {
    const results = await searchPlaces(location.pendingName);
    if (results.length > 0) {
      return { lat: results[0].lat, lng: results[0].lng, placeName: results[0].placeName };
    }
    return { ...location, locationUnresolved: true };
  }

  if (location.placeName && COORD_FALLBACK_PATTERN.test(location.placeName)) {
    const placeName = await reverseGeocode(location.lat, location.lng);
    return { ...location, placeName };
  }

  return location;
}

type SyncQueueItemType =
  | 'addExpense'
  | 'updateExpense'
  | 'deleteExpense'
  | 'restoreExpense'
  | 'permanentlyDeleteExpense'
  | 'emptyRecycleBin'
  | 'createTrip'
  | 'addMember'
  | 'updateMember'
  | 'toggleArchiveMember'
  | 'deleteMember'
  | 'createGroup'
  | 'updateGroup'
  | 'deleteGroup'
  | 'addCategory'
  | 'deleteCategory';

interface SyncQueueItem {
  id: string;
  type: SyncQueueItemType;
  payload: any;
  // enableSyncQueueInspector: failure bookkeeping so the drawer can explain
  // a stuck change. needsAttention items are skipped by processQueue until
  // the user retries or discards them.
  attempts?: number;
  lastError?: string;
  needsAttention?: boolean;
}

interface TripStore extends TripState {
  initialized: boolean;
  // Whose trips the persisted copy holds. Signing out leaves that copy in the
  // browser, so it may only be shown before the server answers when the same
  // account is back.
  cachedTripsUserId: string | null;
  // True while saved trips are on screen and the first server copy is still
  // on its way: a trip missing from `trips` may simply not have arrived.
  homeRefreshing: boolean;
  storageError: string | null;
  // Set to a trip id while that trip's expenses are being (re)fetched from
  // the server, cleared on both success and failure -- lets ExpenseList
  // distinguish "genuinely zero expenses" from "cached data hasn't arrived
  // yet" instead of flashing the empty state during the fetch.
  expensesLoadingTripId: string | null;
  userId: string | null;
  userDisplayName: string | null;
  syncQueue: SyncQueueItem[];
  pendingConflicts: ExpenseConflict[];
  lastBackendSyncedAt: number | null;
  sessionExpired: boolean;
  lastModifiedAt: number;
  enableGeotagging: boolean;
  setEnableGeotagging: (enabled: boolean) => void;

  // Superadmin & Feature Flags
  isSuperadmin: boolean;
  isTravelerPreview: boolean;
  featureFlags: Record<FeatureFlagKey, boolean>;
  tripFlagOverrides: Record<string, Record<string, boolean>>;
  userFlagOverrides: Record<string, Record<string, boolean>>;
  setIsSuperadmin: (value: boolean) => void;
  setIsTravelerPreview: (value: boolean) => void;
  lockSuperadmin: () => void;
  setUserIdentity: (userId: string, displayName: string | null) => void;
  setFeatureFlag: (key: FeatureFlagKey, value: boolean) => Promise<void>;
  setPackFlags: (packId: ConsumerPackId, enabled: boolean) => Promise<void>;
  setTripFlagOverride: (tripId: string, key: FeatureFlagKey, value: boolean | null) => Promise<void>;
  setUserFlagOverride: (userId: string, key: FeatureFlagKey, value: boolean | null) => Promise<void>;
  resetFeatureFlags: () => Promise<void>;
  applyFeatureFlagSet: (flags: Record<FeatureFlagKey, boolean>) => Promise<void>;
  isFeatureEnabled: (key: FeatureFlagKey, context?: { tripId?: string; userId?: string }) => boolean;
  // Pulls this user's resolved flags (global + their trip + their own
  // overrides) from Supabase -- see migration 0064. featureFlags/
  // tripFlagOverrides/userFlagOverrides were previously local-only
  // (zustand persist), so a superadmin toggling a flag on one device
  // never reached any other device at all.
  loadFeatureFlags: (tripId?: string | null) => Promise<void>;
  // Superadmin-only: loads every trip's/user's overrides at once, for the
  // Ops Deck's Per-Trip/Per-Member override panels.
  loadAllFeatureFlagOverrides: () => Promise<void>;

  initialize: () => Promise<void>;
  refreshTrips: (force?: boolean) => Promise<void>;
  refreshActiveTripExpenses: () => Promise<void>;
  // Re-pulls the open trip's packing, notes, passes, members, and expenses
  // when someone else changes them. See migration 0109.
  // silent: a live update, same as a chat message arriving. Do not flash
  // the expenses loading state.
  refreshActiveTripShared: (opts?: { silent?: boolean }) => Promise<void>;
  applyLiveTripRow: (tripId: string, row: Record<string, unknown>) => void;
  clearStorageError: () => void;
  processQueue: () => Promise<void>;
  retrySyncItem: (id: string) => Promise<void>;
  discardSyncItem: (id: string) => Promise<void>;
  queueSync: (type: SyncQueueItemType, payload: any) => void;
  updateLastBackendSyncedAt: (timestamp: number) => void;
  resolveConflictKeepLocal: (expenseId: string) => Promise<void>;
  resolveConflictAcceptServer: (expenseId: string) => void;

  // Trip Actions
  createTrip: (name: string, startDate: string, endDate: string, baseCurrency: string, destination?: string, stops?: TripStop[]) => Promise<void>;
  updateTrip: (id: string, name: string, startDate: string, endDate: string, destination?: string, stops?: TripStop[]) => Promise<void>;
  selectTrip: (id: string | null) => Promise<void>;
  archiveTrip: (id: string, archived: boolean) => Promise<void>;
  freezeTrip: (id: string, frozen: boolean) => Promise<void>;
  closeTrip: (id: string, closed: boolean) => Promise<void>;
  recordCloseoutPulse: (id: string, answer: 'yes' | 'no' | 'skip') => Promise<void>;
  recordSplitwiseImport: (id: string, count: number) => Promise<void>;
  deleteTrip: (id: string) => Promise<void>;
  duplicateTrip: (tripId: string) => Promise<void>;
  setTripBudget: (tripId: string, budget: number | undefined) => Promise<void>;

  // Itinerary Actions
  addItineraryItem: (tripId: string, item: Omit<ItineraryItem, 'id' | 'tripId' | 'createdAt' | 'updatedAt'>) => Promise<ItineraryItem>;
  updateItineraryItem: (tripId: string, itemId: string, patch: Partial<Omit<ItineraryItem, 'id' | 'createdAt'>>) => Promise<void>;
  deleteItineraryItem: (tripId: string, itemId: string) => Promise<void>;
  toggleItineraryItem: (tripId: string, itemId: string) => Promise<void>;
  /** Builds or refreshes expense-linked stops from this trip's expenses. */
  syncItineraryFromExpenses: (tripId: string) => Promise<ItinerarySyncResult>;
  /** Both return the removed stops, so restoreItineraryItems can undo. */
  removeItineraryFromExpenses: (tripId: string) => Promise<ItineraryItem[]>;
  clearItinerary: (tripId: string) => Promise<ItineraryItem[]>;
  restoreItineraryItems: (tripId: string, items: ItineraryItem[]) => Promise<void>;
  /** Puts this browser's saved plan on the trip, then the server's latest. */
  refreshItinerary: (tripId: string) => Promise<void>;

  // Checklist & Notes Actions
  addChecklistItem: (tripId: string, item: Omit<ChecklistItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  batchAddChecklistItems: (tripId: string, items: Array<Omit<ChecklistItem, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  toggleChecklistItem: (tripId: string, itemId: string) => Promise<void>;
  updateChecklistItem: (tripId: string, itemId: string, patch: Partial<Omit<ChecklistItem, 'id' | 'createdAt'>>) => Promise<void>;
  deleteChecklistItem: (tripId: string, itemId: string) => Promise<void>;
  batchDeleteChecklistItems: (tripId: string, itemIds: string[]) => Promise<void>;
  batchCompleteChecklistItems: (tripId: string, itemIds: string[], completed: boolean) => Promise<void>;
  reorderChecklistItems: (tripId: string, orderedItems: ChecklistItem[]) => Promise<void>;
  addTripNote: (tripId: string, note: Omit<TripNote, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTripNote: (tripId: string, noteId: string, patch: Partial<Omit<TripNote, 'id' | 'createdAt'>>) => Promise<void>;
  deleteTripNote: (tripId: string, noteId: string) => Promise<void>;
  batchDeleteTripNotes: (tripId: string, noteIds: string[]) => Promise<void>;

  // Travel Passes & FX Actions
  saveTravelPass: (tripId: string, pass: TravelPass) => Promise<void>;
  deleteTravelPass: (tripId: string, passId: string) => Promise<void>;
  setTripFxConfig: (tripId: string, fxConfig: TripFxConfig) => Promise<void>;
  setTripSimplifyDebts: (tripId: string, simplifyDebts: boolean) => Promise<void>;

  // Per-user, per-trip push-notification mute (see migration 0070) --
  // suppresses FCM pushes only, the in-app panel still gets the row.
  mutedTripIds: Set<string>;
  isTripMuted: (tripId: string) => boolean;
  setTripMuted: (tripId: string, muted: boolean) => Promise<void>;

  // Member Actions
  addMember: (name: string, linkedUserId?: string | null, email?: string | null) => Promise<void>;
  settleRemovedMember: (memberId: string, date: string, entries: RemovedEntry[]) => Promise<boolean>;
  toggleArchiveMember: (id: string) => Promise<void>;
  updateMember: (id: string, name: string, dates?: { joinDate?: string | null; leaveDate?: string | null }, email?: string | null) => Promise<void>;
  deleteMember: (id: string) => Promise<void>;
  setMemberAdminRole: (memberId: string, isAdmin: boolean) => Promise<void>;
  setMemberRole: (memberId: string, role: MemberRole) => Promise<void>;
  setSplitExclusionDefaults: (categoryId: string, excludedMemberIds: string[]) => Promise<void>;
  setCategoryOrder: (categoryOrder: string[]) => Promise<void>;

  // Group Actions
  createGroup: (name: string, memberIds: string[]) => Promise<void>;
  updateGroup: (id: string, name: string, memberIds: string[]) => Promise<void>;
  deleteGroup: (id: string) => Promise<void>;

  // Expense Actions
  addExpense: (expense: Omit<Expense, 'id' | 'tripId' | 'resolvedShares' | 'createdAt' | 'updatedAt' | 'isSettlement' | 'createdByUserId'>) => Promise<string | undefined>;
  updateExpense: (id: string, expense: Omit<Expense, 'id' | 'tripId' | 'resolvedShares' | 'createdAt' | 'updatedAt' | 'isSettlement' | 'createdByUserId'>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addExpensePhoto: (expenseId: string, dataUrl: string) => Promise<void>;
  removeExpensePhoto: (expenseId: string, path: string) => Promise<void>;
  flagExpenseDispute: (expenseId: string, note?: string) => Promise<void>;
  resolveExpenseDispute: (expenseId: string) => Promise<void>;
  toggleExpenseExcludeFromTotals: (expenseId: string, exclude: boolean) => Promise<void>;
  confirmSettlement: (expenseId: string) => Promise<void>;
  approveExpense: (expenseId: string) => Promise<void>;
  updateApprovalThreshold: (tripId: string, threshold: number | null) => Promise<void>;

  // Recycle Bin
  deletedExpenses: Expense[];
  fetchDeletedExpenses: () => Promise<void>;
  restoreExpense: (id: string) => Promise<void>;
  permanentlyDeleteExpense: (id: string) => Promise<void>;
  emptyRecycleBin: () => Promise<void>;

  // Category Actions
  addCategory: (name: string, icon?: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  updateCategoryKeywords: (categoryId: string, keywords: string[]) => Promise<void>;
  resetCategoryKeywords: (categoryId: string) => Promise<void>;

  // Database Backup Actions
  exportDatabase: () => string;
  importDatabase: (jsonString: string) => Promise<{ success: boolean; error?: string }>;
  clearDatabase: () => Promise<void>;
  loadDemoTrip: () => Promise<void>;
}


export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-food', name: 'Food & Dining', icon: '🍔', isCustom: false },
  { id: 'cat-stay', name: 'Stay & Hotel', icon: '🏨', isCustom: false },
  { id: 'cat-travel', name: 'Travel & Transport', icon: '✈️', isCustom: false },
  { id: 'cat-activities', name: 'Activities & Sightseeing', icon: '🎟️', isCustom: false },
  { id: 'cat-shopping', name: 'Shopping', icon: '🛍️', isCustom: false },
  { id: 'cat-misc', name: 'Misc & Others', icon: '📦', isCustom: false },
];

// Pure helper — sorts categories by the trip's saved categoryOrder (an
// array of category IDs); any category not listed there (new custom
// categories created after the order was last saved, or before a user
// ever reorders) keeps its normal position at the end, in insertion order.
export const getOrderedCategories = (categories: Category[], categoryOrder: string[] | undefined): Category[] => {
  if (!categoryOrder || categoryOrder.length === 0) return categories;
  const rank = new Map(categoryOrder.map((id, idx) => [id, idx]));
  return [...categories].sort((a, b) => {
    const ra = rank.has(a.id) ? rank.get(a.id)! : Infinity;
    const rb = rank.has(b.id) ? rank.get(b.id)! : Infinity;
    if (ra !== rb) return ra - rb;
    return 0; // both unlisted -- keep their existing relative (insertion) order
  });
};

// Pure helper — resolves exact money shares for each participant
export const resolveShares = (
  expenseData: {
    amount: number;
    splitMode: string;
    splitConfig?: Record<string, number>;
    itemizedConfig?: ItemizedReceiptConfig;
    paidBy: string;
    currency?: string;
  },
  participants: string[]
): Record<string, number> => {
  const resolvedShares: Record<string, number> = {};
  const { amount, splitMode, splitConfig, itemizedConfig, paidBy, currency } = expenseData;
  const decimals = getCurrencyDecimals(currency || '');
  const scale = Math.pow(10, decimals);

  // A single indivisible remainder unit (e.g. the last ₹0.01, or ¥1 for a
  // zero-decimal currency) always has to land on someone — dump it on the
  // payer (or the first participant) same as before.
  const applyRounding = (shares: Record<string, number>) => {
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    const diff = Number((amount - sum).toFixed(decimals));
    if (diff !== 0) {
      const roundTarget = participants.includes(paidBy) ? paidBy : participants[0];
      if (roundTarget) {
        shares[roundTarget] = Number(((shares[roundTarget] || 0) + diff).toFixed(decimals));
      }
    }
    return shares;
  };

  // Splits computed by dividing the amount (equal/custom/percentage/itemized)
  // can need more than one remainder unit spread around (e.g. splitting
  // ₹100 seven ways). Give each unit to whoever had the largest fractional
  // remainder before rounding (the "largest remainder" apportionment
  // method) instead of piling the whole remainder onto one participant.
  // Ties (e.g. an equal split, where every remainder is identical) go to
  // the payer first, then list order — same participant the old dump-it-all
  // behavior picked, so a single-unit remainder still lands the same place.
  const distributeWithLargestRemainder = (rawShares: Record<string, number>): Record<string, number> => {
    const floorUnits: Record<string, number> = {};
    const remainders: { id: string; frac: number }[] = [];
    let allocatedUnits = 0;

    participants.forEach((id) => {
      const scaled = (rawShares[id] || 0) * scale;
      const floored = Math.floor(scaled);
      floorUnits[id] = floored;
      remainders.push({ id, frac: scaled - floored });
      allocatedUnits += floored;
    });

    let remainingUnits = Math.round(amount * scale) - allocatedUnits;

    remainders.sort((a, b) => {
      if (b.frac !== a.frac) return b.frac - a.frac;
      if (a.id === paidBy) return -1;
      if (b.id === paidBy) return 1;
      return 0;
    });

    let i = 0;
    while (remainingUnits > 0 && i < remainders.length) {
      floorUnits[remainders[i].id] += 1;
      remainingUnits -= 1;
      i++;
    }
    // Defensive: float drift pushed floors past the target — claw back
    // starting from the smallest remainders.
    i = remainders.length - 1;
    while (remainingUnits < 0 && i >= 0) {
      floorUnits[remainders[i].id] -= 1;
      remainingUnits += 1;
      i--;
    }

    const result: Record<string, number> = {};
    participants.forEach((id) => {
      result[id] = Number((floorUnits[id] / scale).toFixed(decimals));
    });
    return result;
  };

  if (splitMode === 'itemized' && itemizedConfig && Array.isArray(itemizedConfig.items) && itemizedConfig.items.length > 0) {
    const memberItemSums: Record<string, number> = {};
    participants.forEach((id) => { memberItemSums[id] = 0; });

    let itemsTotal = 0;
    itemizedConfig.items.forEach((item) => {
      const assigned = (item.assignedMemberIds || []).filter((id) => participants.includes(id));
      const targetMembers = assigned.length > 0 ? assigned : participants;
      const sharePerMember = item.amount / targetMembers.length;
      itemsTotal += item.amount;
      targetMembers.forEach((id) => {
        memberItemSums[id] = (memberItemSums[id] || 0) + sharePerMember;
      });
    });

    const tax = Number(itemizedConfig.tax) || 0;
    const tip = Number(itemizedConfig.tip) || 0;
    const discount = Number(itemizedConfig.discount) || 0;
    const netExtras = tax + tip - discount;

    const rawShares: Record<string, number> = {};
    participants.forEach((id) => {
      const memberSubtotal = memberItemSums[id] || 0;
      let memberExtras = 0;
      if (itemsTotal > 0) {
        memberExtras = (memberSubtotal / itemsTotal) * netExtras;
      } else {
        memberExtras = netExtras / participants.length;
      }
      rawShares[id] = memberSubtotal + memberExtras;
    });

    return distributeWithLargestRemainder(rawShares);
  }

  if (splitMode === 'equal') {
    const rawShares: Record<string, number> = {};
    const raw = amount / participants.length;
    participants.forEach((id) => { rawShares[id] = raw; });
    return distributeWithLargestRemainder(rawShares);
  }

  if (splitMode === 'custom') {
    const config = splitConfig || {};
    const totalWeight = participants.reduce((sum, id) => sum + (config[id] || 1), 0);
    const rawShares: Record<string, number> = {};
    if (totalWeight <= 0) {
      const raw = amount / participants.length;
      participants.forEach((id) => { rawShares[id] = raw; });
    } else {
      participants.forEach((id) => {
        rawShares[id] = ((config[id] || 1) / totalWeight) * amount;
      });
    }
    return distributeWithLargestRemainder(rawShares);
  }

  if (splitMode === 'exact') {
    const config = splitConfig || {};
    participants.forEach((id) => {
      resolvedShares[id] = Number((config[id] || 0).toFixed(decimals));
    });
    return applyRounding(resolvedShares);
  }

  if (splitMode === 'percentage') {
    const config = splitConfig || {};
    const rawShares: Record<string, number> = {};
    participants.forEach((id) => {
      rawShares[id] = ((config[id] || 0) / 100) * amount;
    });
    return distributeWithLargestRemainder(rawShares);
  }

  return resolvedShares;
};

// IDs of expenses with a mutation still sitting in the offline queue —
// addExpense uses a client-generated tempId as payload.id, everything
// else (update/delete/restore/permanentlyDelete) carries the real id.
// These must never be silently overwritten by a server refetch, since
// the server doesn't know about them yet.
export function collectDirtyExpenseIds(syncQueue: { type: string; payload: any }[]): Set<string> {
  const ids = new Set<string>();
  for (const item of syncQueue) {
    if (item.type === 'addExpense' && item.payload?.tempId) {
      ids.add(item.payload.tempId);
    } else if (item.payload?.id) {
      ids.add(item.payload.id);
    }
  }
  return ids;
}

// A sync queue item that failed because the server rejected the write
// (RLS policy, or the row is gone) fails identically forever -- requeuing
// it just makes "Out of sync (N)" stick permanently, even across manual
// syncs. Only requeue errors that are plausibly transient (network, auth).
export function isNonRetryableSyncError(err: unknown): boolean {
  return err instanceof Error && err.message.includes('blocked by a database policy');
}

// Scopes push-notification recipients to the members of ONE trip.
// `members` (the store's flat Record<string, Member>) spans every trip
// the user belongs to, not just the active one — filtering it directly
// (as both addExpense's online save and processQueue's offline replay
// used to) leaks recipients from unrelated trips. Go through the trip's
// own memberIds instead, same as `activeTripMembers` does in App.tsx.
export function getTripNotificationRecipients(
  trips: Trip[],
  members: Record<string, Member>,
  tripId: string,
  excludeUserId: string
): string[] {
  const trip = trips.find((t) => t.id === tripId);
  return (trip?.memberIds ?? [])
    .map((id) => members[id])
    .filter((m): m is Member => !!m && !m.archived && !!m.linkedUserId && m.linkedUserId !== excludeUserId)
    .map((m) => m.linkedUserId as string);
}

function resolveMyMemberId(get: () => TripStore, tripId: string, userId: string): string | null {
  const trip = get().trips.find((t) => t.id === tripId);
  return (
    (trip?.memberIds ?? [])
      .map((id) => get().members[id])
      .find((m) => m && !m.archived && m.linkedUserId === userId)?.id ?? null
  );
}

/** Best-effort chat card after an expense lands or changes; never blocks the expense path. */
async function postExpenseLifecycleChatCard(
  get: () => TripStore,
  tripId: string,
  userId: string,
  expense: Pick<Expense, 'id' | 'title' | 'amount' | 'currency' | 'isSettlement' | 'refundOfExpenseId'>,
  kind: 'added' | 'disputed' | 'dispute_resolved',
  note?: string
): Promise<void> {
  try {
    if (!get().isFeatureEnabled('enableInChatEventCards', { tripId, userId })) return;
    if (!get().isFeatureEnabled('enableTripChat', { tripId, userId })) return;
    const memberId = resolveMyMemberId(get, tripId, userId);
    if (!memberId) return;
    const payload = {
      expenseId: expense.id,
      title: expense.title,
      amount: expense.amount,
      currency: expense.currency,
      note: note || undefined,
    };
    if (kind === 'added') {
      if (expense.refundOfExpenseId) {
        await sendRefundRecordedEventMessage(tripId, memberId, payload);
      } else if (isSettlementExpense(expense)) {
        await sendSettlementRecordedEventMessage(tripId, memberId, payload);
      } else {
        await sendExpenseAddedEventMessage(tripId, memberId, payload);
      }
      return;
    }
    if (!get().isFeatureEnabled('enableExpenseDisputes', { tripId, userId })) return;
    if (kind === 'dispute_resolved') {
      await sendExpenseDisputeResolvedEventMessage(tripId, memberId, payload);
    } else {
      await sendExpenseDisputedEventMessage(tripId, memberId, payload);
    }
  } catch (err) {
    console.warn('[tripStore] postExpenseLifecycleChatCard skipped:', err);
  }
}

async function postExpenseAddedChatCard(
  get: () => TripStore,
  tripId: string,
  userId: string,
  expense: Expense
): Promise<void> {
  await postExpenseLifecycleChatCard(get, tripId, userId, expense, 'added');
}

async function postDisputeChatCard(
  get: () => TripStore,
  expenseId: string,
  resolved: boolean,
  note?: string
): Promise<void> {
  const expense = get().expenses.find((e) => e.id === expenseId);
  const userId = get().userId;
  if (!expense || !userId) return;
  await postExpenseLifecycleChatCard(
    get,
    expense.tripId,
    userId,
    expense,
    resolved ? 'dispute_resolved' : 'disputed',
    note
  );
}

// A restored backup may include trips the importing user only joined (via
// someone else's join code), not trips they own. Clear All Data / delete is
// owner-scoped (deleteAllMyTrips deletes `where owner_id = userId` only), so
// a joined trip is never actually removed from the account — re-inserting it
// here on import would just duplicate it under the importer's ownership.
// When existingTripIds is provided, trips already active in the account are
// skipped. Otherwise, legacy backups with no ownerId or matching ownerId are kept.
export function filterTripsOwnedByUser(trips: Trip[], userId: string, existingTripIds?: string[]): Trip[] {
  if (existingTripIds && existingTripIds.length > 0) {
    return trips.filter((t) => !existingTripIds.includes(t.id));
  }
  return trips.filter((t) => !t.ownerId || t.ownerId === userId);
}

const TRIPS_REFRESH_MIN_INTERVAL_MS = 30_000;
let lastTripsRefreshAt = 0;

// Reconciles a fresh server fetch for one trip against the locally
// cached (persisted) expense list, without disturbing other trips'
// cached data and without clobbering locally-dirty rows (pending
// queue items the server hasn't seen yet).
export function mergeServerExpenses(
  localExpenses: Expense[],
  serverExpenses: Expense[],
  tripId: string,
  dirtyIds: Set<string>
): Expense[] {
  const otherTrips = localExpenses.filter((e) => e.tripId !== tripId);
  const localDirtyForTrip = localExpenses.filter((e) => e.tripId === tripId && dirtyIds.has(e.id));
  const cleanServerForTrip = serverExpenses.filter((e) => !dirtyIds.has(e.id));
  return [...otherTrips, ...cleanServerForTrip, ...localDirtyForTrip].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
  );
}

export type ExpenseConflict = {
  expenseId: string;
  local: Expense;
  server: Expense;
  queuedOp: SyncQueueItemType;
};

export function expensesDifferMeaningfully(a: Expense, b: Expense): boolean {
  const sharesA = JSON.stringify(a.resolvedShares ?? {});
  const sharesB = JSON.stringify(b.resolvedShares ?? {});
  const membersA = JSON.stringify([...(a.splitMemberIds ?? [])].sort());
  const membersB = JSON.stringify([...(b.splitMemberIds ?? [])].sort());
  return (
    a.title !== b.title ||
    a.amount !== b.amount ||
    a.date !== b.date ||
    a.paidBy !== b.paidBy ||
    a.category !== b.category ||
    a.splitMode !== b.splitMode ||
    a.currency !== b.currency ||
    membersA !== membersB ||
    sharesA !== sharesB
  );
}

export function detectExpenseConflicts(
  localExpenses: Expense[],
  serverExpenses: Expense[],
  dirtyIds: Set<string>,
  syncQueue: { type: string; payload: any }[]
): ExpenseConflict[] {
  const serverById = new Map(serverExpenses.map((e) => [e.id, e]));
  const conflicts: ExpenseConflict[] = [];
  for (const local of localExpenses) {
    if (!dirtyIds.has(local.id)) continue;
    const server = serverById.get(local.id);
    if (!server) continue;
    if (!expensesDifferMeaningfully(local, server)) continue;
    const queued = syncQueue.find(
      (q) => q.payload?.id === local.id || q.payload?.tempId === local.id
    );
    conflicts.push({
      expenseId: local.id,
      local,
      server,
      queuedOp: (queued?.type as SyncQueueItemType) || 'updateExpense',
    });
  }
  return conflicts;
}

// The app is usable while this runs, so a trip, member or group edited
// meanwhile would be undone by a copy fetched before the edit: read again,
// a few times at most.
async function fetchSettledTripGraph(get: () => TripStore) {
  for (let attempt = 1; ; attempt++) {
    const before = get();
    const graph = await fetchMyTripGraph();
    const after = get();
    const unchanged = after.trips === before.trips && after.members === before.members && after.groups === before.groups;
    if (unchanged || attempt === 3) return graph;
  }
}

let userDismissedStorageError = false;
let collabWritesInFlight = 0;
let sharedRefreshInFlight = false;
let sharedRefreshQueued = false;
let watchActiveTrip: (tripId: string | null) => void = () => {};
let scheduleActiveTripRefresh: () => void = () => {};

export function sanitizeTripsPasses(trips: Trip[]): { sanitizedTrips: Trip[]; hadDataUrls: boolean } {
  if (!trips || !Array.isArray(trips)) return { sanitizedTrips: [], hadDataUrls: false };
  let hadDataUrls = false;
  const sanitizedTrips = trips.map((t) => {
    if (!t.passes || !Array.isArray(t.passes)) {
      const cached = t.budget ?? getStoredTripBudget(t.id);
      return cached === t.budget ? t : { ...t, budget: cached };
    }
    let modified = false;
    const passes = t.passes.map((p) => {
      if (p.attachmentUrl && p.attachmentUrl.startsWith('data:')) {
        const isPdf = p.attachmentUrl.startsWith('data:application/pdf');
        const key = `idb:${isPdf ? 'pdf' : 'img'}-${p.id}`;
        // Fire-and-forget is acceptable here only because callers that
        // create new attachments (saveTravelPass) await savePassAttachment
        // before writing the idb: key. This path is migration/self-heal.
        void savePassAttachment(key, p.attachmentUrl);
        hadDataUrls = true;
        modified = true;
        return { ...p, attachmentUrl: key };
      }
      return p;
    });
    const storedBudget = getStoredTripBudget(t.id);
    const enrichedBudget = t.budget ?? storedBudget;
    // The itinerary's own records win over whatever copy is cached on the trip.
    const records = loadItinerary(t.id);
    const enrichedItinerary = records.length > 0 ? onPlan(records) : t.itinerary;
    if (modified) {
      if (!isMissingSupabaseEnv) {
        updateTripPasses(t.id, passes).catch((err) => {
          console.warn('Background Supabase pass sanitization error:', err);
        });
      }
      return { ...t, passes, budget: enrichedBudget, itinerary: enrichedItinerary };
    }
    const needsUpdate = t.budget !== enrichedBudget || t.itinerary !== enrichedItinerary;
    return needsUpdate ? { ...t, budget: enrichedBudget, itinerary: enrichedItinerary } : t;
  });
  return { sanitizedTrips, hadDataUrls };
}

/** Never persist base64 receipt previews — they belong in IDB or on the server. */
export function stripExpenseReceiptImages<T extends { receiptImage?: string }>(expenses: T[]): T[] {
  return expenses.map((e) => {
    if (!e.receiptImage) return e;
    const { receiptImage: _omit, ...rest } = e;
    return rest as T;
  });
}

// Wraps localStorage so a write failure (most commonly QuotaExceededError,
// e.g. an offline session queued several receipt photos and blew the
// origin's storage cap) surfaces to the user instead of silently vanishing
// — without this, the app would look like it saved an expense that was
const quotaSafeStorage = {
  getItem: (name: string) => {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(name) : null;
    } catch {
      return null;
    }
  },
  removeItem: (name: string) => {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(name);
    } catch {}
  },
  setItem: (name: string, value: string) => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(name, value);
      const currentErr = useTripStore.getState().storageError;
      if (
        !userDismissedStorageError &&
        currentErr &&
        (currentErr.includes("local storage is full") || currentErr.includes("Failed to save your changes locally"))
      ) {
        useTripStore.setState({ storageError: null });
      }
    } catch (e) {
      console.error('Failed to persist trip data locally:', e);

      // If localStorage is full, attempt emergency relief by migrating heavy base64
      // pass attachments to IndexedDB and stripping receipt previews from expenses/queue.
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        try {
          const parsed = JSON.parse(value);
          let freedCount = 0;
          if (parsed?.state?.trips) {
            for (const t of parsed.state.trips) {
              if (t.passes) {
                for (const p of t.passes) {
                  if (p.attachmentUrl && p.attachmentUrl.startsWith('data:')) {
                    const isPdf = p.attachmentUrl.startsWith('data:application/pdf');
                    const key = `idb:${isPdf ? 'pdf' : 'img'}-${p.id}`;
                    void savePassAttachment(key, p.attachmentUrl);
                    p.attachmentUrl = key;
                    freedCount++;
                  }
                }
              }
            }
          }

          if (parsed?.state?.expenses) {
            for (const exp of parsed.state.expenses) {
              if (exp?.receiptImage) {
                const key = exp.id || `heal-${freedCount}`;
                void saveOfflineReceipt(key, exp.receiptImage);
                delete exp.receiptImage;
                freedCount++;
              }
            }
          }

          if (parsed?.state?.deletedExpenses) {
            for (const exp of parsed.state.deletedExpenses) {
              if (exp?.receiptImage) {
                delete exp.receiptImage;
                freedCount++;
              }
            }
          }

          if (parsed?.state?.syncQueue) {
            for (const item of parsed.state.syncQueue) {
              if (item?.payload?.expenseData?.receiptImage) {
                const key = item.payload.tempId || item.payload.id || `queue-${freedCount}`;
                void saveOfflineReceipt(key, item.payload.expenseData.receiptImage);
                delete item.payload.expenseData.receiptImage;
                freedCount++;
              }
            }
          }

          if (freedCount > 0) {
            const cleanedValue = JSON.stringify(parsed);
            localStorage.setItem(name, cleanedValue);
            setTimeout(() => {
              useTripStore.setState((s) => ({
                trips: s.trips.map((t) => ({
                  ...t,
                  passes: t.passes?.map((p) => {
                    if (p.attachmentUrl && p.attachmentUrl.startsWith('data:')) {
                      const isPdf = p.attachmentUrl.startsWith('data:application/pdf');
                      return { ...p, attachmentUrl: `idb:${isPdf ? 'pdf' : 'img'}-${p.id}` };
                    }
                    return p;
                  }),
                })),
                expenses: stripExpenseReceiptImages(s.expenses),
                deletedExpenses: stripExpenseReceiptImages(s.deletedExpenses),
                storageError: null,
              }));
            }, 0);
            return;
          }
        } catch (cleanupErr) {
          console.error('Emergency quota cleanup failed:', cleanupErr);
        }
      }

      if (!userDismissedStorageError) {
        const message =
          e instanceof DOMException && e.name === 'QuotaExceededError'
            ? "Your device's local storage is full — recent changes may not be saved. Free up space or back up your data from Settings."
            : 'Failed to save your changes locally.';
        // Guard against re-triggering this same failing write
        if (useTripStore.getState().storageError !== message) {
          useTripStore.setState({ storageError: message });
        }
      }
    }
  },
};

export const useTripStore = create<TripStore>()(
  persist(
    (set, get) => {
  /** Puts the plan on the trip, leaving state alone when nothing changed. */
  // First load of the open trip's expenses and categories.
  const loadActiveTripExpenses = async () => {
    const tripId = get().activeTripId;
    if (!tripId) return;
    const [serverExpenses, customCategories] = await Promise.all([
      fetchExpensesForTrip(tripId),
      fetchCategoriesForTrip(tripId),
    ]);
    const dirtyIds = collectDirtyExpenseIds(get().syncQueue);
    set((state) => ({
      expenses: mergeServerExpenses(state.expenses, serverExpenses, tripId, dirtyIds),
      pendingConflicts: detectExpenseConflicts(
        state.expenses.filter((e) => e.tripId === tripId),
        serverExpenses,
        dirtyIds,
        state.syncQueue
      ),
      // The person may have moved to another trip while this was loading.
      ...(state.activeTripId === tripId ? { categories: [...DEFAULT_CATEGORIES, ...customCategories] } : {}),
    }));
  };

  const applyItinerary = (tripId: string, records: ItineraryItem[]) => {
    const plan = onPlan(records);
    set((state) => {
      const trip = state.trips.find((t) => t.id === tripId);
      if (!trip || JSON.stringify(trip.itinerary ?? []) === JSON.stringify(plan)) return state;
      return { trips: state.trips.map((t) => (t.id === tripId ? { ...t, itinerary: plan } : t)) };
    });
  };
  /** Removes stops for everyone and returns them for Undo. A stop that no longer exists as an expense link stays removed. */
  const removeStops = (tripId: string, match: (i: ItineraryItem) => boolean) => {
    const gone = onPlan(loadItinerary(tripId)).filter(match);
    const now = Date.now();
    applyItinerary(tripId, saveItineraryItems(tripId, gone.map((i) => ({ ...i, deletedAt: now, updatedAt: now }))));
    return gone;
  };
  const setError = (e: unknown) => {
    // If the device is offline, Supabase env isn't configured, or we're in
    // local demo mode, suppress network errors — all three are expected to
    // run without a reachable backend. A real superadmin session (see
    // 0057_superadmin_identity_and_rls.sql) surfaces errors like any user.
    const isDemo = get().userId === 'demo-user-superadmin';
    if (!navigator.onLine || isMissingSupabaseEnv || isDemo) {
      console.warn('Trip store operation offline/demo/local (deferred/cached):', e);
      return;
    }
    console.error('Trip store sync error:', e);
    set({ storageError: e instanceof Error ? e.message : 'Failed to sync with the server.' });
  };

  const syncCollab = async (write: () => Promise<void>) => {
    collabWritesInFlight += 1;
    try {
      await write();
    } catch (e) {
      setError(e);
    } finally {
      collabWritesInFlight = Math.max(0, collabWritesInFlight - 1);
      scheduleActiveTripRefresh();
    }
  };

  const toExpenseInput = (
    e: Omit<Expense, 'id' | 'tripId' | 'resolvedShares' | 'createdAt' | 'updatedAt' | 'isSettlement' | 'createdByUserId'>,
    resolvedShares: Record<string, number>,
    extra?: { id?: string; receiptPath?: string; approvalStatus?: 'confirmed' | 'pending_approval' }
  ): ExpenseInput => ({
    id: extra?.id,
    title: e.title,
    amount: e.amount,
    currency: e.currency,
    category: e.category,
    date: e.date,
    paidBy: e.paidBy,
    splitMode: e.splitMode,
    splitMemberIds: e.splitMemberIds,
    splitConfig: e.splitConfig,
    itemizedConfig: e.itemizedConfig,
    refundOfExpenseId: e.refundOfExpenseId ?? null,
    excludeFromTotals: e.excludeFromTotals,
    resolvedShares,
    receiptPath: extra?.receiptPath,
    location: e.location ?? null,
    approvalStatus: extra?.approvalStatus,
  });

  // A settlement is never gated by the threshold -- enableSettlementConfirmation
  // already covers settlement trust from the recipient's side, gating both
  // would just be two confirmation steps for the same money movement.
  const computeApprovalStatus = (
    trip: Trip | undefined,
    thresholdEnabled: boolean,
    isSettlement: boolean,
    amount: number
  ): 'confirmed' | 'pending_approval' => {
    if (isSettlement || !thresholdEnabled) return 'confirmed';
    const threshold = trip?.approvalThreshold;
    if (!threshold || threshold <= 0) return 'confirmed';
    return amount >= threshold ? 'pending_approval' : 'confirmed';
  };

  return {
    trips: [],
    activeTripId: null,
    members: {},
    groups: {},
    expenses: [],
    deletedExpenses: [],
    categories: DEFAULT_CATEGORIES,
    initialized: false,
    cachedTripsUserId: null,
    homeRefreshing: false,
    storageError: null,
    expensesLoadingTripId: null,
    userId: null,
    userDisplayName: null,
    syncQueue: [],
    pendingConflicts: [],
    lastBackendSyncedAt: null,
    sessionExpired: false,
    lastModifiedAt: Date.now(),
    enableGeotagging: false,
    mutedTripIds: new Set<string>(),

    // Superadmin & Feature Flags
    isSuperadmin: false,
    isTravelerPreview: false,
    featureFlags: DEFAULT_FEATURE_FLAGS,
    tripFlagOverrides: {},
    userFlagOverrides: {},

    setIsTravelerPreview: (value: boolean) => {
      set({ isTravelerPreview: value, lastModifiedAt: Date.now() });
    },

    // Trusts the caller: authStore's signInSuperadmin only calls this after
    // Supabase's is_superadmin() RPC confirms the real, signed-in session is
    // in the superadmins table (see supabase/migrations/0045). This store
    // never verifies credentials itself.
    setIsSuperadmin: (value: boolean) => {
      set((s) => ({
        isSuperadmin: value,
        userId: value ? s.userId || 'superadmin-root-user-id' : s.userId,
        userDisplayName: value ? s.userDisplayName || 'Super Admin' : s.userDisplayName,
        lastModifiedAt: Date.now(),
      }));
    },

    setUserIdentity: (userId: string, displayName: string | null) => {
      set({ userId, userDisplayName: displayName, lastModifiedAt: Date.now() });
    },

    lockSuperadmin: () => {
      set({ isSuperadmin: false, lastModifiedAt: Date.now() });
    },

    // Optimistic: local state updates immediately so the Ops Deck toggle
    // feels instant, then the RPC persists it (migration 0064) so every
    // other device picks it up next time it calls loadFeatureFlags(). On
    // RPC failure this deliberately doesn't roll back -- console.error is
    // enough for an admin-only action the superadmin can just retry.
    setFeatureFlag: async (key: FeatureFlagKey, value: boolean) => {
      set((s) => ({
        featureFlags: { ...s.featureFlags, [key]: value },
        lastModifiedAt: Date.now(),
      }));
      try {
        await setFeatureFlagOverride('global', '', key, value);
      } catch (e) {
        console.error('Failed to persist global feature flag:', e);
      }
    },

    setPackFlags: async (packId: ConsumerPackId, enabled: boolean) => {
      const keys = getPackFlagKeys(packId);
      if (keys.length === 0) return;
      set((s) => {
        const next = { ...s.featureFlags };
        for (const k of keys) {
          next[k] = enabled;
        }
        return {
          featureFlags: next,
          lastModifiedAt: Date.now(),
        };
      });
      try {
        await Promise.all(
          keys.map((k) => setFeatureFlagOverride('global', '', k, enabled))
        );
      } catch (e) {
        console.error('Failed to persist pack feature flags:', e);
      }
    },

    setTripFlagOverride: async (tripId: string, key: FeatureFlagKey, value: boolean | null) => {
      set((s) => {
        const existing = { ...(s.tripFlagOverrides[tripId] || {}) };
        if (value === null) delete existing[key];
        else existing[key] = value;
        return {
          tripFlagOverrides: { ...s.tripFlagOverrides, [tripId]: existing },
          lastModifiedAt: Date.now(),
        };
      });
      try {
        await setFeatureFlagOverride('trip', tripId, key, value);
      } catch (e) {
        console.error('Failed to persist trip feature flag override:', e);
      }
    },

    setUserFlagOverride: async (userId: string, key: FeatureFlagKey, value: boolean | null) => {
      set((s) => {
        const existing = { ...(s.userFlagOverrides[userId] || {}) };
        if (value === null) delete existing[key];
        else existing[key] = value;
        return {
          userFlagOverrides: { ...s.userFlagOverrides, [userId]: existing },
          lastModifiedAt: Date.now(),
        };
      });
      try {
        await setFeatureFlagOverride('user', userId, key, value);
      } catch (e) {
        console.error('Failed to persist user feature flag override:', e);
      }
    },

    resetFeatureFlags: async () => {
      set({
        featureFlags: DEFAULT_FEATURE_FLAGS,
        tripFlagOverrides: {},
        userFlagOverrides: {},
        lastModifiedAt: Date.now(),
      });
      try {
        const all = await fetchAllFeatureFlagOverrides();
        await Promise.all(all.filter((o) => o.scope === 'global').map((o) => setFeatureFlagOverride('global', '', o.flagKey, null)));
      } catch (e) {
        console.error('Failed to clear global feature flag overrides:', e);
      }
    },

    applyFeatureFlagSet: async (flags) => {
      const next = hydrateFlagSet(flags);
      set({
        featureFlags: next,
        lastModifiedAt: Date.now(),
      });
      const keys = Object.keys(DEFAULT_FEATURE_FLAGS) as FeatureFlagKey[];
      try {
        await Promise.all(keys.map((k) => setFeatureFlagOverride('global', '', k, next[k])));
      } catch (e) {
        console.error('Failed to persist feature flag set:', e);
      }
    },

    loadFeatureFlags: async (tripId?: string | null) => {
      try {
        const effectiveTripId = tripId !== undefined ? tripId : get().activeTripId;
        const resolved = await fetchResolvedFeatureFlags(effectiveTripId ?? null);
        if (!resolved) return;
        const userId = get().userId;
        set((s) => ({
          featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...resolved.global },
          tripFlagOverrides: effectiveTripId ? { ...s.tripFlagOverrides, [effectiveTripId]: resolved.trip } : s.tripFlagOverrides,
          userFlagOverrides: userId ? { ...s.userFlagOverrides, [userId]: resolved.user } : s.userFlagOverrides,
        }));
      } catch (e) {
        console.warn('Failed to load feature flags (using cached values):', e);
      }
    },

    loadAllFeatureFlagOverrides: async () => {
      try {
        const all = await fetchAllFeatureFlagOverrides();
        const tripFlagOverrides: Record<string, Record<string, boolean>> = {};
        const userFlagOverrides: Record<string, Record<string, boolean>> = {};
        let globalFlags: Record<string, boolean> = {};
        for (const o of all) {
          if (o.scope === 'global') {
            globalFlags = { ...globalFlags, [o.flagKey]: o.value };
          } else if (o.scope === 'trip') {
            tripFlagOverrides[o.scopeId] = { ...(tripFlagOverrides[o.scopeId] || {}), [o.flagKey]: o.value };
          } else if (o.scope === 'user') {
            userFlagOverrides[o.scopeId] = { ...(userFlagOverrides[o.scopeId] || {}), [o.flagKey]: o.value };
          }
        }
        set({
          featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...globalFlags },
          tripFlagOverrides,
          userFlagOverrides,
        });
      } catch (e) {
        console.warn('Failed to load all feature flag overrides:', e);
      }
    },

    isFeatureEnabled: (key: FeatureFlagKey, context?: { tripId?: string; userId?: string }) => {
      const s = get();
      return isFeatureActive(key, s.featureFlags, {
        isSuperadmin: s.isSuperadmin,
        isTravelerPreview: s.isTravelerPreview,
        tripId: context?.tripId || s.activeTripId || undefined,
        userId: context?.userId || s.userId || undefined,
        tripOverrides: s.tripFlagOverrides,
        userOverrides: s.userFlagOverrides,
      });
    },

    setEnableGeotagging: (enabled: boolean) => {
      set({
        enableGeotagging: enabled,
        lastModifiedAt: Date.now(),
      });
    },

    updateLastBackendSyncedAt: (timestamp: number) => {
      set({ lastBackendSyncedAt: timestamp });
    },

    // Trip data is rehydrated from localStorage (via the zustand `persist`
    // middleware) synchronously before this ever runs, so there's real
    // data on screen immediately regardless of connectivity. This only
    // needs to resolve the current user and, if online, reconcile that
    // cached data against the server.
    initialize: async () => {
      if (get().initialized) return;

      // Registered unconditionally — a session that starts offline must
      // still auto-sync the moment connectivity returns, rather than only
      // wiring this up inside the network-fetch success path below.
      window.addEventListener('online', () => {
        get().processQueue();
      });

      // Direct raw localStorage sanitization if legacy data was stored before this fix:
      try {
        const rawStore = typeof localStorage !== 'undefined' ? localStorage.getItem('trip-tracker-store-v1') : null;
        if (rawStore && rawStore.includes('data:application/pdf')) {
          const parsed = JSON.parse(rawStore);
          if (parsed?.state?.trips) {
            const { sanitizedTrips, hadDataUrls } = sanitizeTripsPasses(parsed.state.trips);
            if (hadDataUrls) {
              parsed.state.trips = sanitizedTrips;
              localStorage.setItem('trip-tracker-store-v1', JSON.stringify(parsed));
            }
          }
        }
      } catch (err) {
        console.warn('Startup raw localStorage sanitization warning:', err);
      }

      // Emergency Quota Reliever: if any passes currently in in-memory state contain legacy base64 data URLs,
      // migrate them to IndexedDB immediately and cleanse in-memory state.
      try {
        const rawTrips = get().trips || [];
        const { sanitizedTrips, hadDataUrls } = sanitizeTripsPasses(rawTrips);
        if (hadDataUrls) {
          set({ trips: sanitizedTrips, storageError: null });
        }
      } catch (e) {
        console.warn('Pass attachment startup sanitization skipped:', e);
      }

      // getSession() reads the persisted local session (no network round
      // trip) — unlike getUser(), which calls the Auth server and would
      // hang indefinitely if the app boots while offline.
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      const userId = user?.id ?? null;
      const userDisplayName =
        (user?.user_metadata?.full_name as string | undefined) ||
        (user?.user_metadata?.name as string | undefined) ||
        user?.email?.split('@')[0] ||
        null;

      if (userId === 'demo-user-superadmin' || !navigator.onLine || isMissingSupabaseEnv) {
        set({ userId, userDisplayName, initialized: true, storageError: null });
        return;
      }

      // The same account's saved trips go on screen now; the server copy
      // replaces them below. Anyone else's stay behind the loader.
      const showSaved = userId !== null && get().cachedTripsUserId === userId;
      if (showSaved) {
        set({ userId, userDisplayName, initialized: true, homeRefreshing: true, storageError: null });
      }

      void get().loadFeatureFlags();
      if (userId) {
        void fetchMutedTripIds(userId).then((ids) => set({ mutedTripIds: new Set(ids) })).catch(() => {});
      }

      try {
        const idsAtStart = new Set(get().trips.map((t) => t.id));
        const [graph] = await Promise.all([
          fetchSettledTripGraph(get),
          showSaved ? loadActiveTripExpenses() : Promise.resolve(),
        ]);
        const { sanitizedTrips: cleanGraphTrips } = sanitizeTripsPasses(reconcileGraphBudgets(graph.trips, true));
        graph.trips = cleanGraphTrips;

        if (!showSaved && graph.trips.some((t) => t.id === get().activeTripId)) {
          await loadActiveTripExpenses();
        }

        set((state) => {
          const queuedTripIds = new Set<string>(
            state.syncQueue.filter((i) => i.type === 'createTrip').map((i) => i.payload?.tripTempId)
          );
          const next = showSaved
            ? mergeHomeGraph(state, graph, idsAtStart, queuedTripIds, collabWritesInFlight > 0)
            : graph;
          return {
            ...next,
            activeTripId: next.trips.some((t) => t.id === state.activeTripId) ? state.activeTripId : null,
            userId,
            userDisplayName,
            cachedTripsUserId: userId,
            initialized: true,
            homeRefreshing: false,
            storageError: null,
          };
        });

        if (get().syncQueue.length > 0) {
          get().processQueue();
        }
        watchActiveTrip(get().activeTripId);
      } catch (e) {
        console.warn('Initial trip load failed or offline:', e);
        set({
          userId,
          userDisplayName,
          initialized: true,
          homeRefreshing: false,
          storageError: (navigator.onLine && !isMissingSupabaseEnv) ? 'Failed to load your trips. Check your connection and reload.' : null,
        });
      }
    },

    // Re-pulls the trip/member/group list without disturbing the active
    // trip's loaded expenses/categories — used after joining a new trip via
    // an invite link, since that trip won't be in `trips` yet, and by a
    // realtime "you were added to a trip" notification. Throttled since a
    // pull/swipe gesture can trigger this repeatedly in quick succession
    // and there's rarely anything new within a few seconds of the last
    // fetch.
    refreshTrips: async (force?: boolean) => {
      const now = Date.now();
      if (!force && now - lastTripsRefreshAt < TRIPS_REFRESH_MIN_INTERVAL_MS) return;
      lastTripsRefreshAt = now;
      try {
        const graph = await fetchMyTripGraph();
        const { sanitizedTrips: cleanGraphTrips } = sanitizeTripsPasses(reconcileGraphBudgets(graph.trips, true));
        set({ ...graph, trips: cleanGraphTrips, cachedTripsUserId: get().userId, storageError: null });
      } catch (e) {
        setError(e);
      }
    },

    // Re-pulls the active trip's expenses/categories — used when a
    // realtime notification signals someone else changed an expense on
    // the trip currently being viewed (see notificationsStore.ts), so
    // that shows up live instead of only after a manual reload.
    refreshActiveTripExpenses: async () => {
      const tripId = get().activeTripId;
      if (!tripId || !navigator.onLine) return;
      set({ expensesLoadingTripId: tripId });
      try {
        const [serverExpenses, customCategories] = await Promise.all([
          fetchExpensesForTrip(tripId),
          fetchCategoriesForTrip(tripId),
        ]);
        const dirtyIds = collectDirtyExpenseIds(get().syncQueue);
        set((state) => ({
          expenses: mergeServerExpenses(state.expenses, serverExpenses, tripId, dirtyIds),
          pendingConflicts: detectExpenseConflicts(
            state.expenses.filter((e) => e.tripId === tripId),
            serverExpenses,
            dirtyIds,
            state.syncQueue
          ),
          categories: [...DEFAULT_CATEGORIES, ...customCategories],
          storageError: null,
        }));
      } catch (e) {
        setError(e);
      } finally {
        set((state) => (state.expensesLoadingTripId === tripId ? { expensesLoadingTripId: null } : {}));
      }
    },

    applyLiveTripRow: (tripId, row) => {
      if (get().activeTripId !== tripId) return;
      const keepLocalCollab = collabWritesInFlight > 0;
      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? applyLiveCollabRow(t, row, keepLocalCollab) : t)),
      }));
    },

    refreshActiveTripShared: async (opts) => {
      const tripId = get().activeTripId;
      if (!tripId || !navigator.onLine || isMissingSupabaseEnv) return;
      if (sharedRefreshInFlight) {
        sharedRefreshQueued = true;
        return;
      }
      sharedRefreshInFlight = true;
      const keepLocalCollab = collabWritesInFlight > 0;
      if (!opts?.silent) set({ expensesLoadingTripId: tripId });
      try {
        const [roster, serverExpenses, customCategories, stops] = await Promise.all([
          fetchTripRoster(tripId),
          fetchExpensesForTrip(tripId),
          fetchCategoriesForTrip(tripId),
          pullItinerary(tripId),
        ]);
        if (get().activeTripId !== tripId) return;
        const dirtyIds = collectDirtyExpenseIds(get().syncQueue);
        set((state) => {
          const rosterPatch = roster
            ? mergeTripRoster(state.trips, state.members, state.groups, tripId, roster, keepLocalCollab)
            : { trips: state.trips, members: state.members, groups: state.groups };
          return {
            ...rosterPatch,
            expenses: mergeServerExpenses(state.expenses, serverExpenses, tripId, dirtyIds),
            pendingConflicts: detectExpenseConflicts(
              state.expenses.filter((e) => e.tripId === tripId),
              serverExpenses,
              dirtyIds,
              state.syncQueue
            ),
            categories: [...DEFAULT_CATEGORIES, ...customCategories],
            storageError: null,
          };
        });
        applyItinerary(tripId, stops);
      } catch (e) {
        setError(e);
      } finally {
        sharedRefreshInFlight = false;
        if (!opts?.silent) {
          set((state) => (state.expensesLoadingTripId === tripId ? { expensesLoadingTripId: null } : {}));
        }
        if (sharedRefreshQueued) {
          sharedRefreshQueued = false;
          void get().refreshActiveTripShared({ silent: true });
        }
      }
    },

    clearStorageError: () => {
      userDismissedStorageError = true;
      const state = get();
      const { sanitizedTrips, hadDataUrls } = sanitizeTripsPasses(state.trips || []);
      if (hadDataUrls) {
        set({ trips: sanitizedTrips, storageError: null });
      } else {
        set({ storageError: null });
      }
    },

    queueSync: (type, payload) => {
      const newQueue = [...get().syncQueue, { id: newId(), type, payload }];
      set({ syncQueue: newQueue, lastModifiedAt: Date.now() });
    },

    resolveConflictKeepLocal: async (expenseId) => {
      const conflict = get().pendingConflicts.find((c) => c.expenseId === expenseId);
      if (!conflict) return;
      // Drop the conflict so processQueue may flush the queued local write.
      set((state) => ({
        pendingConflicts: state.pendingConflicts.filter((c) => c.expenseId !== expenseId),
      }));
      if (navigator.onLine) {
        await get().processQueue();
      }
    },

    resolveConflictAcceptServer: (expenseId) => {
      const conflict = get().pendingConflicts.find((c) => c.expenseId === expenseId);
      if (!conflict) return;
      set((state) => ({
        expenses: state.expenses.map((e) => (e.id === expenseId ? conflict.server : e)),
        syncQueue: state.syncQueue.filter(
          (item) => item.payload?.id !== expenseId && item.payload?.tempId !== expenseId
        ),
        pendingConflicts: state.pendingConflicts.filter((c) => c.expenseId !== expenseId),
        lastModifiedAt: Date.now(),
      }));
    },

    processQueue: async () => {
      if (!navigator.onLine) return;

      // A device offline longer than the access token's lifetime comes
      // back with a stale token — retrying queued items against it would
      // fail identically forever. Refresh (or fail loud) before spending
      // any retries.
      const { data: { session } } = await supabase.auth.getSession();
      const isExpired = !session || (session.expires_at ? session.expires_at * 1000 < Date.now() : false);
      if (isExpired) {
        const { data, error } = await supabase.auth.refreshSession();
        if (error || !data.session) {
          set({ sessionExpired: true });
          return;
        }
      }
      set({ sessionExpired: false });

      if (get().syncQueue.length === 0) return;
      const queue = [...get().syncQueue];
      set({ syncQueue: [] });
      const inspectorOn = get().isFeatureEnabled('enableSyncQueueInspector');

      for (const item of queue) {
        if (inspectorOn && item.needsAttention) {
          set((state) => ({ syncQueue: [...state.syncQueue, item] }));
          continue;
        }
        try {
          if (item.type === 'addExpense') {
            const { tempId, expenseData } = item.payload;
            const tripId = get().activeTripId;
            const userId = get().userId;
            if (tripId && userId) {
              const participants = expenseData.splitMemberIds.filter((id: string) => get().members[id] && !get().members[id].archived);
              const resolvedShares = resolveShares(expenseData, participants);
              // The receipt photo may have been staged in IndexedDB instead
              // of traveling inline (see addExpense) — only deleted below
              // once the WHOLE item succeeds, so a later failure in this
              // same try block (e.g. insertExpense) doesn't lose the photo
              // on retry.
              const offlineReceipt = await getOfflineReceipt(tempId);
              let receiptPath: string | undefined;
              if (offlineReceipt) {
                receiptPath = await uploadReceipt(tripId, tempId, offlineReceipt);
              } else if (expenseData.receiptImage) {
                receiptPath = await uploadReceipt(tripId, tempId, expenseData.receiptImage);
              }
              const location = await resolvePendingLocation(expenseData.location);
              const approvalStatus = computeApprovalStatus(
                get().trips.find((t) => t.id === tripId),
                get().isFeatureEnabled('enableExpenseApprovalThreshold', { tripId, userId }),
                isSettlementExpense({ title: expenseData.title }),
                expenseData.amount
              );
              const savedExpense = await insertExpense(tripId, userId, toExpenseInput({ ...expenseData, location }, resolvedShares, { id: tempId, receiptPath, approvalStatus }));
              set((state) => ({
                expenses: state.expenses.map((e) => (e.id === tempId ? savedExpense : e)),
                trips: state.trips.map((t) => (t.id === tripId ? { ...t, updatedAt: Date.now() } : t)),
              }));
              if (offlineReceipt) await deleteOfflineReceipt(tempId);

              const trip = get().trips.find((t) => t.id === tripId);
              const recipients = getTripNotificationRecipients(get().trips, get().members, tripId, userId);
              sendPushNotification(
                recipients,
                trip?.name || 'Trip Tracker',
                savedExpense.refundOfExpenseId ? 'expense_refunded' : 'expense_added',
                { expenseTitle: savedExpense.title, amount: savedExpense.amount.toFixed(2), currency: savedExpense.currency },
                tripId
              );
              void postExpenseAddedChatCard(get, tripId, userId, savedExpense);
            }
          } else if (item.type === 'updateExpense') {
            const { id, expenseData } = item.payload;
            // Do not blind-overwrite the server while a conflict is unresolved.
            if (get().pendingConflicts.some((c) => c.expenseId === id)) {
              set((state) => ({ syncQueue: [...state.syncQueue, item] }));
              continue;
            }
            const tripId = get().activeTripId;
            if (tripId) {
              const participants = expenseData.splitMemberIds.filter((mId: string) => get().members[mId] && !get().members[mId].archived);
              const resolvedShares = resolveShares(expenseData, participants);
              const offlineReceipt = await getOfflineReceipt(id);
              let receiptPath: string | undefined;
              if (offlineReceipt) {
                receiptPath = await uploadReceipt(tripId, id, offlineReceipt);
              } else if (expenseData.receiptImage) {
                receiptPath = await uploadReceipt(tripId, id, expenseData.receiptImage);
              }
              const location = await resolvePendingLocation(expenseData.location);
              await updateExpenseRow(id, toExpenseInput({ ...expenseData, location }, resolvedShares, { receiptPath }));
              set((state) => ({
                expenses: state.expenses.map((e) => (e.id === id ? { ...e, location: location ?? undefined } : e)),
              }));
              if (offlineReceipt) await deleteOfflineReceipt(id);
            }
          } else if (item.type === 'deleteExpense') {
            const { id, userId: deletedByUserId } = item.payload;
            await deleteExpenseRow(id, deletedByUserId || '');
          } else if (item.type === 'restoreExpense') {
            const { id } = item.payload;
            await restoreExpenseRow(id);
          } else if (item.type === 'permanentlyDeleteExpense') {
            const { id } = item.payload;
            await permanentlyDeleteExpenseRow(id);
          } else if (item.type === 'emptyRecycleBin') {
            const { tripId } = item.payload;
            await purgeDeletedExpensesForTrip(tripId);
          } else if (item.type === 'createTrip') {
            const { tripTempId, memberTempId, name, startDate, endDate, baseCurrency, destination, ownerId, creatorName } = item.payload;
            const trip = await insertTrip({ name, startDate, endDate, baseCurrency, destination, ownerId, id: tripTempId });
            const creatorMember = await insertMember(trip.id, creatorName, ownerId, memberTempId);
            set((state) => ({
              trips: state.trips.map((t) => (t.id === tripTempId ? { ...trip, memberIds: [memberTempId], adminMemberIds: [memberTempId], expenseCount: 0 } : t)),
              members: { ...state.members, [memberTempId]: creatorMember },
            }));
          } else if (item.type === 'addMember') {
            const { tempId, name, linkedUserId, tripId } = item.payload;
            const member = await insertMember(tripId, name, linkedUserId || undefined, tempId);
            invalidatePreviousMembersCache();
            set((state) => ({ members: { ...state.members, [tempId]: member } }));
          } else if (item.type === 'updateMember') {
            const { id, name, email, join_date, leave_date } = item.payload;
            await updateMemberRow(id, {
              name,
              ...(email !== undefined ? { email } : {}),
              ...(join_date !== undefined ? { join_date } : {}),
              ...(leave_date !== undefined ? { leave_date } : {}),
            });
          } else if (item.type === 'toggleArchiveMember') {
            const { id, archived } = item.payload;
            await updateMemberRow(id, { archived });
          } else if (item.type === 'deleteMember') {
            const { id, groupsToDissolve, groupsToRename } = item.payload;
            await deleteMemberRow(id);
            await Promise.all([
              ...groupsToDissolve.map((gid: string) => deleteGroupRow(gid)),
              ...groupsToRename.map((g: { id: string; name: string; memberIds: string[] }) => updateGroupRow(g.id, g.name, g.memberIds)),
            ]);
          } else if (item.type === 'createGroup') {
            const { tempId, name, memberIds, tripId } = item.payload;
            const group = await insertGroup(tripId, name, memberIds, tempId);
            set((state) => ({ groups: { ...state.groups, [tempId]: group } }));
          } else if (item.type === 'updateGroup') {
            const { id, name, memberIds } = item.payload;
            await updateGroupRow(id, name, memberIds);
          } else if (item.type === 'deleteGroup') {
            const { groupId } = item.payload;
            await deleteGroupRow(groupId);
          } else if (item.type === 'addCategory') {
            const { tempId, name, icon, tripId } = item.payload;
            const category = await insertCategory(tripId, name, icon, tempId);
            set((state) => ({ categories: state.categories.map((c) => (c.id === tempId ? category : c)) }));
          } else if (item.type === 'deleteCategory') {
            const { id } = item.payload;
            await deleteCategoryRow(id);
          }
        } catch (err) {
          console.error('Offline sync failed for item:', item, err);
          trackGrowthEvent('sync_fail', { kind: item.type });
          const nonRetryable = isNonRetryableSyncError(err);
          if (nonRetryable) {
            set({ storageError: "A change couldn't be saved — you may not have permission to edit that expense. Ask the trip admin to fix it." });
          }
          if (inspectorOn) {
            // Keep the change (flagged if it can't succeed on its own) so the
            // user can see what failed and choose to retry or discard it.
            const failed: SyncQueueItem = {
              ...item,
              attempts: (item.attempts ?? 0) + 1,
              lastError: err instanceof Error ? err.message : 'Unknown error',
              needsAttention: nonRetryable || undefined,
            };
            set((state) => ({ syncQueue: [...state.syncQueue, failed] }));
          } else if (!nonRetryable) {
            set((state) => ({ syncQueue: [...state.syncQueue, item] }));
          }
        }
      }

      if (get().syncQueue.length === 0) {
        get().updateLastBackendSyncedAt(Date.now());
        trackGrowthEvent('flush_ok');
      }
    },

    retrySyncItem: async (id) => {
      set((state) => ({
        syncQueue: state.syncQueue.map((item) => (item.id === id ? { ...item, needsAttention: undefined } : item)),
      }));
      if (navigator.onLine) await get().processQueue();
    },

    discardSyncItem: async (id) => {
      const item = get().syncQueue.find((i) => i.id === id);
      if (!item) return;
      // Discarding a queued add also drops the optimistic local copy and
      // anything queued against its temp id, or it would linger as a phantom.
      const tempId = item.type === 'addExpense' ? item.payload?.tempId : undefined;
      set((state) => ({
        syncQueue: state.syncQueue.filter(
          (i) => i.id !== id && !(tempId && (i.payload?.id === tempId || i.payload?.tempId === tempId))
        ),
        expenses: tempId ? state.expenses.filter((e) => e.id !== tempId) : state.expenses,
        lastModifiedAt: Date.now(),
      }));
      if (tempId) await deleteOfflineReceipt(tempId).catch(() => {});
    },

    createTrip: async (name, startDate, endDate, baseCurrency, destination, stops) => {
      const userId = get().userId || (get().isSuperadmin ? 'superadmin-root-user-id' : 'guest-traveler-user-id');
      const cleanDestination = destination?.trim() || (stops && stops.length > 0 ? stops.map((s) => s.name).join(' → ') : undefined);
      const cleanStops = stops && stops.length > 0 ? stops : undefined;

      // Asynchronous background cover photo fetcher
      const triggerCoverFetch = (targetTripId: string, placeQuery: string | string[]) => {
        fetchPlaceCoverImage(placeQuery)
          .then((coverUrl) => {
            if (coverUrl) {
              set((state) => ({
                trips: state.trips.map((t) => (t.id === targetTripId ? { ...t, coverImageUrl: coverUrl } : t)),
              }));
            }
          })
          .catch(() => {});
      };

      const resolveStopCoordinates = async (targetTripId: string, stopsList: TripStop[]) => {
        const resolved = await resolveTripStopCoordinates(stopsList, { useDeviceLocation: get().enableGeotagging });
        const updated = resolved.some((s, i) => s.lat !== stopsList[i].lat || s.lng !== stopsList[i].lng);
        if (updated) {
          set((state) => ({
            trips: state.trips.map((t) => (t.id === targetTripId ? { ...t, stops: resolved } : t)),
          }));
        }
      };

      const coverCandidates = (
        cleanDestination
          ? [cleanDestination]
          : [...(cleanStops?.map((s) => s.name) || []), name]
      ).filter(Boolean) as string[];

      // No real backend to sync against at all — skip the offline sync
      // queue entirely (it could never flush) and create the trip as a
      // fully local record, same as the dummy-Supabase fallback elsewhere.
      if (isMissingSupabaseEnv) {
        const tripId = newId();
        const creatorName = get().userDisplayName || (get().isSuperadmin ? 'Super Admin' : 'Me');
        const creatorMemberId = newId();
        const creatorMember: Member = {
          id: creatorMemberId,
          name: creatorName,
          linkedUserId: userId,
        };
        const newTrip: Trip = {
          id: tripId,
          name,
          startDate,
          endDate,
          baseCurrency,
          ownerId: userId,
          adminMemberIds: [creatorMemberId],
          joinCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
          memberIds: [creatorMemberId],
          groupIds: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          expenseCount: 0,
          destination: cleanDestination,
          stops: cleanStops,
        };

        set((state) => ({
          trips: [...state.trips, newTrip],
          members: { ...state.members, [creatorMemberId]: creatorMember },
          activeTripId: tripId,
          categories: DEFAULT_CATEGORIES,
          storageError: null,
        }));

        if (coverCandidates.length > 0) {
          triggerCoverFetch(tripId, coverCandidates);
        }
        if (cleanStops && cleanStops.length > 0) {
          resolveStopCoordinates(tripId, cleanStops);
        }
        return;
      }

      // The creator is always the owner and admin — add them as a claimed
      // member too, so they show up in the members list and can be a
      // payer/split participant like everyone else.
      const creatorName = get().userDisplayName || 'Me';
      const tripTempId = newId();
      const memberTempId = newId();

      const optimisticMember: Member = { id: memberTempId, name: creatorName, linkedUserId: userId };
      const optimisticTrip: Trip = {
        id: tripTempId,
        name,
        startDate,
        endDate,
        baseCurrency,
        memberIds: [memberTempId],
        groupIds: [],
        ownerId: userId,
        adminMemberIds: [memberTempId],
        joinCode: '', // real code assigned server-side once synced
        createdAt: Date.now(),
        updatedAt: Date.now(),
        expenseCount: 0,
        destination: cleanDestination,
        stops: cleanStops,
      };

      set((state) => ({
        trips: [...state.trips, optimisticTrip],
        members: { ...state.members, [memberTempId]: optimisticMember },
        activeTripId: tripTempId,
        categories: DEFAULT_CATEGORIES,
        storageError: null,
      }));

      if (coverCandidates.length > 0) {
        triggerCoverFetch(tripTempId, coverCandidates);
      }
      if (cleanStops && cleanStops.length > 0) {
        resolveStopCoordinates(tripTempId, cleanStops);
      }

      if (!navigator.onLine) {
        get().queueSync('createTrip', { tripTempId, memberTempId, name, startDate, endDate, baseCurrency, destination, ownerId: userId, creatorName });
      } else {
        try {
          const trip = await insertTrip({ name, startDate, endDate, baseCurrency, destination: cleanDestination, ownerId: userId, id: tripTempId, stops: cleanStops });
          const creatorMember = await insertMember(trip.id, creatorName, userId, memberTempId);
          set((state) => ({
            trips: state.trips.map((t) => (t.id === tripTempId ? {
              ...trip,
              memberIds: [memberTempId],
              adminMemberIds: [memberTempId],
              expenseCount: 0,
              destination: cleanDestination,
              stops: cleanStops,
              coverImageUrl: t.coverImageUrl || trip.coverImageUrl,
            } : t)),
            members: { ...state.members, [memberTempId]: creatorMember },
          }));
        } catch (e) {
          console.warn('Online createTrip failed, falling back to offline sync queue:', e);
          get().queueSync('createTrip', { tripTempId, memberTempId, name, startDate, endDate, baseCurrency, destination, ownerId: userId, creatorName });
        }
      }
    },

    updateTrip: async (id, name, startDate, endDate, destination, stops) => {
      const cleanDestination = destination?.trim() || (stops && stops.length > 0 ? stops.map((s) => s.name).join(' → ') : undefined);
      const cleanStops = stops && stops.length > 0 ? stops : undefined;
      try {
        await updateTripRow(id, { name, startDate, endDate, destination: cleanDestination, stops: cleanStops });
        set((state) => ({
          trips: state.trips.map((t) => (t.id === id ? { ...t, name, startDate, endDate, destination: cleanDestination, stops: cleanStops, updatedAt: Date.now() } : t)),
          storageError: null,
        }));

        const updateCandidates = (
          cleanDestination
            ? [cleanDestination]
            : [...(cleanStops?.map((s) => s.name) || []), name]
        ).filter(Boolean) as string[];

        if (updateCandidates.length > 0) {
          fetchPlaceCoverImage(updateCandidates)
            .then((coverUrl) => {
              if (coverUrl) {
                set((state) => ({
                  trips: state.trips.map((t) => (t.id === id ? { ...t, coverImageUrl: coverUrl } : t)),
                }));
              }
            })
            .catch(() => {});
        }

        if (cleanStops && cleanStops.length > 0) {
          resolveTripStopCoordinates(cleanStops, { useDeviceLocation: get().enableGeotagging }).then((resolved) => {
            set((state) => ({
              trips: state.trips.map((t) => (t.id === id ? { ...t, stops: resolved } : t)),
            }));
          });
        }
      } catch (e) {
        setError(e);
      }
    },

    selectTrip: async (id) => {
      if (id === null) {
        set({ activeTripId: null });
        watchActiveTrip(null);
        return;
      }
      // Switch instantly using whatever's cached locally for this trip —
      // no wipe-then-refetch. If we're offline, this is all we can show,
      // and it's correct: filtered by tripId downstream, a trip with no
      // cached data yet just renders empty rather than losing data for a
      // trip we DO have cached (e.g. switching back to it later).
      set({ activeTripId: id });
      watchActiveTrip(id);
      if (!navigator.onLine) {
        const trip = get().trips.find((t) => t.id === id);
        if (trip) void rescheduleTripPassReminders(trip.passes, trip.name);
        return;
      }
      void get().loadFeatureFlags(id);
      await get().refreshActiveTripShared();
      const trip = get().trips.find((t) => t.id === id);
      if (trip) void rescheduleTripPassReminders(trip.passes, trip.name);
    },

    archiveTrip: async (id, archived) => {
      if (!isMissingSupabaseEnv) {
        try {
          await archiveTripRow(id, archived);
        } catch (e) {
          setError(e);
          return;
        }
      }

      set((state) => ({
        trips: state.trips.map((t) => (t.id === id ? { ...t, archived, updatedAt: Date.now() } : t)),
        storageError: null,
      }));

      if (archived && get().activeTripId === id) {
        const next = get().trips.find((t) => t.id !== id && !t.archived);
        await get().selectTrip(next ? next.id : null);
      }
    },

    freezeTrip: async (id, frozen) => {
      if (!isMissingSupabaseEnv) {
        try {
          await freezeTripRow(id, frozen);
        } catch (e) {
          setError(e);
          return;
        }
      }

      set((state) => ({
        trips: state.trips.map((t) => (t.id === id ? { ...t, frozen, updatedAt: Date.now() } : t)),
        lastModifiedAt: Date.now(),
        storageError: null,
      }));
    },

    closeTrip: async (id, closed) => {
      if (!isMissingSupabaseEnv) {
        try {
          await closeTripRow(id, closed);
        } catch (e) {
          setError(e);
          return;
        }
      }

      set((state) => ({
        trips: state.trips.map((t) => (t.id === id ? { ...t, closed, updatedAt: Date.now() } : t)),
        lastModifiedAt: Date.now(),
        storageError: null,
      }));
    },

    recordCloseoutPulse: async (id, answer) => {
      const now = Date.now();
      set((state) => ({
        trips: state.trips.map((t) =>
          t.id === id ? { ...t, closeoutPulse: answer, closeoutPulseAt: now, updatedAt: now } : t
        ),
        lastModifiedAt: now,
      }));
      if (isMissingSupabaseEnv) return;
      try {
        await recordTripCloseoutPulse(id, answer);
      } catch {
        /* column may not exist until migration 0107 */
      }
      try {
        await logSuperadminAction(id, 'closeout_pulse', { wouldReuse: answer });
      } catch {
        /* audit is best-effort */
      }
    },

    recordSplitwiseImport: async (id, count) => {
      const now = Date.now();
      set((state) => ({
        trips: state.trips.map((t) =>
          t.id === id ? { ...t, splitwiseImportedAt: now, splitwiseImportCount: count, updatedAt: now } : t
        ),
        lastModifiedAt: now,
      }));
      if (isMissingSupabaseEnv) return;
      try {
        await recordTripSplitwiseImport(id, count);
      } catch {
        /* column may not exist until migration 0107 */
      }
      try {
        await logSuperadminAction(id, 'splitwise_import', { count });
      } catch {
        /* audit is best-effort */
      }
    },

    isTripMuted: (tripId) => get().mutedTripIds.has(tripId),

    setTripMuted: async (tripId, muted) => {
      const userId = get().userId;
      if (!userId) return;
      // Optimistic -- this only gates whether pushes reach the device, so
      // a failed write just means the next send-push call re-derives the
      // (unmuted) truth from the DB rather than leaving stale local state.
      set((state) => {
        const next = new Set(state.mutedTripIds);
        if (muted) next.add(tripId); else next.delete(tripId);
        return { mutedTripIds: next };
      });
      if (!isMissingSupabaseEnv) {
        try {
          await setTripMutedRow(tripId, userId, muted);
        } catch (e) {
          setError(e);
        }
      }
    },

    deleteTrip: async (id) => {
      const deletedTrip = get().trips.find((t) => t.id === id);
      const userId = get().userId;

      // Guard: Only trip owner or trip admin can delete a trip
      if (userId && deletedTrip?.ownerId && deletedTrip.ownerId !== userId) {
        const myMemberId = deletedTrip.memberIds.find((mid) => get().members[mid]?.linkedUserId === userId);
        const isTripAdmin = myMemberId && deletedTrip.adminMemberIds?.includes(myMemberId);
        if (!isTripAdmin) {
          setError(new Error('Only a trip admin or owner can delete this trip.'));
          return;
        }
      }

      // send-push's own permission check needs the trip's members row to
      // still exist server-side to confirm the caller shares this trip
      // with each recipient — sending after deleteTripRow (which cascades
      // to members) would make every recipient fail that check and the
      // notification would silently go to no one.
      // We omit tripId so Postgres ON DELETE CASCADE will not delete this notification.
      const recipients = userId ? getTripNotificationRecipients(get().trips, get().members, id, userId) : [];
      const tripName = deletedTrip?.name || 'A trip';
      if (recipients.length > 0) {
        sendPushNotification(
          recipients,
          tripName,
          'trip_deleted',
          { tripName },
          undefined
        );
      }

      if (!isMissingSupabaseEnv) {
        try {
          await deleteTripRow(id);
        } catch (e) {
          setError(e);
          return;
        }
      }

      const wasActive = get().activeTripId === id;
      const remainingTrips = get().trips.filter((t) => t.id !== id);
      const updatedMembers = { ...get().members };
      const updatedGroups = { ...get().groups };
      deletedTrip?.memberIds.forEach((mid) => delete updatedMembers[mid]);
      deletedTrip?.groupIds.forEach((gid) => delete updatedGroups[gid]);

      set({ trips: remainingTrips, members: updatedMembers, groups: updatedGroups, storageError: null });

      if (wasActive) {
        const next = remainingTrips[0];
        await get().selectTrip(next ? next.id : null);
      }
    },

    duplicateTrip: async (tripId) => {
      const source = get().trips.find((t) => t.id === tripId);
      if (!source) return;
      const userId = get().userId || 'guest-traveler-user-id';
      const creatorName = get().userDisplayName || 'Me';
      const now = Date.now();
      const newTripId = newId();
      const newMemberId = newId();

      const copiedChecklist: ChecklistItem[] = (source.checklist || []).map((item) => ({
        ...item,
        id: newId(),
        completed: false,
        completedAt: undefined,
        completedByMemberId: null,
        createdAt: now,
        updatedAt: now,
      }));

      // Name-only copies of the rest of the squad. They join the new trip
      // themselves; copying linkedUserId would add them without consent.
      const copySquad = get().isFeatureEnabled('enableCloneTripSquad');
      const extraMembers: Member[] = copySquad
        ? source.memberIds
            .map((id) => get().members[id])
            .filter((m): m is Member => Boolean(m) && !m.archived && m.linkedUserId !== userId)
            .map((m) => ({ id: newId(), name: m.name, linkedUserId: null }))
        : [];

      const newTrip: Trip = {
        ...source,
        id: newTripId,
        name: `${source.name} (Copy)`,
        ownerId: userId,
        memberIds: [newMemberId, ...extraMembers.map((m) => m.id)],
        adminMemberIds: [newMemberId],
        groupIds: [],
        joinCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
        createdAt: now,
        updatedAt: now,
        expenseCount: 0,
        closed: false,
        archived: false,
        shareToken: null,
        shareEnabled: false,
        shareExpiresAt: null,
        checklist: copiedChecklist,
        notes: (source.notes || []).map((n) => ({ ...n, id: newId(), createdAt: now, updatedAt: now })),
        passes: [],
        coverImageUrl: source.coverImageUrl,
      };

      const newMember: Member = { id: newMemberId, name: creatorName, linkedUserId: userId };
      const extraMemberMap = Object.fromEntries(extraMembers.map((m) => [m.id, m]));

      set((state) => ({
        trips: [...state.trips, newTrip],
        members: { ...state.members, [newMemberId]: newMember, ...extraMemberMap },
      }));

      if (copySquad && get().isFeatureEnabled('enableRememberDefaultSplit')) {
        const memberIdMap: Record<string, string> = {};
        for (const oldId of source.memberIds) {
          const m = get().members[oldId];
          if (!m || m.archived) continue;
          if (m.linkedUserId === userId) {
            memberIdMap[oldId] = newMemberId;
            continue;
          }
          const copied = extraMembers.find((e) => e.name === m.name && !Object.values(memberIdMap).includes(e.id));
          if (copied) memberIdMap[oldId] = copied.id;
        }
        copyDefaultSplit(source.id, newTripId, memberIdMap);
      }

      const queueExtras = () => {
        extraMembers.forEach((m) => {
          get().queueSync('addMember', { tempId: m.id, name: m.name, linkedUserId: null, tripId: newTripId });
        });
      };

      if (!isMissingSupabaseEnv) {
        try {
          const inserted = await insertTrip({
            name: newTrip.name,
            startDate: newTrip.startDate,
            endDate: newTrip.endDate,
            baseCurrency: newTrip.baseCurrency,
            destination: newTrip.destination,
            ownerId: userId,
            id: newTripId,
            stops: newTrip.stops,
          });
          await insertMember(inserted.id, creatorName, userId, newMemberId);
          const extraResults = await Promise.allSettled(
            extraMembers.map((m) => insertMember(inserted.id, m.name, undefined, m.id))
          );
          extraResults.forEach((r, i) => {
            if (r.status === 'rejected') {
              const m = extraMembers[i];
              get().queueSync('addMember', { tempId: m.id, name: m.name, linkedUserId: null, tripId: inserted.id });
            }
          });
        } catch (e) {
          console.warn('duplicateTrip: backend save failed, kept locally:', e);
          get().queueSync('createTrip', {
            tripTempId: newTripId,
            memberTempId: newMemberId,
            name: newTrip.name,
            startDate: newTrip.startDate,
            endDate: newTrip.endDate,
            baseCurrency: newTrip.baseCurrency,
            destination: newTrip.destination,
            ownerId: userId,
            creatorName,
          });
          queueExtras();
        }
      }
    },

    setTripBudget: async (tripId, budget) => {
      const clean = typeof budget === 'number' && Number.isFinite(budget) && budget > 0 ? Math.round(budget) : undefined;
      setStoredTripBudget(tripId, clean);
      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, budget: clean } : t)),
      }));
      // Saved on the server so it survives a cleared browser or reinstall. If that fails (offline, or 0125 not
      // deployed) it stays cached here and the next load uploads it.
      if (!isMissingSupabaseEnv && navigator.onLine) {
        try {
          await updateTripBudget(tripId, clean);
          markTripBudgetMigrated(tripId);
        } catch (err) {
          markTripBudgetPending(tripId);
          console.warn('Trip budget saved on this device only for now:', err);
        }
      } else if (!isMissingSupabaseEnv) {
        markTripBudgetPending(tripId);
      }
    },

    addItineraryItem: async (tripId, itemData) => {
      const now = Date.now();
      const newItem: ItineraryItem = { ...itemData, id: newId(), tripId, createdAt: now, updatedAt: now };
      applyItinerary(tripId, saveItineraryItems(tripId, [newItem]));
      return newItem;
    },

    updateItineraryItem: async (tripId, itemId, patch) => {
      const prev = loadItinerary(tripId).find((i) => i.id === itemId);
      if (prev) applyItinerary(tripId, saveItineraryItems(tripId, [{ ...prev, ...patch, updatedAt: Date.now() }]));
    },

    deleteItineraryItem: async (tripId, itemId) => {
      removeStops(tripId, (i) => i.id === itemId);
    },

    toggleItineraryItem: async (tripId, itemId) => {
      const prev = loadItinerary(tripId).find((i) => i.id === itemId);
      if (prev) {
        applyItinerary(tripId, saveItineraryItems(tripId, [{ ...prev, completed: !prev.completed, updatedAt: Date.now() }]));
      }
    },

    removeItineraryFromExpenses: async (tripId) => removeStops(tripId, (i) => Boolean(i.linkedExpenseId)),

    clearItinerary: async (tripId) => removeStops(tripId, () => true),

    restoreItineraryItems: async (tripId, items) => {
      const now = Date.now();
      applyItinerary(tripId, saveItineraryItems(tripId, items.map((i) => ({ ...i, deletedAt: undefined, updatedAt: now }))));
    },

    refreshItinerary: async (tripId) => {
      const saved = loadItinerary(tripId);
      if (saved.length > 0) applyItinerary(tripId, saved);
      const latest = await pullItinerary(tripId);
      if (latest.length > 0) applyItinerary(tripId, latest);
    },

    syncItineraryFromExpenses: async (tripId) => {
      const existing = loadItinerary(tripId);
      const result = syncItineraryFromExpenses({
        expenses: get().expenses.filter((e) => e.tripId === tripId),
        existing,
        tripId,
        now: Date.now(),
        // With no linked stop on the plan this is a Build, which brings back ones removed earlier.
        revive: !onPlan(existing).some((i) => i.linkedExpenseId),
      });
      applyItinerary(tripId, saveItineraryItems(tripId, result.writes));
      return result;
    },

    addChecklistItem: async (tripId, itemData) => {
      const id = newId();
      const now = Date.now();
      const newItem: ChecklistItem = {
        id,
        ...itemData,
        createdAt: now,
        updatedAt: now,
      };

      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentList = currentTrip?.checklist || [];
      const updatedList = [newItem, ...currentList];

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: updatedList, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, updatedList));
      }
    },

    batchAddChecklistItems: async (tripId, itemsData) => {
      const now = Date.now();
      const newItems: ChecklistItem[] = itemsData.map((item, index) => ({
        id: newId(),
        ...item,
        createdAt: now + index,
        updatedAt: now + index,
      }));

      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentList = currentTrip?.checklist || [];
      const updatedList = [...newItems, ...currentList];

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: updatedList, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, updatedList));
      }
    },

    toggleChecklistItem: async (tripId, itemId) => {
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentList = currentTrip?.checklist || [];
      const now = Date.now();
      const currentUserId = get().userId;
      const currentMemberId = currentUserId ? Object.values(get().members).find((m) => m.linkedUserId === currentUserId)?.id : undefined;

      const updatedList = currentList.map((item) => {
        if (item.id === itemId) {
          const nextCompleted = !item.completed;
          return {
            ...item,
            completed: nextCompleted,
            completedAt: nextCompleted ? new Date().toISOString() : undefined,
            completedByMemberId: nextCompleted ? (currentMemberId || 'self') : null,
            updatedAt: now,
          };
        }
        return item;
      });

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: updatedList, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, updatedList));
      }
    },

    updateChecklistItem: async (tripId, itemId, patch) => {
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentList = currentTrip?.checklist || [];
      const now = Date.now();

      const updatedList = currentList.map((item) => (item.id === itemId ? { ...item, ...patch, updatedAt: now } : item));

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: updatedList, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, updatedList));
      }
    },

    deleteChecklistItem: async (tripId, itemId) => {
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentList = currentTrip?.checklist || [];
      const now = Date.now();

      const updatedList = currentList.filter((item) => item.id !== itemId);

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: updatedList, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, updatedList));
      }
    },

    batchDeleteChecklistItems: async (tripId, itemIds) => {
      const idSet = new Set(itemIds);
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentList = currentTrip?.checklist || [];
      const now = Date.now();

      const updatedList = currentList.filter((item) => !idSet.has(item.id));

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: updatedList, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, updatedList));
      }
    },

    batchCompleteChecklistItems: async (tripId, itemIds, completed) => {
      const idSet = new Set(itemIds);
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentList = currentTrip?.checklist || [];
      const now = Date.now();
      const currentUserId = get().userId;
      const currentMemberId = currentUserId ? Object.values(get().members).find((m) => m.linkedUserId === currentUserId)?.id : undefined;

      const updatedList = currentList.map((item) => {
        if (!idSet.has(item.id)) return item;
        return {
          ...item,
          completed,
          completedAt: completed ? new Date().toISOString() : undefined,
          completedByMemberId: completed ? (currentMemberId || 'self') : null,
          updatedAt: now,
        };
      });

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: updatedList, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, updatedList));
      }
    },

    reorderChecklistItems: async (tripId, orderedItems) => {
      const now = Date.now();
      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, checklist: orderedItems, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));
      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripChecklist(tripId, orderedItems));
      }
    },

    addTripNote: async (tripId, noteData) => {
      const id = newId();
      const now = Date.now();
      const newNote: TripNote = {
        id,
        ...noteData,
        createdAt: now,
        updatedAt: now,
      };

      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentNotes = currentTrip?.notes || [];
      const updatedNotes = [newNote, ...currentNotes];

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, notes: updatedNotes, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripNotes(tripId, updatedNotes));
      }
    },

    updateTripNote: async (tripId, noteId, patch) => {
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentNotes = currentTrip?.notes || [];
      const now = Date.now();

      const updatedNotes = currentNotes.map((note) => (note.id === noteId ? { ...note, ...patch, updatedAt: now } : note));

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, notes: updatedNotes, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripNotes(tripId, updatedNotes));
      }
    },

    deleteTripNote: async (tripId, noteId) => {
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentNotes = currentTrip?.notes || [];
      const now = Date.now();

      const updatedNotes = currentNotes.filter((note) => note.id !== noteId);

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, notes: updatedNotes, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripNotes(tripId, updatedNotes));
      }
    },

    batchDeleteTripNotes: async (tripId, noteIds) => {
      const idSet = new Set(noteIds);
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentNotes = currentTrip?.notes || [];
      const now = Date.now();

      const updatedNotes = currentNotes.filter((note) => !idSet.has(note.id));

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, notes: updatedNotes, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripNotes(tripId, updatedNotes));
      }
    },

    saveTravelPass: async (tripId, pass) => {
      const now = Date.now();
      let passToSave = pass;
      if (pass.attachmentUrl && pass.attachmentUrl.startsWith('data:')) {
        const isPdf = pass.attachmentUrl.startsWith('data:application/pdf');
        const key = `idb:${isPdf ? 'pdf' : 'img'}-${pass.id}`;
        await savePassAttachment(key, pass.attachmentUrl);
        passToSave = { ...pass, attachmentUrl: key };
      }

      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentPasses = currentTrip?.passes || [];
      const exists = currentPasses.some((p) => p.id === passToSave.id);
      const updatedPasses = exists
        ? currentPasses.map((p) => (p.id === passToSave.id ? { ...passToSave, updatedAt: now } : p))
        : [{ ...passToSave, createdAt: passToSave.createdAt || now, updatedAt: now }, ...currentPasses];

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, passes: updatedPasses, updatedAt: now } : t)),
        lastModifiedAt: now,
        storageError: null,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripPasses(tripId, updatedPasses));
      }

      const tripName = get().trips.find((t) => t.id === tripId)?.name || 'Trip';
      void schedulePassReminders(passToSave, tripName);
    },

    deleteTravelPass: async (tripId, passId) => {
      const now = Date.now();
      const currentTrip = get().trips.find((t) => t.id === tripId);
      const currentPasses = currentTrip?.passes || [];
      const passToDelete = currentPasses.find((p) => p.id === passId);
      if (passToDelete?.attachmentUrl?.startsWith('idb:')) {
        const attKey = passToDelete.attachmentUrl;
        const otherUses = get().trips.some((t) =>
          t.passes?.some((p) => p.id !== passId && p.attachmentUrl === attKey)
        );
        if (!otherUses) {
          deletePassAttachment(attKey).catch(() => {});
        }
      }
      const updatedPasses = currentPasses.filter((p) => p.id !== passId);

      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, passes: updatedPasses, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripPasses(tripId, updatedPasses));
      }

      void cancelPassReminders(passId);
    },

    setTripFxConfig: async (tripId, fxConfig) => {
      const now = Date.now();
      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, fxConfig, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        await syncCollab(() => updateTripFxConfig(tripId, fxConfig));
      }
    },

    setTripSimplifyDebts: async (tripId, simplifyDebts) => {
      const now = Date.now();
      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, simplifyDebts, updatedAt: now } : t)),
        lastModifiedAt: now,
      }));

      if (!isMissingSupabaseEnv) {
        try {
          await updateTripSimplifyDebts(tripId, simplifyDebts);
        } catch (e) {
          console.warn('Failed to sync trip simplify debts to backend:', e);
        }
      }
    },

    addMember: async (name, linkedUserId, email) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;

      const activeTrip = get().trips.find((t) => t.id === activeTripId);
      if (activeTrip?.closed) {
        set({ storageError: 'This trip is closed. Reopen it to add members.' });
        return;
      }

      const emailTrimmed = email ? email.trim().toLowerCase() : null;

      if (isMissingSupabaseEnv) {
        const memberId = newId();
        const member: Member = { id: memberId, name: name.trim(), email: emailTrimmed, linkedUserId: linkedUserId || null };
        set((state) => ({
          members: { ...state.members, [memberId]: member },
          trips: state.trips.map((t) => (t.id === activeTripId ? { ...t, memberIds: [...t.memberIds, memberId], updatedAt: Date.now() } : t)),
          storageError: null,
        }));
        return;
      }

      const tempId = newId();
      const optimisticMember: Member = { id: tempId, name, email: emailTrimmed, linkedUserId: linkedUserId ?? null };

      // Optimistically add the member — same tempId becomes the real row id
      // once synced (insertMember passes it through), so nothing downstream
      // that already references this id (trip.memberIds, etc.) ever needs
      // to be reconciled.
      set((state) => ({
        members: { ...state.members, [tempId]: optimisticMember },
        trips: state.trips.map((t) => {
          if (t.id !== activeTripId) return t;
          const currentAdmins = new Set(t.adminMemberIds || []);
          // Ensure the trip creator/owner is always in currentAdmins
          if (currentAdmins.size === 0 && t.memberIds.length > 0) {
            const ownerMemberId = t.memberIds.find((mid) => state.members[mid]?.linkedUserId === t.ownerId) || t.memberIds[0];
            if (ownerMemberId) currentAdmins.add(ownerMemberId);
          }
          if (linkedUserId && linkedUserId === t.ownerId) {
            currentAdmins.add(tempId);
          }
          return {
            ...t,
            memberIds: [...t.memberIds, tempId],
            adminMemberIds: Array.from(currentAdmins),
            updatedAt: Date.now(),
          };
        }),
        storageError: null,
      }));

      if (!navigator.onLine) {
        get().queueSync('addMember', { tempId, name, email: emailTrimmed, linkedUserId: linkedUserId ?? null, tripId: activeTripId });
      } else {
        try {
          const member = await insertMember(activeTripId, name, linkedUserId || undefined, tempId, emailTrimmed || undefined);
          invalidatePreviousMembersCache();
          set((state) => ({ members: { ...state.members, [tempId]: member } }));
        } catch (e) {
          console.warn('Online addMember failed, falling back to offline sync queue:', e);
          get().queueSync('addMember', { tempId, name, email: emailTrimmed, linkedUserId: linkedUserId ?? null, tripId: activeTripId });
        }
      }
    },

    // A payment with a deleted person: the database puts them back as "Former member" and records the entries in
    // one step (migration 0129). Online only.
    settleRemovedMember: async (memberId, date, entries) => {
      const tripId = get().activeTripId;
      const trip = get().trips.find((t) => t.id === tripId);
      if (!tripId || !trip) return false;
      if (isMissingSupabaseEnv) {
        const now = Date.now();
        set((state) => ({
          members: { ...state.members, [memberId]: { id: memberId, name: FORMER_MEMBER, email: null, linkedUserId: null, archived: true } },
          trips: state.trips.map((t) => (t.id === tripId ? { ...t, memberIds: [...t.memberIds, memberId], updatedAt: now } : t)),
          expenses: [
            ...state.expenses,
            ...entries.map((e) => ({
              id: newId(), tripId, title: e.title, amount: e.amount, currency: trip.baseCurrency, category: 'cat-misc', date,
              paidBy: e.from, splitMode: 'exact' as const, splitMemberIds: [e.to], splitConfig: { [e.to]: e.amount },
              resolvedShares: { [e.to]: e.amount }, isSettlement: true, createdByUserId: get().userId, createdAt: now, updatedAt: now,
            })),
          ],
        }));
        return true;
      }
      if (!navigator.onLine) return false;
      try {
        await settleRemovedMemberRpc(tripId, memberId, date, entries);
      } catch (e) {
        console.warn('settle_removed_member failed:', e);
        return false;
      }
      await get().refreshActiveTripShared({ silent: true });
      return true;
    },

    setMemberAdminRole: async (memberId: string, isAdmin: boolean) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;
      const targetMember = get().members[memberId];
      if (!targetMember) return;

      set((state) => {
        const updatedTrips = state.trips.map((t) => {
          if (t.id !== activeTripId) return t;
          const currentAdmins = new Set(t.adminMemberIds || []);
          if (currentAdmins.size === 0 && t.memberIds.length > 0) {
            currentAdmins.add(t.memberIds[0]);
          }

          if (isAdmin) {
            // Any member can be promoted to Admin
            currentAdmins.add(memberId);
          } else {
            // Cannot demote the original trip creator / owner
            const isOwner = targetMember.linkedUserId && targetMember.linkedUserId === t.ownerId;
            if (!isOwner && currentAdmins.size > 1) {
              currentAdmins.delete(memberId);
            }
          }
          return {
            ...t,
            adminMemberIds: Array.from(currentAdmins),
            updatedAt: Date.now(),
          };
        });
        return { trips: updatedTrips, storageError: null };
      });
    },

    setMemberRole: async (memberId: string, role: MemberRole) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;
      const targetMember = get().members[memberId];
      if (!targetMember) return;

      set((state) => {
        const updatedTrips = state.trips.map((t) => {
          if (t.id !== activeTripId) return t;
          const currentRoles = { ...(t.memberRoles || {}) };
          currentRoles[memberId] = role;
          const currentAdmins = new Set(t.adminMemberIds || []);
          if (currentAdmins.size === 0 && t.memberIds.length > 0) {
            currentAdmins.add(t.memberIds[0]);
          }

          if (role === 'organizer') {
            currentAdmins.add(memberId);
          } else {
            const isOwner = targetMember.linkedUserId && targetMember.linkedUserId === t.ownerId;
            if (!isOwner && currentAdmins.size > 1) {
              currentAdmins.delete(memberId);
            }
          }

          return {
            ...t,
            memberRoles: currentRoles,
            adminMemberIds: Array.from(currentAdmins),
            updatedAt: Date.now(),
          };
        });
        return { trips: updatedTrips, storageError: null };
      });

      const updatedTrip = get().trips.find((t) => t.id === activeTripId);
      if (!isMissingSupabaseEnv && updatedTrip?.memberRoles) {
        try {
          await updateTripMemberRoles(activeTripId, updatedTrip.memberRoles);
        } catch (e) {
          console.warn('Failed to sync member roles to backend:', e);
        }
      }
    },

    setSplitExclusionDefaults: async (categoryId: string, excludedMemberIds: string[]) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;

      set((state) => ({
        trips: state.trips.map((t) => {
          if (t.id !== activeTripId) return t;
          const current = { ...(t.splitExclusionDefaults || {}) };
          if (excludedMemberIds.length > 0) current[categoryId] = excludedMemberIds;
          else delete current[categoryId];
          return { ...t, splitExclusionDefaults: current, updatedAt: Date.now() };
        }),
        storageError: null,
      }));

      const updatedTrip = get().trips.find((t) => t.id === activeTripId);
      if (!isMissingSupabaseEnv && updatedTrip) {
        try {
          await updateTripSplitExclusionDefaults(activeTripId, updatedTrip.splitExclusionDefaults || {});
        } catch (e) {
          console.warn('Failed to sync split exclusion defaults to backend:', e);
        }
      }
    },

    setCategoryOrder: async (categoryOrder: string[]) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;

      set((state) => ({
        trips: state.trips.map((t) => (t.id === activeTripId ? { ...t, categoryOrder, updatedAt: Date.now() } : t)),
        storageError: null,
      }));

      if (!isMissingSupabaseEnv) {
        try {
          await updateTripCategoryOrder(activeTripId, categoryOrder);
        } catch (e) {
          console.warn('Failed to sync category order to backend:', e);
        }
      }
    },

    toggleArchiveMember: async (id) => {
      const member = get().members[id];
      if (!member) return;
      const archived = !member.archived;
      set((state) => ({ members: { ...state.members, [id]: { ...member, archived } }, storageError: null }));

      if (!navigator.onLine) {
        get().queueSync('toggleArchiveMember', { id, name: member.name, archived });
      } else {
        try {
          await updateMemberRow(id, { archived });
        } catch (e) {
          console.warn('Online toggleArchiveMember failed, falling back to offline sync queue:', e);
          get().queueSync('toggleArchiveMember', { id, name: member.name, archived });
        }
      }
    },

    updateMember: async (id, name, dates, email) => {
      const member = get().members[id];
      if (!member) return;
      const nextEmail = email === undefined ? undefined : email?.trim().toLowerCase() || null;
      const emailChanged = nextEmail !== undefined && nextEmail !== (member.email || null);
      const nextMember = {
        ...member,
        name,
        ...(emailChanged ? { email: nextEmail } : {}),
        ...(dates?.joinDate !== undefined ? { joinDate: dates.joinDate } : {}),
        ...(dates?.leaveDate !== undefined ? { leaveDate: dates.leaveDate } : {}),
      };
      set((state) => ({ members: { ...state.members, [id]: nextMember }, storageError: null }));

      const patch: { name: string; email?: string | null; join_date?: string | null; leave_date?: string | null } = { name };
      if (emailChanged) patch.email = nextEmail;
      if (dates?.joinDate !== undefined) patch.join_date = dates.joinDate;
      if (dates?.leaveDate !== undefined) patch.leave_date = dates.leaveDate;

      if (!navigator.onLine) {
        get().queueSync('updateMember', { id, ...patch });
      } else {
        try {
          await updateMemberRow(id, patch);
        } catch (e) {
          console.warn('Online updateMember failed, falling back to offline sync queue:', e);
          get().queueSync('updateMember', { id, ...patch });
        }
      }
    },

    deleteMember: async (id) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;

      const currentGroups = get().groups;
      const currentMembers = get().members;

      const groupsToDissolve: string[] = [];
      const groupsToRename: { id: string; name: string; memberIds: string[] }[] = [];

      Object.values(currentGroups).forEach((group) => {
        if (!group.memberIds.includes(id)) return;
        const remaining = group.memberIds.filter((mid) => mid !== id);
        if (remaining.length < 2) {
          groupsToDissolve.push(group.id);
        } else {
          // Only follow the removed member out if the name was still
          // auto-generated -- a manually renamed group (e.g. "Goa Squad")
          // keeps whatever the admin chose to call it.
          const previousNames = group.memberIds.map((mid) => currentMembers[mid]?.name).filter(Boolean) as string[];
          const wasAutoNamed = group.name === buildAutoGroupName(previousNames);
          const remainingNames = remaining.map((mid) => currentMembers[mid]?.name).filter(Boolean) as string[];
          const newName = wasAutoNamed ? buildAutoGroupName(remainingNames) : group.name;
          groupsToRename.push({ id: group.id, name: newName, memberIds: remaining });
        }
      });

      // Group dissolve/rename is cascaded client-side
      set((state) => {
        const updatedMembers = { ...state.members };
        delete updatedMembers[id];

        const updatedGroups = { ...state.groups };
        groupsToDissolve.forEach((gid) => delete updatedGroups[gid]);
        groupsToRename.forEach((g) => {
          updatedGroups[g.id] = { ...updatedGroups[g.id], name: g.name, memberIds: g.memberIds };
        });

        const updatedTrips = state.trips.map((t) => {
          if (t.id !== activeTripId) return t;
          return {
            ...t,
            memberIds: t.memberIds.filter((mid) => mid !== id),
            adminMemberIds: (t.adminMemberIds || []).filter((mid) => mid !== id),
            groupIds: t.groupIds.filter((gid) => !groupsToDissolve.includes(gid)),
            updatedAt: Date.now(),
          };
        });

        return { members: updatedMembers, groups: updatedGroups, trips: updatedTrips, storageError: null };
      });

      if (!navigator.onLine) {
        get().queueSync('deleteMember', { id, name: currentMembers[id]?.name, groupsToDissolve, groupsToRename });
      } else {
        try {
          await deleteMemberRow(id); // cascades group_members via FK
          await Promise.all([
            ...groupsToDissolve.map((gid) => deleteGroupRow(gid)),
            ...groupsToRename.map((g) => updateGroupRow(g.id, g.name, g.memberIds)),
          ]);
        } catch (e) {
          console.warn('Online deleteMember failed, falling back to offline sync queue:', e);
          get().queueSync('deleteMember', { id, name: currentMembers[id]?.name, groupsToDissolve, groupsToRename });
        }
      }
    },

    createGroup: async (name, memberIds) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;

      const tempId = newId();
      const optimisticGroup: Group = { id: tempId, name, memberIds };

      set((state) => ({
        groups: { ...state.groups, [tempId]: optimisticGroup },
        trips: state.trips.map((t) => (t.id === activeTripId ? { ...t, groupIds: [...t.groupIds, tempId], updatedAt: Date.now() } : t)),
        storageError: null,
      }));

      if (!navigator.onLine) {
        get().queueSync('createGroup', { tempId, name, memberIds, tripId: activeTripId });
      } else {
        try {
          const group = await insertGroup(activeTripId, name, memberIds, tempId);
          set((state) => ({ groups: { ...state.groups, [tempId]: group } }));
        } catch (e) {
          console.warn('Online createGroup failed, falling back to offline sync queue:', e);
          get().queueSync('createGroup', { tempId, name, memberIds, tripId: activeTripId });
        }
      }
    },

    updateGroup: async (id, name, memberIds) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;
      const existing = get().groups[id];
      if (!existing) return;

      set((state) => ({
        groups: { ...state.groups, [id]: { ...existing, name, memberIds } },
        trips: state.trips.map((t) => (t.id === activeTripId ? { ...t, updatedAt: Date.now() } : t)),
        storageError: null,
      }));

      if (!navigator.onLine) {
        get().queueSync('updateGroup', { id, name, memberIds });
      } else {
        try {
          await updateGroupRow(id, name, memberIds);
        } catch (e) {
          console.warn('Online updateGroup failed, falling back to offline sync queue:', e);
          get().queueSync('updateGroup', { id, name, memberIds });
        }
      }
    },

    deleteGroup: async (groupId) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;
      const existing = get().groups[groupId];
      if (!existing) return;

      set((state) => {
        const { [groupId]: _removed, ...updatedGroups } = state.groups;
        return {
          groups: updatedGroups,
          trips: state.trips.map((t) =>
            t.id === activeTripId ? { ...t, groupIds: t.groupIds.filter((id) => id !== groupId), updatedAt: Date.now() } : t
          ),
          storageError: null,
        };
      });

      if (!navigator.onLine) {
        get().queueSync('deleteGroup', { groupId, tripId: activeTripId });
      } else {
        try {
          await deleteGroupRow(groupId);
        } catch (e) {
          console.warn('Online deleteGroup failed, falling back to offline sync queue:', e);
          get().queueSync('deleteGroup', { groupId, tripId: activeTripId });
        }
      }
    },

    addExpense: async (expenseData) => {
      const tripId = get().activeTripId;
      const userId = get().userId;
      if (!tripId || !userId) return undefined;

      const activeTrip = get().trips.find((t) => t.id === tripId);
      if (activeTrip?.frozen && !get().isSuperadmin) {
        set({ storageError: 'This trip is currently locked / frozen by Superadmin. Modifications are disabled.' });
        return undefined;
      }
      if (activeTrip?.closed) {
        set({ storageError: 'This trip is closed. Reopen it to add expenses.' });
        return undefined;
      }

      const participants = expenseData.splitMemberIds.filter((id) => get().members[id] && !get().members[id].archived);
      if (participants.length === 0) return undefined;

      const resolvedShares = resolveShares(expenseData, participants);
      const tempId = newId();
      const recordedSettlement = isSettlementExpense({ title: expenseData.title });
      const approvalStatus = computeApprovalStatus(
        activeTrip,
        get().isFeatureEnabled('enableExpenseApprovalThreshold', { tripId, userId }),
        recordedSettlement,
        expenseData.amount
      );
      const tempExpense: Expense = {
        id: tempId,
        tripId,
        createdByUserId: userId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isSettlement: recordedSettlement,
        approvalStatus,
        title: expenseData.title.trim(),
        amount: expenseData.amount,
        currency: expenseData.currency,
        category: expenseData.category,
        date: expenseData.date,
        paidBy: expenseData.paidBy,
        splitMode: expenseData.splitMode,
        splitMemberIds: expenseData.splitMemberIds,
        splitConfig: expenseData.splitConfig,
        itemizedConfig: expenseData.itemizedConfig,
        refundOfExpenseId: expenseData.refundOfExpenseId ?? null,
        excludeFromTotals: expenseData.excludeFromTotals ?? false,
        resolvedShares,
        location: expenseData.location ?? undefined,
      };

      // Optimistically add the expense
      set((state) => ({
        expenses: [...state.expenses, tempExpense].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, expenseCount: (t.expenseCount || 0) + 1, updatedAt: Date.now() } : t)),
        storageError: null,
      }));

      const saveAction = async () => {
        let receiptPath: string | undefined;
        if (expenseData.receiptImage) {
          receiptPath = await uploadReceipt(tripId, tempId, expenseData.receiptImage);
        }
        const location = await resolvePendingLocation(expenseData.location);
        const savedExpense = await insertExpense(tripId, userId, toExpenseInput({ ...expenseData, location }, resolvedShares, { id: tempId, receiptPath, approvalStatus }));

        set((state) => ({
          expenses: state.expenses.map((e) => (e.id === tempId ? savedExpense : e)),
          trips: state.trips.map((t) => (t.id === tripId ? { ...t, updatedAt: Date.now() } : t)),
        }));

        const trip = get().trips.find((t) => t.id === tripId);
        const recipients = getTripNotificationRecipients(get().trips, get().members, tripId, userId);
        sendPushNotification(
          recipients,
          trip?.name || 'Trip Tracker',
          savedExpense.refundOfExpenseId ? 'expense_refunded' : 'expense_added',
          { expenseTitle: savedExpense.title, amount: savedExpense.amount.toFixed(2), currency: savedExpense.currency },
          tripId
        );
        // ponytail: only fires on the online-first save path, not the offline
        // sync-queue replay (line ~1237) -- a settlement recorded while
        // offline still confirms fine, it just won't nudge the recipient
        // until they see it in-app. Add the same block there if that gap matters.
        if (
          savedExpense.isSettlement &&
          get().isFeatureEnabled('enableSettlementConfirmation', { tripId, userId })
        ) {
          const creditorMemberId = savedExpense.splitMemberIds[0];
          const creditorUserId = creditorMemberId ? get().members[creditorMemberId]?.linkedUserId : null;
          if (creditorUserId && creditorUserId !== userId) {
            sendPushNotification(
              [creditorUserId],
              trip?.name || 'Trip Tracker',
              'settlement_confirmation_requested',
              { amount: savedExpense.amount.toFixed(2), currency: savedExpense.currency },
              tripId
            );
          }
        }
        void postExpenseAddedChatCard(get, tripId, userId, savedExpense);
      };

      if (isMissingSupabaseEnv) {
        return tempId;
      }

      const queueOfflineAdd = async () => {
        if (expenseData.receiptImage) {
          try {
            await saveOfflineReceipt(tempId, expenseData.receiptImage);
          } catch (e) {
            console.error('Failed to stage offline receipt:', e);
            set({ storageError: 'Receipt photo could not be saved offline. Re-attach after reconnecting.' });
          }
        }
        // Never keep base64 receipts inline in the sync queue.
        get().queueSync('addExpense', { tempId, expenseData: { ...expenseData, receiptImage: undefined } });
      };

      if (!navigator.onLine) {
        await queueOfflineAdd();
      } else {
        try {
          await saveAction();
        } catch (e) {
          console.warn('Online addExpense failed, falling back to offline sync queue:', e);
          await queueOfflineAdd();
        }
      }
      return tempId;
    },

    updateExpense: async (id, expenseData) => {
      const tripId = get().activeTripId;
      if (!tripId) return;
      const existing = get().expenses.find((e) => e.id === id);
      if (!existing) return;

      const participants = expenseData.splitMemberIds.filter((mId) => get().members[mId] && !get().members[mId].archived);
      if (participants.length === 0) return;

      const resolvedShares = resolveShares(expenseData, participants);
      const { receiptImage: _previewOnly, ...expenseDataWithoutPreview } = expenseData as typeof expenseData & { receiptImage?: string };
      const updatedExpense: Expense = {
        ...existing,
        ...expenseDataWithoutPreview,
        splitConfig: splitConfigForSave(expenseData.splitMode, expenseData.splitConfig, existing.splitConfig),
        resolvedShares,
        updatedAt: Date.now(),
      };
      // Never keep base64 receipt previews on persisted expense rows.
      delete (updatedExpense as { receiptImage?: string }).receiptImage;

      // Optimistic update
      set((state) => ({
        expenses: state.expenses.map((e) => (e.id === id ? updatedExpense : e)),
        storageError: null,
      }));

      if (isMissingSupabaseEnv) {
        return;
      }

      const saveAction = async () => {
        let receiptPath: string | undefined;
        if (expenseData.receiptImage) {
          receiptPath = await uploadReceipt(tripId, id, expenseData.receiptImage);
        }
        const location = await resolvePendingLocation(expenseData.location);
        await updateExpenseRow(id, toExpenseInput({ ...expenseData, location }, resolvedShares, { receiptPath }));
        set((state) => ({
          expenses: state.expenses.map((e) => (e.id === id ? { ...updatedExpense, ...(receiptPath ? { receiptPath } : {}), location: location ?? undefined } : e)),
        }));
      };

      const queueOfflineUpdate = async () => {
        if (expenseData.receiptImage) {
          try {
            await saveOfflineReceipt(id, expenseData.receiptImage);
          } catch (e) {
            console.error('Failed to stage offline receipt:', e);
            set({ storageError: 'Receipt photo could not be saved offline. Re-attach after reconnecting.' });
          }
        }
        get().queueSync('updateExpense', { id, expenseData: { ...expenseData, receiptImage: undefined } });
      };

      if (!navigator.onLine) {
        await queueOfflineUpdate();
      } else {
        try {
          await saveAction();
          const userId = get().userId;
          const trip = get().trips.find((t) => t.id === tripId);
          const recipients = getTripNotificationRecipients(get().trips, get().members, tripId, userId || '');
          sendPushNotification(
            recipients,
            trip?.name || 'Trip Tracker',
            'expense_updated',
            { expenseTitle: updatedExpense.title },
            tripId
          );
        } catch (e) {
          console.warn('Online updateExpense failed, falling back to offline sync queue:', e);
          await queueOfflineUpdate();
        }
      }
    },

    // Extra photos, attached after the expense is already saved -- online
    // only (no offline sync queue, unlike the primary OCR receipt path).
    addExpensePhoto: async (expenseId, dataUrl) => {
      const tripId = get().activeTripId;
      if (!tripId || isMissingSupabaseEnv) return;
      if (!navigator.onLine) {
        set({ storageError: 'Photos can only be added while online.' });
        return;
      }
      const expense = get().expenses.find((e) => e.id === expenseId);
      if (!expense) return;
      const suffix = Date.now().toString(36);
      const path = await uploadReceipt(tripId, `${expenseId}-${suffix}`, dataUrl);
      const nextPaths = [...(expense.photoPaths || []), path];
      await updateExpensePhotoPaths(expenseId, nextPaths);
      set((state) => ({
        expenses: state.expenses.map((e) => (e.id === expenseId ? { ...e, photoPaths: nextPaths } : e)),
      }));
    },

    removeExpensePhoto: async (expenseId, path) => {
      if (isMissingSupabaseEnv) return;
      const expense = get().expenses.find((e) => e.id === expenseId);
      if (!expense) return;
      const nextPaths = (expense.photoPaths || []).filter((p) => p !== path);
      await updateExpensePhotoPaths(expenseId, nextPaths);
      set((state) => ({
        expenses: state.expenses.map((e) => (e.id === expenseId ? { ...e, photoPaths: nextPaths } : e)),
      }));
      void supabase.storage.from('receipts').remove([path]);
    },

    // Routed through the SECURITY DEFINER RPCs in migration 0085 -- see
    // tripApi.ts for why a direct table update won't work for flagging
    // (any participant, not just the expense's admin/author).
    flagExpenseDispute: async (expenseId, note) => {
      if (isMissingSupabaseEnv) return;
      const userId = get().userId;
      if (!userId) return;
      await flagExpenseDispute(expenseId, note);
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === expenseId ? { ...e, disputedAt: Date.now(), disputedByUserId: userId, disputeNote: note || null } : e
        ),
      }));
      void postDisputeChatCard(get, expenseId, false, note);
    },

    resolveExpenseDispute: async (expenseId) => {
      if (isMissingSupabaseEnv) return;
      await resolveExpenseDispute(expenseId);
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === expenseId ? { ...e, disputedAt: null, disputedByUserId: null, disputeNote: null } : e
        ),
      }));
      void postDisputeChatCard(get, expenseId, true);
    },

    toggleExpenseExcludeFromTotals: async (expenseId, exclude) => {
      if (isMissingSupabaseEnv) return;
      const expense = get().expenses.find((e) => e.id === expenseId);
      if (!expense) return;
      await setExpenseExcludeFromTotals(expense, exclude);
      set((state) => ({
        expenses: state.expenses.map((e) => (e.id === expenseId ? { ...e, excludeFromTotals: exclude } : e)),
      }));
    },

    // Routed through the SECURITY DEFINER confirm_settlement RPC (migration
    // 0099) -- only the recorded creditor can call it, enforced server-side.
    confirmSettlement: async (expenseId) => {
      if (isMissingSupabaseEnv) return;
      const userId = get().userId;
      if (!userId) return;
      await confirmSettlement(expenseId);
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === expenseId ? { ...e, settlementConfirmedAt: Date.now(), settlementConfirmedByUserId: userId } : e
        ),
      }));
    },

    // Routed through the SECURITY DEFINER approve_expense RPC (migration
    // 0100) -- refuses self-approval by the expense's own creator server-side.
    approveExpense: async (expenseId) => {
      if (isMissingSupabaseEnv) return;
      const userId = get().userId;
      if (!userId) return;
      await approveExpense(expenseId);
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === expenseId ? { ...e, approvalStatus: 'confirmed', approvedByUserId: userId } : e
        ),
      }));
    },

    updateApprovalThreshold: async (tripId, threshold) => {
      if (isMissingSupabaseEnv) return;
      await updateApprovalThreshold(tripId, threshold);
      set((state) => ({
        trips: state.trips.map((t) => (t.id === tripId ? { ...t, approvalThreshold: threshold } : t)),
      }));
    },

    deleteExpense: async (id) => {
      const existing = get().expenses.find((e) => e.id === id);
      if (!existing) return;
      const userId = get().userId;
      const deletedExisting: Expense = { ...existing, deletedAt: Date.now(), deletedByUserId: userId };

      // Optimistic delete — moves into the recycle bin locally, purged
      // server-side 24h later (see supabase/migrations/0041).
      set((state) => ({
        expenses: state.expenses.filter((e) => e.id !== id),
        deletedExpenses: [deletedExisting, ...state.deletedExpenses],
        trips: state.trips.map((t) => (t.id === existing.tripId ? { ...t, expenseCount: Math.max(0, (t.expenseCount || 0) - 1), updatedAt: Date.now() } : t)),
        storageError: null,
      }));

      if (isMissingSupabaseEnv) {
        return;
      }

      if (!navigator.onLine) {
        get().queueSync('deleteExpense', { id, userId });
      } else {
        try {
          await deleteExpenseRow(id, userId || '');
          const trip = get().trips.find((t) => t.id === existing.tripId);
          const recipients = getTripNotificationRecipients(get().trips, get().members, existing.tripId, userId || '');
          sendPushNotification(
            recipients,
            trip?.name || 'Trip Tracker',
            'expense_deleted',
            { expenseTitle: existing.title },
            existing.tripId
          );
        } catch (e) {
          console.warn('Online deleteExpense failed, falling back to offline sync queue:', e);
          get().queueSync('deleteExpense', { id, userId });
        }
      }
    },

    fetchDeletedExpenses: async () => {
      const tripId = get().activeTripId;
      if (!tripId) return;
      try {
        const remote = await fetchDeletedExpensesForTrip(tripId);
        set((state) => ({
          deletedExpenses: [
            ...state.deletedExpenses.filter((e) => e.tripId !== tripId),
            ...remote,
          ],
          storageError: null,
        }));
      } catch (e) {
        setError(e);
      }
    },

    restoreExpense: async (id) => {
      const existing = get().deletedExpenses.find((e) => e.id === id);
      if (!existing) return;
      const restored: Expense = { ...existing, deletedAt: null, deletedByUserId: null };

      // Optimistic restore
      set((state) => ({
        deletedExpenses: state.deletedExpenses.filter((e) => e.id !== id),
        expenses: [...state.expenses, restored].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
        trips: state.trips.map((t) => (t.id === existing.tripId ? { ...t, expenseCount: (t.expenseCount || 0) + 1, updatedAt: Date.now() } : t)),
        storageError: null,
      }));

      if (!navigator.onLine) {
        get().queueSync('restoreExpense', { id });
      } else {
        try {
          await restoreExpenseRow(id);
          const userId = get().userId;
          const trip = get().trips.find((t) => t.id === existing.tripId);
          const recipients = getTripNotificationRecipients(get().trips, get().members, existing.tripId, userId || '');
          sendPushNotification(
            recipients,
            trip?.name || 'Trip Tracker',
            'expense_restored',
            { expenseTitle: existing.title },
            existing.tripId
          );
        } catch (e) {
          console.warn('Online restoreExpense failed, falling back to offline sync queue:', e);
          get().queueSync('restoreExpense', { id });
        }
      }
    },

    permanentlyDeleteExpense: async (id) => {
      set((state) => ({
        deletedExpenses: state.deletedExpenses.filter((e) => e.id !== id),
        storageError: null,
      }));

      if (!navigator.onLine) {
        get().queueSync('permanentlyDeleteExpense', { id });
      } else {
        try {
          await permanentlyDeleteExpenseRow(id);
        } catch (e) {
          console.warn('Online permanentlyDeleteExpense failed, falling back to offline sync queue:', e);
          get().queueSync('permanentlyDeleteExpense', { id });
        }
      }
    },

    emptyRecycleBin: async () => {
      const tripId = get().activeTripId;
      if (!tripId) return;
      set((state) => ({
        deletedExpenses: state.deletedExpenses.filter((e) => e.tripId !== tripId),
        storageError: null,
      }));

      if (!navigator.onLine) {
        get().queueSync('emptyRecycleBin', { tripId });
      } else {
        try {
          await purgeDeletedExpensesForTrip(tripId);
        } catch (e) {
          console.warn('Online emptyRecycleBin failed, falling back to offline sync queue:', e);
          get().queueSync('emptyRecycleBin', { tripId });
        }
      }
    },

    addCategory: async (name, icon) => {
      const activeTripId = get().activeTripId;
      if (!activeTripId) return;

      if (isMissingSupabaseEnv) {
        const newCat: Category = {
          id: `cat-custom-${newId()}`,
          name: name.trim(),
          icon: icon || '🏷️',
          isCustom: true,
        };
        set((state) => ({ categories: [...state.categories, newCat], storageError: null }));
        return;
      }

      const tempId = newId();
      const optimisticCategory: Category = { id: tempId, name, icon, isCustom: true };
      set((state) => ({ categories: [...state.categories, optimisticCategory], storageError: null }));

      if (!navigator.onLine) {
        get().queueSync('addCategory', { tempId, name, icon, tripId: activeTripId });
      } else {
        try {
          const category = await insertCategory(activeTripId, name, icon, tempId);
          set((state) => ({ categories: state.categories.map((c) => (c.id === tempId ? category : c)) }));
        } catch (e) {
          console.warn('Online addCategory failed, falling back to offline sync queue:', e);
          get().queueSync('addCategory', { tempId, name, icon, tripId: activeTripId });
        }
      }
    },

    deleteCategory: async (id) => {
      if (isMissingSupabaseEnv) {
        set((state) => ({ categories: state.categories.filter((c) => c.id !== id), storageError: null }));
        return;
      }

      const existing = get().categories.find((c) => c.id === id);
      if (!existing) return;
      set((state) => ({ categories: state.categories.filter((c) => c.id !== id), storageError: null }));

      if (!navigator.onLine) {
        get().queueSync('deleteCategory', { id });
      } else {
        try {
          await deleteCategoryRow(id);
        } catch (e) {
          console.warn('Online deleteCategory failed, falling back to offline sync queue:', e);
          get().queueSync('deleteCategory', { id });
        }
      }
    },

    updateCategoryKeywords: async (categoryId, keywords) => {
      set((state) => ({
        categories: state.categories.map((c) =>
          c.id === categoryId ? { ...c, keywords: keywords.map((k) => k.toLowerCase().trim()).filter(Boolean) } : c
        ),
        lastModifiedAt: Date.now(),
        storageError: null,
      }));
    },

    resetCategoryKeywords: async (categoryId) => {
      set((state) => ({
        categories: state.categories.map((c) =>
          c.id === categoryId ? { ...c, keywords: undefined } : c
        ),
        lastModifiedAt: Date.now(),
        storageError: null,
      }));
    },

    exportDatabase: () => {
      const state: TripState = {
        trips: get().trips,
        activeTripId: get().activeTripId,
        members: get().members,
        groups: get().groups,
        expenses: get().expenses,
        categories: get().categories,
      };
      return JSON.stringify(state, null, 2);
    },

    importDatabase: async (jsonString) => {
      let userId = get().userId;
      if (!userId) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user?.id) {
            userId = session.user.id;
            const displayName =
              (session.user.user_metadata?.full_name as string | undefined) ||
              (session.user.user_metadata?.name as string | undefined) ||
              session.user.email?.split('@')[0] ||
              null;
            set({ userId, userDisplayName: displayName });
          }
        } catch {
          // offline fallback
        }
      }

      if (!userId) {
        return { success: false, error: 'Please sign in to restore a database backup.' };
      }

      try {
        const validation = validateAndSanitizeBackup(jsonString);
        if (!validation.valid || !validation.sanitizedState) {
          return { success: false, error: validation.error || 'Invalid database snapshot format.' };
        }

        const parsed = validation.sanitizedState;
        const { sanitizedTrips } = sanitizeTripsPasses(parsed.trips);
        parsed.trips = sanitizedTrips;
        parsed.expenses = stripExpenseReceiptImages(parsed.expenses || []);
        const customCategories = parsed.categories.filter((c) => c.isCustom);
        const existingTripIds = get().trips.map((t) => t.id);
        const ownedTrips = filterTripsOwnedByUser(parsed.trips, userId, existingTripIds);

        if (ownedTrips.length === 0 && parsed.trips.length > 0) {
          return { success: false, error: 'All trips in this backup already exist in your account.' };
        }

        const previousActiveTripId = get().activeTripId;
        let lastTripId: string | null = null;

        for (let i = 0; i < ownedTrips.length; i++) {
          const trip = ownedTrips[i];
          const tripMembers: Record<string, Member> = {};
          trip.memberIds.forEach((id) => {
            if (parsed.members[id]) tripMembers[id] = parsed.members[id];
          });
          const tripGroups: Record<string, Group> = {};
          (trip.groupIds || []).forEach((id) => {
            if (parsed.groups[id]) tripGroups[id] = parsed.groups[id];
          });
          const tripExpenses = parsed.expenses.filter((e) => e.tripId === trip.id);

          const result = await insertTripGraph(userId, {
            trip: { name: trip.name, startDate: trip.startDate, endDate: trip.endDate, baseCurrency: trip.baseCurrency },
            members: tripMembers,
            groups: tripGroups,
            categories: i === 0 ? customCategories : undefined,
            expenses: tripExpenses,
          });
          lastTripId = result.trip.id;
        }

        const graph = await fetchMyTripGraph();
        let importedExpenses: Expense[] = [];
        let categories: Category[] | null = null;
        if (lastTripId) {
          importedExpenses = await fetchExpensesForTrip(lastTripId);
          const custom = await fetchCategoriesForTrip(lastTripId);
          categories = [...DEFAULT_CATEGORIES, ...custom];
        }

        set((state) => ({
          ...graph,
          // Nothing owned by this user was in the backup (e.g. it only
          // contained a trip they'd joined, not created) -- keep the
          // current selection instead of clobbering it with null.
          activeTripId: lastTripId ?? previousActiveTripId,
          expenses: [...state.expenses, ...importedExpenses],
          categories: categories ?? state.categories,
          storageError: null,
        }));
        return { success: true };
      } catch (e: any) {
        console.error('Import database failed:', e);
        const msg = e?.message || 'Failed to restore database from snapshot.';
        return { success: false, error: msg };
      }
    },

    clearDatabase: async () => {
      const userId = get().userId;
      if (!userId) return;
      try {
        await deleteAllMyTrips(userId);
        set({
          trips: [],
          activeTripId: null,
          members: {},
          groups: {},
          expenses: [],
          deletedExpenses: [],
          categories: DEFAULT_CATEGORIES,
          syncQueue: [],
          storageError: null,
        });
      } catch (e) {
        setError(e);
      }
    },

    loadDemoTrip: async () => {
      // 1. Resolve real authenticated user ID from Supabase session or state
      let currentUserId = get().userId;
      let currentUserDisplayName = get().userDisplayName || 'Rahul';
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user?.id) {
          currentUserId = session.user.id;
          currentUserDisplayName =
            (session.user.user_metadata?.full_name as string | undefined) ||
            (session.user.user_metadata?.name as string | undefined) ||
            session.user.email?.split('@')[0] ||
            currentUserDisplayName;
        }
      } catch {}

      const effectiveUserId = currentUserId || 'demo-user-superadmin';

      try {
        const demo = generateDemoData();
        // Link the first member (Rahul / Me) directly to the authenticated user
        const memberEntries = Object.entries(demo.members);
        if (memberEntries.length > 0) {
          const [firstMemberId, firstMember] = memberEntries[0];
          demo.members[firstMemberId] = {
            ...firstMember,
            name: currentUserDisplayName,
            linkedUserId: effectiveUserId,
          };
        }

        let result;
        try {
          result = await insertTripGraph(effectiveUserId, {
            trip: {
              name: demo.trip.name,
              startDate: demo.trip.startDate,
              endDate: demo.trip.endDate,
              baseCurrency: demo.trip.baseCurrency,
              destination: demo.trip.destination || 'Goa',
            },
            members: demo.members,
            groups: demo.groups,
            expenses: demo.expenses,
          });
        } catch {
          // Offline / local demo fallback. demo.trip already carries id,
          // memberIds, groupIds, createdAt/updatedAt from generateDemoData(),
          // and demo.expenses[].tripId was baked in against that same id —
          // only fill in the two owner-scoped fields it's missing.
          const memberIds = Object.keys(demo.members);
          const expensesList: Expense[] = demo.expenses.map((e) => ({
            ...e,
            isSettlement: false,
            createdByUserId: effectiveUserId,
          }));
          const demoTrip: Trip = {
            ...demo.trip,
            ownerId: effectiveUserId,
            adminMemberIds: [memberIds[0]],
            joinCode: 'DEMO26',
          };
          result = {
            trip: demoTrip,
            members: demo.members,
            groups: demo.groups,
            expenses: expensesList,
            // Caller (below) prepends DEFAULT_CATEGORIES itself — this must
            // mirror insertTripGraph's success shape (custom categories
            // only) or defaults get concatenated with defaults and every
            // category shows twice.
            categories: [],
          };
        }

        set((state) => ({
          // Persist the resolved identity used to build this graph -- without
          // this, state.userId stays whatever it was before (often null),
          // and setError()'s `userId === 'demo-user-superadmin'` check never
          // suppresses the inevitable sync failures this demo/local-only ID
          // scheme produces (non-UUID ids can't be upserted to Postgres).
          userId: state.userId || effectiveUserId,
          userDisplayName: state.userDisplayName || currentUserDisplayName,
          trips: [...state.trips.filter(t => t.id !== result.trip.id), result.trip],
          activeTripId: result.trip.id,
          members: { ...state.members, ...result.members },
          groups: { ...state.groups, ...result.groups },
          expenses: [...state.expenses.filter(e => e.tripId !== result.trip.id), ...result.expenses],
          categories: [...DEFAULT_CATEGORIES, ...result.categories],
          enableGeotagging: true,
          featureFlags: { ...state.featureFlags, enableGeotagging: true },
          tripFlagOverrides: {
            ...state.tripFlagOverrides,
            [result.trip.id]: {
              ...(state.tripFlagOverrides[result.trip.id] || {}),
              enableGeotagging: true,
            },
          },
          storageError: null,
        }));
      } catch (e) {
        setError(e);
      }
    },
  };
    },
    {
      name: 'trip-tracker-store-v1',
      version: 1,
      storage: createJSONStorage(() => quotaSafeStorage),
      // No migrations yet — version stays 1. When the persisted shape needs
      // to change, branch on the `version` argument here to transform old
      // persisted data before it's merged into the live store, instead of
      // letting a stale/incompatible shape silently corrupt state.
      migrate: (persistedState) => persistedState as TripStore,
      onRehydrateStorage: () => (state) => {
        if (state?.trips) {
          let hasDataUrls = false;
          const sanitized = state.trips.map((t) => {
            if (!t.passes) return t;
            let modified = false;
            const passes = t.passes.map((p) => {
              if (p.attachmentUrl && p.attachmentUrl.startsWith('data:')) {
                const isPdf = p.attachmentUrl.startsWith('data:application/pdf');
                const key = `idb:${isPdf ? 'pdf' : 'img'}-${p.id}`;
                savePassAttachment(key, p.attachmentUrl).catch(() => {});
                hasDataUrls = true;
                modified = true;
                return { ...p, attachmentUrl: key };
              }
              return p;
            });
            return modified ? { ...t, passes } : t;
          });
          if (hasDataUrls) {
            useTripStore.setState({ trips: sanitized, storageError: null });
          }
        }
      },
      partialize: (state) => ({
        trips: state.trips.map((t) => ({
          ...t,
          passes: t.passes?.map((p) => {
            if (p.attachmentUrl && p.attachmentUrl.startsWith('data:')) {
              const isPdf = p.attachmentUrl.startsWith('data:application/pdf');
              const key = `idb:${isPdf ? 'pdf' : 'img'}-${p.id}`;
              void savePassAttachment(key, p.attachmentUrl);
              return { ...p, attachmentUrl: key };
            }
            return p;
          }),
        })),
        cachedTripsUserId: state.cachedTripsUserId,
        activeTripId: state.activeTripId,
        members: state.members,
        groups: state.groups,
        expenses: stripExpenseReceiptImages(state.expenses),
        deletedExpenses: stripExpenseReceiptImages(state.deletedExpenses),
        categories: state.categories,
        syncQueue: state.syncQueue.map((item) => {
          if (item?.payload?.expenseData?.receiptImage) {
            return {
              ...item,
              payload: {
                ...item.payload,
                expenseData: { ...item.payload.expenseData, receiptImage: undefined },
              },
            };
          }
          return item;
        }),
        lastBackendSyncedAt: state.lastBackendSyncedAt,
        lastModifiedAt: state.lastModifiedAt,
        enableGeotagging: state.enableGeotagging,
        isSuperadmin: state.isSuperadmin,
        featureFlags: state.featureFlags,
        tripFlagOverrides: state.tripFlagOverrides,
        userFlagOverrides: state.userFlagOverrides,
      }),
    }
  )
);

let watchedTripId: string | null = null;
let collabChannel: ReturnType<typeof supabase.channel> | null = null;
let visibilityBound = false;

scheduleActiveTripRefresh = () => {
  void useTripStore.getState().refreshActiveTripShared({ silent: true });
};

watchActiveTrip = (tripId) => {
  if (typeof document !== 'undefined' && !visibilityBound) {
    visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && watchedTripId) scheduleActiveTripRefresh();
    });
  }

  if (watchedTripId === tripId && (tripId === null || collabChannel)) return;
  if (collabChannel) {
    void supabase.removeChannel(collabChannel);
    collabChannel = null;
  }
  watchedTripId = tripId;
  if (!tripId || isMissingSupabaseEnv) return;

  // Same shape as subscribeToTripMessages: one channel, INSERT and UPDATE
  // listed separately. The trips UPDATE paints packing/notes/passes from
  // the payload. The signal refetches members and expenses.
  collabChannel = supabase
    .channel(`trip_collab:${tripId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'trip_collab_signals', filter: `trip_id=eq.${tripId}` },
      () => scheduleActiveTripRefresh()
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'trip_collab_signals', filter: `trip_id=eq.${tripId}` },
      () => scheduleActiveTripRefresh()
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` },
      (payload) => {
        useTripStore.getState().applyLiveTripRow(tripId, payload.new as Record<string, unknown>);
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') scheduleActiveTripRefresh();
    });
};

