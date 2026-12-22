import { useState, useEffect, useRef, useMemo } from 'react';
import type { CSSProperties } from 'react';
import type { Category, Expense, Member, Trip } from '../types';
import { IconSearch, IconEdit, IconAlertCircle, IconClose, IconCalendar, IconChevronRight, IconFilter, IconCamera, IconFlag, IconClock, IconSync, IconMapPin, IconMic } from './Icons';
import { SwipeableRow } from './SwipeableRow';
import { CategoryIcon } from './CategoryIcon';
import { getCurrencySymbol, formatAmount, formatMoneyNumber } from '../utils/currency';
import { convertCurrency } from '../utils/currencyConverter';
import { initial } from '../utils/initials';
import { avatarColorForName } from '../utils/avatarColor';
import { triggerHaptic } from '../utils/haptics';
import { tripDayNumber } from '../utils/dateRange';
import { isRefund } from '../utils/refunds';
import { isSettlementExpense } from '../utils/settlement';
import { horizonRowImpactLabel, rowImpact } from '../utils/rowImpact';
import { horizonSpendDayLabel } from '../utils/horizonSpendDay';
import { categoryTint } from '../utils/categoryTint';
import { isDayKeyCollapsed } from '../utils/dayCollapse';
import { cumulativeByDate } from '../utils/cumulativeSpend';
import { usePullToRefresh } from '../utils/usePullToRefresh';
import { PullToRefreshIndicator } from './PullToRefreshIndicator';
import { useTripStore } from '../store/tripStore';
import { useCompactLedgerView } from '../hooks/useCompactLedgerView';
import { useHistoryBack } from '../utils/useHistoryBack';
import { useEscapeKey } from '../utils/useEscapeKey';
import { NextUpTravelCapsule } from './NextUpTravelCapsule';
import { SettlementHistorySection } from './SettlementHistorySection';
import { SpendWhoOwesSection } from './SpendWhoOwesSection';
import { VisualTravelTimeline } from './VisualTravelTimeline';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { MoneyText } from './MoneyText';
import { PulseLoader } from './PulseLoader';

// Swipe-to-delete is a supplement to the explicit trash button — skip
// wrapping the row in it at all when the viewer isn't allowed to delete.
function ConditionalSwipe({ enabled, onDelete, onEdit, children }: { enabled: boolean; onDelete: () => void; onEdit?: () => void; children: React.ReactNode }) {
  if (!enabled) return <>{children}</>;
  return <SwipeableRow onDelete={onDelete} onEdit={onEdit} plain>{children}</SwipeableRow>;
}

// Photo when the member has one (from their linked Google account),
// initials otherwise — same fallback pattern used for member avatars
// elsewhere in the app (see MembersGroupsTab's .lt-initials).
function ExpenseAvatar({ member, size = 22, muted = false }: { member: Member | undefined; size?: number; muted?: boolean }) {
  const label = member?.name || 'Removed member';
  const commonStyle: CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    flexShrink: 0,
    border: '1.5px solid var(--bg-surface)',
    opacity: muted ? 0.55 : 1,
  };
  if (member?.avatarUrl) {
    return (
      <img
        src={member.avatarUrl}
        alt=""
        title={label}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        width={size}
        height={size}
        style={{ ...commonStyle, objectFit: 'cover' }}
      />
    );
  }
  return (
    <div
      title={label}
      style={{
        ...commonStyle,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: member ? avatarColorForName(label) : 'var(--text-muted)',
        color: '#FFFDF6',
        fontFamily: 'var(--font-family-title)',
        fontWeight: 700,
        fontSize: Math.round(size * 0.42),
      }}
    >
      {member ? initial(label) : '?'}
    </div>
  );
}

type Props = {
  trip: Trip | undefined;
  members: Record<string, Member>;
  categories: Category[];
  activeTripMembers: Member[];
  activeTripExpenseCount: number;
  activeTripExpenses: Expense[];
  onReviewAffected: (expenseIds: string[]) => void;
  filteredExpenses: Expense[];
  pendingDeleteId?: string;
  justSavedId?: string;
  hasActiveFilters: boolean;

  // Header stat strip -- same aggregate numbers already computed once in
  // App.tsx for Settings' Analytics section, not recomputed here.
  totalSpent: number;
  averageCost: number;
  topCategoryName?: string;
  topCategoryPercentage?: number;
  getCatColor: (id: string, idx: number) => string;

  search: string;
  setSearch: (v: string) => void;
  filterCategory: string;
  setFilterCategory: (v: string) => void;
  filterMember: string;
  setFilterMember: (v: string) => void;
  filterDateFrom: string;
  setFilterDateFrom: (v: string) => void;
  filterDateTo: string;
  setFilterDateTo: (v: string) => void;
  filterAmountMin: string;
  filterAmountMax: string;
  filterRelation: '' | 'paidByMe' | 'involvesMe';
  setFilterRelation?: (v: '' | 'paidByMe' | 'involvesMe') => void;
  filterLocation: string;
  filterExcludedOnly?: boolean;
  setFilterExcludedOnly?: (v: boolean) => void;
  myMemberId: string | null;
  onClearFilters: () => void;
  onOpenFilters: () => void;
  setFilterAmountMin?: (v: string) => void;

  onReview: (expense: Expense) => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
  isAdmin: boolean;
  userId: string | null;
  activeTransitionSourceId?: string | null;
  onAddExpense?: (template?: { title?: string; category?: string; date?: string }) => void;
  onCloneLastExpense?: () => void;
  onOpenSmartQuickAdd?: (autoListen?: boolean) => void;
  dirtyExpenseIds?: Set<string>;
  conflictExpenseIds?: Set<string>;
  onReviewConflict?: () => void;
};

// Arrow keys walk the Spend rows in page order; collapsed days have no rows, so they are skipped.
function moveRowFocus(from: HTMLElement, step: 1 | -1): void {
  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-expense-row]'));
  rows[rows.indexOf(from) + step]?.focus();
}

export function ExpenseList({
  trip,
  members,
  categories,
  activeTripMembers,
  activeTripExpenseCount,
  activeTripExpenses,
  onReviewAffected,
  filteredExpenses,
  pendingDeleteId,
  justSavedId,
  hasActiveFilters,
  totalSpent,
  averageCost,
  topCategoryName,
  topCategoryPercentage,
  getCatColor,
  search,
  setSearch,
  filterCategory,
  setFilterCategory,
  filterMember,
  setFilterMember,
  filterDateFrom,
  setFilterDateFrom,
  filterDateTo,
  setFilterDateTo,
  filterAmountMin,
  filterAmountMax,
  filterRelation,
  setFilterRelation,
  filterLocation,
  filterExcludedOnly,
  setFilterExcludedOnly,
  myMemberId,
  onClearFilters,
  onOpenFilters,
  onReview,
  onEdit,
  onDelete,
  isAdmin,
  userId,
  activeTransitionSourceId,
  onAddExpense,
  onCloneLastExpense,
  onOpenSmartQuickAdd,
  dirtyExpenseIds,
  conflictExpenseIds,
  onReviewConflict,
}: Props) {
  const animatedTotalSpent = useAnimatedNumber(totalSpent, 280);
  const animatedAverageCost = useAnimatedNumber(averageCost, 280);
  const currencySymbol = getCurrencySymbol(trip?.baseCurrency || '');

  // The real scroll container is the ancestor `.tab-pane` (owned by
  // App.tsx), not this component's own root -- resolved once on mount via
  // `.closest` so this stays a self-contained addition, no new prop/ref
  // threaded through the 2000+ line App.tsx.
  const wrapperRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    paneRef.current = wrapperRef.current?.closest<HTMLElement>('.tab-pane') ?? null;
  }, []);
  const refreshActiveTripExpenses = useTripStore((s) => s.refreshActiveTripExpenses);
  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);
  const isHorizonUi = isFeatureEnabled('enableHorizonUi', { tripId: trip?.id });
  const visualPolish =
    isHorizonUi && isFeatureEnabled('enableWebVisualPolish', { tripId: trip?.id });
  const calmDesk = isFeatureEnabled('enableWebCalmDesk', { tripId: trip?.id });
  const calmTiles = calmDesk && isFeatureEnabled('enableWebTealTheme', { tripId: trip?.id });
  const compactLedgerPref = useCompactLedgerView();
  const compactLedgerActive = isFeatureEnabled('enableCompactLedgerView', { tripId: trip?.id }) && compactLedgerPref;
  const isTimelineFeatureEnabled = true;
  const [ledgerViewMode, setLedgerViewMode] = useState<'list' | 'timeline'>(() => {
    try {
      return localStorage.getItem('tt-ledger-view-mode') === 'timeline' ? 'timeline' : 'list';
    } catch {
      return 'list';
    }
  });
  /** Under polish, search is icon-toggle; start closed. */
  const [polishSearchOpen, setPolishSearchOpen] = useState(false);
  const effectiveLedgerMode = ledgerViewMode;

  const handleSetLedgerViewMode = (mode: 'list' | 'timeline') => {
    triggerHaptic('light');
    setLedgerViewMode(mode);
    try {
      localStorage.setItem('tt-ledger-view-mode', mode);
    } catch {
      /* storage unavailable */
    }
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<'list' | 'timeline'>;
      if (customEvent.detail) {
        setLedgerViewMode(customEvent.detail);
      }
    };
    window.addEventListener('tt-ledger-view-mode-changed', handler);
    return () => window.removeEventListener('tt-ledger-view-mode-changed', handler);
  }, []);
  const ptrIndicatorRef = useRef<HTMLDivElement>(null);
  const pullToRefresh = usePullToRefresh(paneRef, ptrIndicatorRef, () => refreshActiveTripExpenses());
  const expensesLoadingTripId = useTripStore((s) => s.expensesLoadingTripId);
  const isLoadingExpenses = !!trip && expensesLoadingTripId === trip.id;
  const [toggledCurrencyExpenseIds, setToggledCurrencyExpenseIds] = useState<Record<string, boolean>>({});

  const handleToggleExpenseCurrency = (e: React.MouseEvent, expenseId: string) => {
    e.stopPropagation();
    triggerHaptic('light');
    setToggledCurrencyExpenseIds((prev) => ({
      ...prev,
      [expenseId]: !prev[expenseId],
    }));
  };

  const filtersRef = useRef<HTMLDivElement>(null);
  const [showDateFilter, setShowDateFilter] = useState(false);
  useHistoryBack(showDateFilter, () => setShowDateFilter(false));
  useEscapeKey(showDateFilter, () => setShowDateFilter(false));
  const isAllActive = !filterCategory && !filterMember && !filterDateFrom && !filterDateTo && !filterAmountMin && !filterAmountMax && !filterRelation && !filterLocation && !filterExcludedOnly;

  // Stats + quick-filter chips default collapsed behind one visible toggle
  // instead of stacking unconditionally above the list -- a trip with a
  // handful of expenses used to open to more controls than content. Forced
  // open whenever a filter is already active so the active state (and its
  // clear button) is never hidden from the person who set it.
  const [showChrome, setShowChrome] = useState(false);
  const chromeExpanded = showChrome || hasActiveFilters;

  const topCategoryChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of activeTripExpenses) {
      if (!e.category || isSettlementExpense(e)) continue;
      counts.set(e.category, (counts.get(e.category) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id]) => categories.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [activeTripExpenses, categories]);

  // 1. Debounce Search Input
  const [localSearch, setLocalSearch] = useState(search);
  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(localSearch);
    }, 200);
    return () => clearTimeout(timer);
  }, [localSearch, setSearch]);

  // 2. Pagination State for virtualization
  const [visibleCount, setVisibleCount] = useState(50);
  const isSearchingOrFiltered = Boolean(search.trim() || hasActiveFilters || filterExcludedOnly);
  const DEFAULT_EXPANDED_DAYS = isSearchingOrFiltered ? 999 : 3;

  const [collapseOverrides, setCollapseOverrides] = useState<Record<string, boolean>>({});
  /** Last Collapse all / Expand all; null until used. */
  const [bulkCollapsed, setBulkCollapsed] = useState<boolean | null>(null);
  /** Who-owes footer — follows Expand/Collapse all as a side effect, but does not drive the button label. */
  const [whoOwesOpen, setWhoOwesOpen] = useState(false);
  const showWhoOwes = Boolean(trip);

  // Trip change: fresh expand state (avoid carrying overrides across trips).
  useEffect(() => {
    setCollapseOverrides({});
    setBulkCollapsed(null);
    setWhoOwesOpen(false);
    setVisibleCount(50);
  }, [trip?.id]);

  // Reset pagination and expand matching days when filter criteria or search change
  useEffect(() => {
    setVisibleCount(50);
    if (search.trim() || hasActiveFilters || filterExcludedOnly) {
      setCollapseOverrides({});
      setBulkCollapsed(null);
    }
  }, [filterCategory, filterMember, filterDateFrom, filterDateTo, search, filterAmountMin, filterAmountMax, filterRelation, filterLocation, filterExcludedOnly, hasActiveFilters]);

  // Page only real expenses: settlements are few and must stay reachable without tapping "Load More".
  const isActualExpense = (e: Expense) => !isSettlementExpense(e);
  const filteredActualExpenses = filteredExpenses.filter(isActualExpense);
  const displayedExpenses = [
    ...filteredActualExpenses.slice(0, visibleCount),
    ...filteredExpenses.filter((e) => !isActualExpense(e)),
  ];

  // Group the flat "List" view into per-day sections so a long trip reads
  // as a scannable list of day totals instead of one endless feed.
  // Expenses already arrive newest date first, so the first N groups
  // encountered are the most recent days -- expand those by default,
  // collapse the rest.
  const groupByDay = (list: Expense[]) =>
    list.reduce<{ date: string; expenses: Expense[] }[]>((groups, exp) => {
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.date === exp.date) {
        lastGroup.expenses.push(exp);
      } else {
        groups.push({ date: exp.date, expenses: [exp] });
      }
      return groups;
    }, []);

  // Settlements get their own section below the day-grouped expenses (see
  // "Settlements" render block) instead of being mixed into a day's
  // expense group -- keeps both lists homogeneous.
  const actualDisplayed = displayedExpenses.filter(isActualExpense);
  const settlementsDisplayed = displayedExpenses.filter((e) => !isActualExpense(e));
  const dayGroups = groupByDay(actualDisplayed);
  const settlementGroups = groupByDay(settlementsDisplayed);

  const avgDailySpend = useMemo(() => {
    const dailyTotals = dayGroups
      .map((g) => g.expenses.filter((e) => !e.excludeFromTotals).reduce((sum, e) => sum + e.amount, 0))
      .filter((tot) => tot > 0);
    if (dailyTotals.length === 0) return 0;
    const total = dailyTotals.reduce((acc, t) => acc + t, 0);
    return total / dailyTotals.length;
  }, [dayGroups]);

  const isDayCollapsedByDefault = (groupIndex: number) => groupIndex >= DEFAULT_EXPANDED_DAYS;
  // Horizon polish defaults days open; Expand/Collapse / header tap set overrides.
  const isDayCollapsed = (date: string, groupIndex: number) =>
    isDayKeyCollapsed(collapseOverrides, bulkCollapsed, date, visualPolish ? false : isDayCollapsedByDefault(groupIndex));
  const toggleDay = (date: string, groupIndex: number) => {
    triggerHaptic('light');
    const currentlyCollapsed = isDayCollapsed(date, groupIndex);
    setCollapseOverrides((prev) => ({ ...prev, [date]: !currentlyCollapsed }));
  };
  // Label/toggle = day cards only. Who-owes is updated as a side effect so it
  // never forces a redundant first click when days are already open.
  const allExpenseDaysExpanded =
    dayGroups.length > 0 && dayGroups.every((g, idx) => !isDayCollapsed(g.date, idx));
  const allSettlementDaysExpanded =
    showWhoOwes ||
    settlementGroups.length === 0 ||
    settlementGroups.every((g, idx) => !isDayCollapsed(`settlement:${g.date}`, idx));
  const allDaysExpanded =
    (dayGroups.length === 0 || allExpenseDaysExpanded) && allSettlementDaysExpanded;
  const toggleAllDays = () => {
    triggerHaptic('light');
    const nextCollapsed = allDaysExpanded;
    setBulkCollapsed(nextCollapsed);
    setCollapseOverrides({});
    if (showWhoOwes) setWhoOwesOpen(!nextCollapsed);
  };

  const groupsMap = useTripStore((s) => s.groups);
  const tripGroups = useMemo(() => {
    if (!trip) return [];
    return (trip.groupIds || []).map((id) => groupsMap[id]).filter(Boolean);
  }, [trip, groupsMap]);

  // Expenses whose payer and/or split still reference a member who was
  // later removed from the trip — each one already gets its own inline
  // warning below, this just offers a way to work through all of them
  // instead of hunting each one down individually. Scoped to expenses the
  // current user can actually edit (same rule as the per-row swipe-to-edit
  // gate) — including ones only an admin/original author can fix would
  // let this button open an edit that the backend silently rejects.
  const affectedExpenseIds = trip
    ? activeTripExpenses
        .filter(
          (e) =>
            (isAdmin || e.createdByUserId === userId) &&
            (!trip.memberIds.includes(e.paidBy) ||
              e.splitMemberIds.some((id) => !trip.memberIds.includes(id)))
        )
        .map((e) => e.id)
    : [];

  // Shared row renderer -- used by both the expense day-groups and the
  // Settlements day-groups below, so swipe/avatar/currency-toggle/needs-
  // review markup isn't duplicated between the two sections.
  const renderExpenseRow = (exp: Expense, idx: number, siblingCount: number) => {
    const isPending = exp.id === pendingDeleteId;
    const isJustSaved = exp.id === justSavedId;
    const isDirty = dirtyExpenseIds?.has(exp.id) ?? false;
    const isConflict = conflictExpenseIds?.has(exp.id) ?? false;
    const canManage = isAdmin || exp.createdByUserId === userId;
    const isPayerDeleted = trip ? !trip.memberIds.includes(exp.paidBy) : false;
    const hasDeletedParticipants = trip ? exp.splitMemberIds.some((id) => !trip.memberIds.includes(id)) : false;
    const needsReview = isPayerDeleted || hasDeletedParticipants;
    const payerMember = members[exp.paidBy];
    const cat = categories.find((c) => c.id === exp.category);
    const splitMembers = exp.splitMemberIds.map((id) => ({ id, member: members[id] }));
    const visibleSplitMembers = splitMembers.slice(0, 4);
    const overflowSplitCount = splitMembers.length - visibleSplitMembers.length;
    const categoryAccentColor = needsReview ? 'var(--color-warning)' : getCatColor(exp.category, 0);
    const tint = calmTiles && !needsReview ? categoryTint(cat?.id, cat?.name) : null;

    // Shown only when it differs from the full amount --
    // otherwise it's just noise repeating the line total.
    const myShare = myMemberId ? exp.resolvedShares[myMemberId] : undefined;
    const showMyShare = typeof myShare === 'number' && Math.abs(myShare - exp.amount) > 0.01;
    // Horizon Spend personal line (Flutter expense_row._horizonImpact).
    const horizonImpact =
      isHorizonUi && isActualExpense(exp) && !isRefund(exp)
        ? horizonRowImpactLabel(rowImpact(exp, myMemberId), (n) => formatAmount(n, currencySymbol))
        : null;

    const reviewMessage = isPayerDeleted && hasDeletedParticipants
      ? 'Payer and a split member were removed — reassign the payer and update the split.'
      : isPayerDeleted
        ? 'Payer was removed — assign a new payer.'
        : 'A split member was removed — update the split.';

    return (
      <div
        key={exp.id}
        aria-hidden={isPending}
        className={`expense-item-cascade${isPending ? ' is-collapsing' : ''}${isJustSaved ? ' is-just-saved' : ''}${visualPolish ? ' horizon-spend-row' : ''}`}
        style={{
          borderBottom: visualPolish
            ? 'none'
            : (idx < siblingCount - 1 ? '1.5px dashed var(--border-color)' : 'none'),
          opacity: isPending ? 0.35 : 1,
          pointerEvents: isPending ? 'none' : undefined,
          // grid-template-rows: enableMotionPolish folds a pending-delete row shut (index.css).
          transition: 'opacity 0.25s ease, grid-template-rows 0.32s cubic-bezier(0.16, 1, 0.3, 1)',
          // Skip layout/paint for off-screen rows -- cheap
          // substitute for list virtualization at this scale.
          contentVisibility: 'auto',
          containIntrinsicSize: compactLedgerActive ? '0 62px' : '0 84px',
          ['--item-index' as string]: Math.min(idx, 15),
        }}
      >
        <ConditionalSwipe
          enabled={canManage}
          onDelete={() => onDelete(exp)}
          onEdit={isSettlementExpense(exp) || exp.refundOfExpenseId ? undefined : () => onEdit(exp)}
        >
          <div
            style={{
              display: 'flex', flexDirection: 'column', gap: compactLedgerActive ? '4px' : '6px',
              padding: compactLedgerActive ? '7px 12px' : '12px 14px',
              borderLeft: `3.5px solid ${tint ? 'transparent' : categoryAccentColor}`,
              background: needsReview ? 'rgba(185, 138, 62, 0.07)' : undefined,
            }}
          >
            <div
              role="button"
              tabIndex={0}
              data-expense-row=""
              style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
              onClick={() => { triggerHaptic('light'); onReview(exp); }}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return; // keys typed inside nested controls stay theirs
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onReview(exp);
                } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  moveRowFocus(e.currentTarget, e.key === 'ArrowDown' ? 1 : -1);
                }
              }}
            >
              <div
                style={{
                  width: compactLedgerActive ? '24px' : '32px',
                  height: compactLedgerActive ? '24px' : '32px',
                  borderRadius: isFeatureEnabled('enableCategoryColorRings', { tripId: trip?.id }) ? '10px' : '8px',
                  background: isFeatureEnabled('enableCategoryColorRings', { tripId: trip?.id })
                    ? `linear-gradient(135deg, ${categoryAccentColor}2e, ${categoryAccentColor}0d)`
                    : `${categoryAccentColor}18`,
                  border: isFeatureEnabled('enableCategoryColorRings', { tripId: trip?.id })
                    ? `1.5px solid ${categoryAccentColor}55`
                    : 'none',
                  boxShadow: isFeatureEnabled('enableCategoryColorRings', { tripId: trip?.id })
                    ? `0 0 0 2px ${categoryAccentColor}22, 0 3px 8px ${categoryAccentColor}18`
                    : undefined,
                  color: categoryAccentColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  transition: 'all 0.2s ease',
                  ...(tint && {
                    borderRadius: '12px',
                    background: `var(--calm-tile-${tint}-bg)`,
                    border: 'none',
                    boxShadow: 'none',
                    color: `var(--calm-tile-${tint}-accent)`,
                  }),
                }}
              >
                <CategoryIcon categoryId={cat?.id || ''} fallbackEmoji={cat?.icon || '🏷️'} size={compactLedgerActive ? 13 : 16} />
              </div>
              <h4 style={{ flex: 1, minWidth: 0, fontSize: 'var(--text-md)', lineHeight: 1.3, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '5px', viewTransitionName: activeTransitionSourceId === exp.id ? 'expense-shared-title' : undefined }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{exp.title}</span>
                {(exp.receiptImage || exp.receiptPath) && (
                  <span style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--text-muted)' }} title="Photo receipt attached" aria-label="Receipt attached"><IconCamera size={13} /></span>
                )}
                {exp.disputedAt && (
                  <span style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--color-warning)' }} title={exp.disputeNote ? `Flagged: ${exp.disputeNote}` : 'Flagged as disputed'} aria-label="Disputed"><IconFlag size={13} /></span>
                )}
{exp.excludeFromTotals && (
                  <span
                    style={{
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      padding: '1px 6px',
                      borderRadius: '4px',
                      background: 'rgba(100, 116, 139, 0.15)',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border-color)',
                      flexShrink: 0,
                    }}
                    title="Excluded from trip totals and balances"
                  >
                    Excluded
                  </span>
                )}
                {exp.approvalStatus === 'pending_approval' && (
                  <span style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--color-warning)' }} title="Pending approval — excluded from balances until a second member approves it" aria-label="Pending approval"><IconClock size={13} /></span>
                )}
                {isConflict ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onReviewConflict?.(); }}
                    style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--color-danger)', background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
                    title="Sync conflict — choose which version to keep"
                    aria-label={`Review sync conflict for ${exp.title}`}
                  >
                    <IconAlertCircle size={13} />
                  </button>
                ) : isDirty ? (
                  <span style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--text-muted)' }} title="Pending sync" aria-label="Pending sync"><IconSync size={13} /></span>
                ) : null}
              </h4>
              {(() => {
                const isForeign = Boolean(
                  exp.currency &&
                  trip?.baseCurrency &&
                  exp.currency.trim().toUpperCase() !== trip.baseCurrency.trim().toUpperCase()
                );
                const isShowingForeign = isForeign && !!toggledCurrencyExpenseIds[exp.id];
                const convertedForeign = isForeign
                  ? convertCurrency(exp.amount, trip?.baseCurrency || 'INR', exp.currency)
                  : null;
                const displayAmount = isShowingForeign && convertedForeign
                  ? convertedForeign.convertedAmount
                  : exp.amount;
                const displaySymbol = isShowingForeign
                  ? getCurrencySymbol(exp.currency)
                  : currencySymbol;

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                      <span className="money" style={{ fontSize: 'var(--text-md)', fontWeight: '600', color: exp.excludeFromTotals ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration: exp.excludeFromTotals ? 'line-through' : undefined, opacity: exp.excludeFromTotals ? 0.75 : 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }} title={exp.excludeFromTotals ? 'Excluded from trip calculations' : undefined}>
                        {visualPolish
                          ? <MoneyText amount={displayAmount} currencySymbol={displaySymbol} />
                          : formatAmount(displayAmount, displaySymbol)}
                      </span>
                      {isForeign && (
                        <button
                          type="button"
                          className="currency-toggle-btn"
                          onClick={(e) => handleToggleExpenseCurrency(e, exp.id)}
                          aria-label={`Switch between ${trip?.baseCurrency} and ${exp.currency}`}
                          title={`Logged in ${exp.currency}. Tap to toggle between ${trip?.baseCurrency} and ${exp.currency}`}
                          style={{
                            background: isShowingForeign ? 'var(--primary-accent)' : 'rgba(255,255,255,0.08)',
                            color: isShowingForeign ? '#fff' : 'var(--text-muted)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--border-radius-sm)',
                            fontSize: 'var(--text-xs)',
                            fontWeight: 700,
                            padding: '1px 5px',
                            cursor: 'pointer',
                            lineHeight: 1.2,
                          }}
                        >
                          {isShowingForeign ? exp.currency : `⇄ ${exp.currency}`}
                        </button>
                      )}
                    </div>
                    {horizonImpact ? (
                      <span
                        className={`horizon-row-impact horizon-row-impact-${horizonImpact.tone}`}
                        data-testid="row-impact"
                        style={{ fontSize: 'var(--text-sm)', fontWeight: 600, whiteSpace: 'nowrap' }}
                      >
                        {horizonImpact.text}
                      </span>
                    ) : !isHorizonUi && showMyShare ? (
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        your share {formatAmount(myShare as number, currencySymbol)}
                      </span>
                    ) : null}
                  </div>
                );
              })()}
            </div>
            {(() => {
              const multiPayersList = exp.paidByShares && Object.keys(exp.paidByShares).length > 1
                ? Object.entries(exp.paidByShares).map(([mId, amt]) => ({
                    id: mId,
                    member: members[mId],
                    amount: amt,
                  }))
                : null;

              const multiPayersTitle = multiPayersList
                ? `Paid jointly by: ${multiPayersList.map((p) => `${p.member?.name || 'Removed'}: ${currencySymbol} ${formatMoneyNumber(p.amount, currencySymbol)}`).join(', ')}`
                : `Paid by ${payerMember?.name || 'a removed member'}`;

              return (
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', minWidth: 0 }}
                  onClick={() => { triggerHaptic('light'); onReview(exp); }}
                  title={multiPayersTitle}
                >
                  {multiPayersList ? (
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <div style={{ display: 'flex', flexShrink: 0 }}>
                        {multiPayersList.slice(0, 2).map((p, pIdx) => (
                          <div key={p.id} style={{ marginLeft: pIdx === 0 ? 0 : '-7px' }}>
                            <ExpenseAvatar member={p.member} size={22} muted={!p.member} />
                          </div>
                        ))}
                      </div>
                      <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)', marginLeft: '5px' }}>
                        {multiPayersList.length} payers
                      </span>
                    </div>
                  ) : (
                    <ExpenseAvatar member={payerMember} size={22} muted={isPayerDeleted} />
                  )}
                  <span style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)', flexShrink: 0 }}>→</span>
                  <div style={{ display: 'flex', flexShrink: 0 }}>
                {visibleSplitMembers.map(({ id, member }, splitIdx) => (
                  <div key={id} style={{ marginLeft: splitIdx === 0 ? 0 : '-8px' }}>
                    <ExpenseAvatar member={member} size={20} muted={!member} />
                  </div>
                ))}
                {overflowSplitCount > 0 && (
                  <div
                    style={{
                      marginLeft: '-8px', width: '20px', height: '20px', borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: 'var(--bg-surface-hover)', color: 'var(--text-secondary)',
                      fontSize: 'var(--text-xs)', fontWeight: 700, fontFamily: 'var(--font-family-mono)',
                      border: '1.5px solid var(--bg-surface)', flexShrink: 0,
                    }}
                  >
                    +{overflowSplitCount}
                  </div>
                )}
              </div>
              {exp.location?.placeName && (
                <span style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--primary-accent)' }} title={exp.location.placeName} aria-label={`Place: ${exp.location.placeName}`}><IconMapPin size={13} /></span>
              )}
            </div>
          );
        })()}
            {needsReview && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--color-warning-text)',
              }}>
                <IconAlertCircle size={14} className="icon-sm" />
                <span>{reviewMessage}</span>
              </div>
            )}
          </div>
        </ConditionalSwipe>
      </div>
    );
  };

  // Shared day-card renderer -- used for both the expense day-groups and
  // the Settlements day-groups. `collapseKeyPrefix` keeps the two
  // sections' expand/collapse state independent even when a settlement
  // happened on the same date as an expense.
  const renderDayGroupCard = (
    group: { date: string; expenses: Expense[] },
    groupIdx: number,
    opts?: { collapseKeyPrefix?: string; amountSuffix?: string; showBurn?: boolean; cumulativeThroughDay?: number }
  ) => {
    const collapseKeyPrefix = opts?.collapseKeyPrefix ?? '';
    const collapseKey = `${collapseKeyPrefix}${group.date}`;
    const groupDate = new Date(`${group.date}T00:00:00`);
    const dateLabel = Number.isNaN(groupDate.getTime())
      ? group.date
      : groupDate.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
    const dayNum = trip?.startDate ? tripDayNumber(trip.startDate, group.date) : null;
    const weekdayShort = Number.isNaN(groupDate.getTime())
      ? ''
      : groupDate.toLocaleDateString('en-US', { weekday: 'short' });
    const groupLabel = calmDesk && dayNum
      ? `Day ${dayNum} · ${weekdayShort}`
      : visualPolish
        ? horizonSpendDayLabel(group.date)
        : dayNum
          ? `Day ${dayNum} · ${dateLabel}`
          : dateLabel;
    const activeDayExpenses = group.expenses.filter((e) => !e.excludeFromTotals);
    const groupTotal = activeDayExpenses.reduce((sum, e) => sum + e.amount, 0);
    const excludedDayExpenses = group.expenses.filter((e) => e.excludeFromTotals);
    const excludedDayTotal = excludedDayExpenses.reduce((sum, e) => sum + e.amount, 0);
    const collapsed = isDayCollapsed(collapseKey, groupIdx);
    // Burn indicator strictly measures real expense burn rate against daily averages (never debt settlements)
    const isHighBurn = (opts?.showBurn ?? false) && avgDailySpend > 0 && groupTotal > avgDailySpend * 1.5 && group.expenses.length > 1;
    const isSticky = !visualPolish && isFeatureEnabled('enableStickyDayHeaders', { tripId: trip?.id });

    if (visualPolish) {
      return (
        <div key={collapseKey} className={`horizon-spend-day-card${collapsed ? ' is-collapsed' : ''}`} data-testid="horizon-spend-day">
          <button
            type="button"
            className="horizon-spend-day-label"
            onClick={() => toggleDay(collapseKey, groupIdx)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expand ${groupLabel}` : `Collapse ${groupLabel}`}
          >
            <IconChevronRight
              size={12}
              className="icon-sm horizon-spend-day-chevron"
              style={{ transform: collapsed ? 'rotate(0deg)' : 'rotate(90deg)' }}
            />
            <span className="horizon-spend-day-label-text">{groupLabel}</span>
            {calmDesk ? (
              <span className="horizon-spend-day-totals">
                <span className="horizon-spend-day-total amount-mono">Day {formatAmount(groupTotal, currencySymbol)}</span>
                {typeof opts?.cumulativeThroughDay === 'number' ? (
                  <span className="horizon-spend-day-cum amount-mono" title="Trip spend through this day">
                    Total {formatAmount(opts.cumulativeThroughDay, currencySymbol)}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="horizon-spend-day-count">{group.expenses.length}</span>
            )}
          </button>
          {!collapsed && (
            <div className="horizon-spend-day-rows">
              {group.expenses.map((exp, idx) => renderExpenseRow(exp, idx, group.expenses.length))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={collapseKey}
        className="glass-card"
        style={{
          padding: 0,
          overflow: isSticky ? 'visible' : 'hidden',
          marginBottom: '10px',
          borderRadius: 'var(--border-radius-sm)',
        }}
      >
        <div
          role="button"
          tabIndex={0}
          className={isSticky ? 'compositor-blur' : undefined}
          onClick={() => toggleDay(collapseKey, groupIdx)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDay(collapseKey, groupIdx); } }}
          style={{
            position: 'sticky', top: 0, zIndex: isSticky ? 4 : 2,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: '10px', padding: '10px 14px', cursor: 'pointer',
            background: isSticky ? 'var(--bg-header-glass, rgba(28, 33, 40, 0.95))' : 'var(--bg-surface-hover)',
            backdropFilter: isSticky ? 'blur(12px)' : undefined,
            WebkitBackdropFilter: isSticky ? 'blur(12px)' : undefined,
            boxShadow: isSticky ? '0 2px 8px rgba(0, 0, 0, 0.15)' : undefined,
            borderTopLeftRadius: '12px',
            borderTopRightRadius: '12px',
            borderBottomLeftRadius: collapsed ? '12px' : 0,
            borderBottomRightRadius: collapsed ? '12px' : 0,
            borderBottom: collapsed ? 'none' : '1.5px solid var(--border-color)',
            transition: 'background 0.2s ease, border-radius 0.2s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0 }}>
            <IconChevronRight
              size={15}
              className="icon-sm"
              style={{ transition: 'transform 0.2s ease', transform: collapsed ? 'rotate(0deg)' : 'rotate(90deg)', flexShrink: 0 }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0 }}>
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {groupLabel}
                </span>
                <span
                  style={{
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    background: 'var(--bg-surface)',
                    padding: '1px 6px',
                    borderRadius: 'var(--border-radius-sm)',
                    border: '1px solid var(--border-color)',
                    flexShrink: 0,
                  }}
                >
                  {group.expenses.length > 0 && group.expenses.every(isRefund)
                    ? `${group.expenses.length} refund${group.expenses.length === 1 ? '' : 's'}`
                    : group.expenses.length}
                </span>
              </div>
              {collapsed && group.expenses.length > 0 && (
                <span
                  className="spend-day-collapsed-preview"
                  style={{
                    fontSize: 'var(--text-xs)',
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
                  }}
                >
                  {group.expenses
                    .slice(0, 2)
                    .map((e) => e.title)
                    .join(' · ')}
                  {group.expenses.length > 2 ? ` · +${group.expenses.length - 2} more` : ''}
                </span>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            {isHighBurn && (
              <span
                style={{
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  padding: '1px 5px',
                  borderRadius: '4px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: 'var(--color-danger)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                }}
              >
                High burn
              </span>
            )}
            {excludedDayExpenses.length > 0 && activeDayExpenses.length === 0 ? (
              <span
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  fontVariantNumeric: 'tabular-nums',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
                title="Excluded from trip totals and balances"
              >
                <span style={{ fontSize: 'var(--text-xs)', padding: '1px 5px', borderRadius: '4px', background: 'rgba(100, 116, 139, 0.15)', border: '1px solid var(--border-color)' }}>
                  Excluded
                </span>
                <span>{formatAmount(excludedDayTotal, currencySymbol)}</span>
              </span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '1px' }}>
                <span className="money" style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                  {formatAmount(groupTotal, currencySymbol)}{opts?.amountSuffix ? ` ${opts.amountSuffix}` : ''}
                </span>
                {excludedDayExpenses.length > 0 && (
                  <span
                    style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontWeight: 500 }}
                    title={`${excludedDayExpenses.length} expense${excludedDayExpenses.length === 1 ? '' : 's'} excluded from trip totals`}
                  >
                    +{formatAmount(excludedDayTotal, currencySymbol)} excl.
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {!collapsed && group.expenses.map((exp, idx) => renderExpenseRow(exp, idx, group.expenses.length))}
      </div>
    );
  };

  return (
    <div ref={wrapperRef}>
      <PullToRefreshIndicator ref={ptrIndicatorRef} state={pullToRefresh} />
      {trip?.frozen && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--border-radius-sm)',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: 'var(--color-danger)',
            fontSize: 'var(--text-sm)',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            marginBottom: '14px',
          }}
        >
          <IconAlertCircle size={16} /> This trip is currently locked / frozen by Superadmin. Modifications are disabled.
        </div>
      )}

      {affectedExpenseIds.length > 1 && (
        <button
          type="button"
          className="glass-card expense-review-banner"
          onClick={() => onReviewAffected(affectedExpenseIds)}
        >
          <IconAlertCircle size={16} className="icon-sm" />
          <span className="expense-review-banner-text">
            {affectedExpenseIds.length} expenses need review after a member was removed
          </span>
          <span className="expense-review-banner-cta">Review them →</span>
        </button>
      )}

      {calmDesk ? (
        <div className="calm-money-slot" data-testid="calm-spend-figure">
          <p className="calm-money-figure amount-mono">{formatAmount(animatedTotalSpent, currencySymbol)}</p>
          <p className="calm-money-caption">Spent on this trip</p>
        </div>
      ) : null}

      {/* List / Timeline — compact under polish, full labels otherwise */}
      {isTimelineFeatureEnabled && activeTripExpenseCount > 0 && (
        <div
          className={`spend-view-toggle${visualPolish ? ' spend-view-toggle--compact' : ''}`}
          role="group"
          aria-label="Spend view"
          data-testid="spend-view-toggle"
        >
          <button
            type="button"
            className={`spend-view-toggle-btn${ledgerViewMode === 'list' ? ' is-active' : ''}`}
            onClick={() => handleSetLedgerViewMode('list')}
            aria-pressed={ledgerViewMode === 'list'}
          >
            {visualPolish ? 'List' : 'Ledger List'}
          </button>
          <button
            type="button"
            className={`spend-view-toggle-btn${ledgerViewMode === 'timeline' ? ' is-active' : ''}`}
            onClick={() => handleSetLedgerViewMode('timeline')}
            aria-pressed={ledgerViewMode === 'timeline'}
          >
            {visualPolish ? 'Timeline' : 'Travel Timeline'}
          </button>
        </div>
      )}

      {/* Search & Filters — Horizon polish: chip runway + icon search; else legacy chrome */}
      {activeTripExpenseCount > 0 && visualPolish ? (
        <div ref={filtersRef} className="expense-filters horizon-spend-chrome" data-testid="horizon-spend-chrome">
          <div className="horizon-spend-runway">
            <div className="filter-chips-track scroll-fade-mask" role="region" aria-label="Spend filters" data-no-tab-swipe="true">
              <button
                type="button"
                className={`filter-chip ${isAllActive && !filterCategory ? 'active' : ''}`}
                onClick={onClearFilters}
              >
                All · {activeTripExpenseCount}
              </button>
              {topCategoryChips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`filter-chip ${filterCategory === c.id ? 'active' : ''}`}
                  onClick={() => {
                    triggerHaptic('light');
                    setFilterCategory(filterCategory === c.id ? '' : c.id);
                  }}
                >
                  <CategoryIcon categoryId={c.id} fallbackEmoji={c.icon} size={13} />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
            <div className="horizon-spend-runway-actions">
              <button
                type="button"
                className={`expense-filters-btn${polishSearchOpen || localSearch ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setPolishSearchOpen((v) => !v);
                }}
                aria-label="Search expenses"
                aria-expanded={polishSearchOpen || Boolean(localSearch)}
              >
                <IconSearch size={16} className="icon-sm" />
              </button>
              <button
                type="button"
                className="expense-filters-btn"
                onClick={onOpenFilters}
                aria-label="Advanced filters"
                title="Filters"
              >
                <IconFilter size={16} className="icon-sm" />
                {hasActiveFilters && <span className="expense-filters-btn-badge" aria-hidden="true" />}
              </button>
            </div>
          </div>
          {(polishSearchOpen || localSearch) && (
            <div className="input-icon-wrap expense-search-wrap horizon-spend-search">
              <IconSearch size={16} className="icon-sm" />
              <input
                type="text"
                className="input-field expense-search-input"
                placeholder="Search expenses..."
                value={localSearch}
                autoFocus={polishSearchOpen}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
              {localSearch && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => {
                    setLocalSearch('');
                    setSearch('');
                  }}
                  aria-label="Clear search"
                >
                  <IconClose size={14} />
                </button>
              )}
            </div>
          )}
        </div>
      ) : activeTripExpenseCount > 0 ? (
        <div ref={filtersRef} className="expense-filters">
          <div className="expense-search-row">
            <div className="input-icon-wrap expense-search-wrap">
              <IconSearch size={16} className="icon-sm" />
              <input
                type="text"
                className="input-field expense-search-input"
                placeholder="Search expenses..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
              {localSearch && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => {
                    setLocalSearch('');
                    setSearch('');
                  }}
                  aria-label="Clear search"
                  title="Clear search"
                >
                  <IconClose size={14} />
                </button>
              )}
            </div>
            {onOpenSmartQuickAdd && isFeatureEnabled('enableVoiceInput') && (
              <button
                type="button"
                className="expense-filters-btn"
                onClick={() => {
                  triggerHaptic('medium');
                  onOpenSmartQuickAdd(true);
                }}
                aria-label="3-Second Voice Quick-Add expense"
                title="3-Second Voice Quick-Add expense"
                style={{
                  padding: '0 0.65rem',
                  color: 'var(--color-danger, #ef4444)',
                  borderColor: 'rgba(239, 68, 68, 0.35)',
                  background: 'rgba(239, 68, 68, 0.08)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 'var(--space-1)',
                  fontWeight: 600,
                }}
              >
                <IconMic size={14} />
                <span>Voice</span>
              </button>
            )}
            <button
              type="button"
              className="expense-filters-btn"
              onClick={onOpenFilters}
              aria-label="Advanced filters"
              title="Advanced filters"
            >
              <IconFilter size={16} className="icon-sm" />
              Filters
              {hasActiveFilters && <span className="expense-filters-btn-badge" aria-hidden="true" />}
            </button>
          </div>

          <button
            type="button"
            className="expense-chrome-toggle"
            onClick={() => {
              triggerHaptic('light');
              setShowChrome((v) => !v);
            }}
            aria-expanded={chromeExpanded}
          >
            <span className="expense-chrome-toggle-label">
              <IconChevronRight
                size={13}
                className="icon-sm"
                style={{ transition: 'transform 0.2s ease', transform: chromeExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
              />
              {chromeExpanded ? 'Hide more filters' : 'More filters'}
              {hasActiveFilters && <span className="expense-filters-btn-badge" aria-hidden="true" style={{ position: 'static' }} />}
            </span>
            <span className="expense-chrome-toggle-total money">{formatAmount(animatedTotalSpent, currencySymbol)}</span>
          </button>

          {chromeExpanded && (
            <>
              <div className="expense-stat-strip">
                <div className="expense-stat">
                  <span className="expense-stat-label">Total spent</span>
                  <span className="expense-stat-value money">{formatAmount(animatedTotalSpent, currencySymbol)}</span>
                </div>
                <div className="expense-stat">
                  <span className="expense-stat-label">Daily average</span>
                  <span className="expense-stat-value money">{formatAmount(animatedAverageCost, currencySymbol)}</span>
                </div>
                {topCategoryName && (
                  <div className="expense-stat">
                    <span className="expense-stat-label">Top category</span>
                    <span className="expense-stat-value">{topCategoryName}{typeof topCategoryPercentage === 'number' ? ` · ${Math.round(topCategoryPercentage)}%` : ''}</span>
                  </div>
                )}
              </div>

              <div className="filter-chips-collapse expanded scroll-fade-mask" data-no-tab-swipe="true">
                <div className="filter-chips-track" role="region" aria-label="Quick filters" data-no-tab-swipe="true">
                  <button
                    type="button"
                    className={`filter-chip ${isAllActive ? 'active' : ''}`}
                    onClick={onClearFilters}
                  >
                    All
                  </button>
                  {onCloneLastExpense && (
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => {
                        triggerHaptic('light');
                        onCloneLastExpense();
                      }}
                    >
                      Copy last
                    </button>
                  )}
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`filter-chip ${filterCategory === c.id ? 'active' : ''}`}
                      onClick={() => {
                        triggerHaptic('light');
                        setFilterCategory(filterCategory === c.id ? '' : c.id);
                      }}
                    >
                      <CategoryIcon categoryId={c.id} fallbackEmoji={c.icon} size={13} />
                      <span>{c.name}</span>
                    </button>
                  ))}

                  {activeTripMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`filter-chip ${filterMember === m.id ? 'active' : ''}`}
                      onClick={() => {
                        triggerHaptic('light');
                        setFilterMember(filterMember === m.id ? '' : m.id);
                      }}
                    >
                      <ExpenseAvatar member={m} size={15} />
                      <span>{m.name}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    className={`filter-chip ${filterDateFrom || filterDateTo ? 'active' : ''}`}
                    onClick={() => {
                      triggerHaptic('light');
                      setShowDateFilter(!showDateFilter);
                    }}
                  >
                    <IconCalendar size={13} />
                    <span>Dates</span>
                  </button>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="filter-chip filter-chip-clear"
                      onClick={onClearFilters}
                    >
                      Clear all
                    </button>
                  )}
                </div>
              </div>

              {showDateFilter && (
                <div className="date-filter-panel glass-card" style={{ marginTop: 'var(--space-2)', padding: '10px' }}>
                  <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                    <input
                      type="date"
                      className="input-field"
                      value={filterDateFrom}
                      onChange={(e) => setFilterDateFrom(e.target.value)}
                      style={{ fontSize: 'var(--text-sm)', padding: '6px' }}
                    />
                    <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>to</span>
                    <input
                      type="date"
                      className="input-field"
                      value={filterDateTo}
                      onChange={(e) => setFilterDateTo(e.target.value)}
                      style={{ fontSize: 'var(--text-sm)', padding: '6px' }}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : null}

      {/* Imminent Boarding / Travel / Stay Dynamic Capsule */}
      {trip &&
        isFeatureEnabled('enableNextUpCapsule', { tripId: trip.id }) &&
        isFeatureEnabled('enableTravelPasses', { tripId: trip.id }) &&
        (trip.passes?.length ?? 0) > 0 && (
          <NextUpTravelCapsule
            trip={trip}
            passes={trip.passes}
          />
        )}

      {/* Always-Accessible Quick-Filter Chip Bar (non-polish; polish uses Horizon runway) */}
      {!visualPolish && (
        <div
          className="filter-chips-track scroll-fade-mask"
          data-no-tab-swipe="true"
          style={{
            display: 'flex',
            gap: '6px',
            overflowX: 'auto',
            padding: 'var(--space-1) 2px 10px 2px',
            scrollbarWidth: 'none',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          <button
            type="button"
            className={`filter-chip ${isAllActive ? 'active' : ''}`}
            onClick={onClearFilters}
            style={{ flexShrink: 0 }}
          >
            All ({activeTripExpenseCount})
          </button>
          {myMemberId && (
            <>
              <button
                type="button"
                className={`filter-chip ${filterRelation === 'involvesMe' ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setFilterRelation?.(filterRelation === 'involvesMe' ? '' : 'involvesMe');
                }}
                style={{ flexShrink: 0 }}
              >
                My Expenses
              </button>
              <button
                type="button"
                className={`filter-chip ${filterRelation === 'paidByMe' ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setFilterRelation?.(filterRelation === 'paidByMe' ? '' : 'paidByMe');
                }}
                style={{ flexShrink: 0 }}
              >
                Paid by Me
              </button>
            </>
          )}
          {activeTripExpenses.some((e) => e.excludeFromTotals) && (
            <button
              type="button"
              className={`filter-chip ${filterExcludedOnly ? 'active' : ''}`}
              onClick={() => {
                triggerHaptic('light');
                setFilterExcludedOnly?.(!filterExcludedOnly);
              }}
              style={{ flexShrink: 0 }}
              title="Expenses excluded from trip calculations"
            >
              Excluded ({activeTripExpenses.filter((e) => e.excludeFromTotals).length})
            </button>
          )}
          {activeTripExpenses.some((e) => e.approvalStatus === 'pending_approval') && (
            <button
              type="button"
              className="filter-chip"
              onClick={() => {
                triggerHaptic('light');
                setSearch('pending_approval');
              }}
              style={{
                flexShrink: 0,
                borderColor: 'rgba(245, 158, 11, 0.4)',
                color: 'var(--color-warning-text)',
                background: 'rgba(245, 158, 11, 0.08)',
              }}
            >
              Pending ⏳
            </button>
          )}
          {/* Categories / amount filters live under Stats & quick filters to keep this row lean. */}
          {hasActiveFilters && (
            <button
              type="button"
              className="filter-chip filter-chip-clear"
              onClick={onClearFilters}
              style={{ flexShrink: 0 }}
            >
              Reset
            </button>
          )}
        </div>
      )}

      {isTimelineFeatureEnabled && effectiveLedgerMode === 'timeline' ? (
        <>
          <VisualTravelTimeline
            trip={trip}
            members={members}
            categories={categories}
            expenses={filteredExpenses}
            passes={trip?.passes || []}
            itinerary={trip?.itinerary || []}
            currencySymbol={currencySymbol}
            myMemberId={myMemberId}
            isAdmin={isAdmin}
            userId={userId}
            onReviewExpense={onReview}
            onEditExpense={onEdit}
            onDeleteExpense={onDelete}
            onAddExpenseForDate={(date, tpl) => onAddExpense?.({ date, ...tpl })}
            getCatColor={getCatColor}
            onBulkExpandChange={setWhoOwesOpen}
            showInlineSettlements={!showWhoOwes}
          />
          {showWhoOwes && trip && (
            <div className="spend-who-owes-slot spend-who-owes-slot--timeline">
              <SpendWhoOwesSection
                trip={trip}
                members={members}
                groups={tripGroups}
                filteredExpenses={filteredExpenses}
                currencySymbol={currencySymbol}
                hasActiveFilters={Boolean(hasActiveFilters || search.trim())}
                open={whoOwesOpen}
                onOpenChange={setWhoOwesOpen}
                layout="timeline"
                onReviewExpense={onReview}
              />
            </div>
          )}
        </>
      ) : (
        <>
          {/* Clean Transaction Feed with Date Dividers or Quick Starters */}
          {filteredExpenses.length === 0 && isLoadingExpenses ? (
        <PulseLoader label="Loading expenses…" />
      ) : filteredExpenses.length === 0 ? (
        hasActiveFilters ? (
          <div className={visualPolish ? 'horizon-spend-empty-filter' : 'glass-card ledger-empty'} style={visualPolish ? undefined : { borderStyle: 'dashed' }}>
            {visualPolish ? (
              <>
                <p>Nothing matches those filters.</p>
                <button type="button" className="secondary-btn" onClick={onClearFilters}>
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <div className="ledger-rule" />
                <div className="ledger-rule" />
                <div className="ledger-empty-prompt">
                  <span className="ledger-pencil" aria-hidden="true">
                    <IconEdit size={14} className="icon-sm" />
                  </span>
                  <p>Nothing matches those filters — try clearing them.</p>
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ marginTop: 'var(--space-2)', padding: '6px 14px', fontSize: 'var(--text-sm)' }}
                    onClick={onClearFilters}
                  >
                    Clear all filters
                  </button>
                </div>
                <div className="ledger-rule" />
                <div className="ledger-rule" />
              </>
            )}
          </div>
        ) : visualPolish ? (
          <div className="horizon-empty-home horizon-spend-empty" data-testid="horizon-spend-empty">
            <div className="horizon-empty-tile" aria-hidden="true">
              <span className="horizon-empty-tile-icon">
                <IconEdit size={28} />
              </span>
            </div>
            <h2 className="horizon-empty-title">{calmDesk ? 'Nothing logged yet' : 'No expenses yet'}</h2>
            <p className="horizon-empty-body">
              {calmDesk ? 'Add a shared cost to start the balance.' : 'Add the first expense to start splitting costs.'}
            </p>
            <button type="button" className="horizon-empty-primary" onClick={() => onAddExpense?.()}>
              Add expense
            </button>
            {onOpenSmartQuickAdd ? (
              <button type="button" className="horizon-empty-secondary" onClick={() => onOpenSmartQuickAdd(false)}>
                Quick / Voice Add
              </button>
            ) : null}
          </div>
        ) : (
          <div className="empty-spend-accelerator" style={{
            margin: 'var(--space-5) auto',
            maxWidth: '440px',
            padding: 'var(--space-5) 20px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--border-radius-lg)',
            textAlign: 'center',
            boxShadow: 'var(--shadow-sm)'
          }}>
            <div style={{
              width: '48px',
              height: '48px',
              margin: '0 auto 14px',
              borderRadius: '50%',
              background: 'var(--sun-soft, rgba(217, 119, 6, 0.12))',
              color: 'var(--primary-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 'var(--text-xl)'
            }}>
              <IconEdit size={22} className="icon-sm" />
            </div>
            <h4 style={{ margin: '0 0 6px', fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>
              No expenses yet
            </h4>
            <p style={{ margin: '0 0 18px', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Add the first expense to start splitting costs across the group.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', justifyContent: 'center' }}>
              <button
                type="button"
                className="primary-btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: 'var(--space-2) var(--space-4)', fontSize: 'var(--text-sm)' }}
                onClick={() => onAddExpense?.()}
              >
                <span>Add expense</span>
              </button>
              {onOpenSmartQuickAdd && (
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: 'var(--space-2) 14px', fontSize: 'var(--text-sm)' }}
                  onClick={() => onOpenSmartQuickAdd(false)}
                >
                  <IconMic size={14} className="icon-sm" />
                  <span>Quick / Voice Add</span>
                </button>
              )}
            </div>
          </div>
        )
      ) : (
        <>
          {(dayGroups.length > 0 || settlementGroups.length > 0) && (
            <div className="spend-day-toolbar">
              <span className="u-hint">
                {dayGroups.length > 0
                  ? `${dayGroups.length} ${dayGroups.length === 1 ? 'day' : 'days'}${avgDailySpend > 0 ? ` · Avg ${formatAmount(avgDailySpend, currencySymbol)}/day` : ''}`
                  : 'Settlements'}
              </span>
              <button
                type="button"
                className={`spend-expand-all-btn${allDaysExpanded ? ' is-expanded' : ''}`}
                onClick={toggleAllDays}
                aria-label={allDaysExpanded ? 'Collapse all transactions' : 'Expand all transactions'}
                title={allDaysExpanded ? 'Collapse all transactions' : 'Expand all transactions'}
                data-testid="spend-expand-collapse-all"
              >
                <IconChevronRight
                  size={12}
                  className="icon-sm"
                  style={{ transition: 'transform 0.2s ease', transform: allDaysExpanded ? 'rotate(-90deg)' : 'rotate(90deg)' }}
                />
                <span>{allDaysExpanded ? 'Collapse all' : 'Expand all'}</span>
              </button>
            </div>
          )}
          {(() => {
            const running = calmDesk ? cumulativeByDate(filteredActualExpenses) : {};
            return dayGroups.map((group, groupIdx) => {
              return renderDayGroupCard(group, groupIdx, {
                showBurn: true,
                cumulativeThroughDay: running[group.date],
              });
            });
          })()}

          {/* When Who-owes is on, it is the single Settlements surface — skip duplicate day cards. */}
          {!showWhoOwes && settlementGroups.length > 0 && (
            <>
              <div className="spend-day-toolbar spend-day-toolbar--settlements">
                <span className="spend-section-label">
                  Settlements · {settlementsDisplayed.length}
                </span>
                <span className="u-hint">
                  {formatAmount(settlementsDisplayed.reduce((sum, e) => sum + e.amount, 0), currencySymbol)} settled
                </span>
              </div>
              {settlementGroups.map((group, groupIdx) =>
                renderDayGroupCard(group, groupIdx, { collapseKeyPrefix: 'settlement:', amountSuffix: 'settled' })
              )}
              {isFeatureEnabled('enableSettlementHistory', { tripId: trip?.id }) && (
                <SettlementHistorySection
                  settlementExpenses={settlementsDisplayed}
                  members={members}
                  currencySymbol={currencySymbol}
                />
              )}
            </>
          )}

          {showWhoOwes && trip && (
            <SpendWhoOwesSection
              trip={trip}
              members={members}
              groups={tripGroups}
              filteredExpenses={filteredExpenses}
              currencySymbol={currencySymbol}
              hasActiveFilters={Boolean(hasActiveFilters || search.trim())}
              open={whoOwesOpen}
              onOpenChange={setWhoOwesOpen}
              layout="list"
              onReviewExpense={onReview}
            />
          )}
        </>
      )}

          {filteredActualExpenses.length > visibleCount && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-4)' }}>
              <button
                type="button"
                className="secondary-btn"
                style={{ width: '100%', padding: 'var(--space-3)' }}
                onClick={() => setVisibleCount((prev) => prev + 50)}
              >
                Load More (showing {visibleCount} of {filteredActualExpenses.length})
              </button>
            </div>
          )}
        </>
      )}

    </div>
  );
}
