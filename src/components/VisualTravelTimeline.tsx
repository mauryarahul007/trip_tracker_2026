import { useMemo, useState, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { Category, Expense, Member, TravelPass, Trip, ItineraryItem } from '../types';
import {
  IconPlus,
  IconMapPin,
  IconCamera,
  IconFlag,
  IconChevronRight,
  IconCalendar,
  IconCatTravel,
  IconCatStay,
} from './Icons';
import { CategoryIcon } from './CategoryIcon';
import { getCurrencySymbol, formatAmount } from '../utils/currency';
import { isSettlementExpense } from '../utils/settlement';
import { triggerHaptic } from '../utils/haptics';
import { initial } from '../utils/initials';
import { avatarColorForName } from '../utils/avatarColor';
import {
  buildItineraryTimeline,
  formatTimeDisplay,
  getDirectionsUrl,
} from '../utils/itineraryTimeline';
import { isItineraryEligible, itinerarySyncMessage } from '../utils/itineraryFromExpenses';
import { useTripStore } from '../store/tripStore';
import { ItineraryActivityModal } from './ItineraryActivityModal';

export type VisualTravelTimelineProps = {
  trip: Trip | undefined;
  members: Record<string, Member>;
  categories: Category[];
  expenses: Expense[];
  passes?: TravelPass[];
  itinerary?: ItineraryItem[];
  currencySymbol?: string;
  myMemberId: string | null;
  isAdmin: boolean;
  userId: string | null;
  onReviewExpense: (expense: Expense) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onAddExpenseForDate?: (date: string, template?: { title?: string; category?: string }) => void;
  onOpenPassDetails?: (pass: TravelPass) => void;
  getCatColor: (id: string, idx: number) => string;
  /** Fires when Expand/Collapse all toggles days. */
  onBulkExpandChange?: (allExpanded: boolean) => void;
  /**
   * When false (default), settlement payments are owned by SpendWhoOwesSection —
   * do not render a second Settlements block on the timeline.
   */
  showInlineSettlements?: boolean;
};

function MemberAvatarBadge({
  member,
  size = 20,
}: {
  member: Member | undefined;
  size?: number;
}) {
  const label = member?.name || 'Traveler';
  const style: CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    flexShrink: 0,
    border: '1.5px solid var(--bg-surface)',
    objectFit: 'cover',
  };

  if (member?.avatarUrl) {
    return (
      <img
        src={member.avatarUrl}
        alt={label}
        title={label}
        referrerPolicy="no-referrer"
        loading="lazy"
        width={size}
        height={size}
        style={style}
      />
    );
  }

  return (
    <div
      title={label}
      style={{
        ...style,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: member ? avatarColorForName(label) : 'var(--text-muted)',
        color: '#FFFDF6',
        fontFamily: 'var(--font-family-title)',
        fontWeight: 700,
        fontSize: Math.round(size * 0.44),
      }}
    >
      {initial(label)}
    </div>
  );
}

const CATEGORY_EMOJIS: Record<string, string> = {
  activity: '🎟️',
  food: '🍝',
  sightseeing: '🏛️',
  transport: '🚕',
  lodging: '🏨',
  other: '✨',
};

export function VisualTravelTimeline({
  trip,
  members,
  categories,
  expenses,
  passes = [],
  itinerary,
  currencySymbol,
  myMemberId,
  onReviewExpense,
  onAddExpenseForDate,
  onOpenPassDetails,
  getCatColor,
  onBulkExpandChange,
  showInlineSettlements = false,
}: VisualTravelTimelineProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'activities' | 'expenses' | 'passes'>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [activityModalState, setActivityModalState] = useState<{
    isOpen: boolean;
    date?: string;
    item?: ItineraryItem | null;
  }>({ isOpen: false });
  /** undefined = use default (first 3 days open); true = collapsed; false = expanded */
  const [collapseOverrides, setCollapseOverrides] = useState<Record<string, boolean>>({});

  const dayRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const symbol = currencySymbol || getCurrencySymbol(trip?.baseCurrency || '');

  // Filter out soft-deleted expenses
  const actualExpenses = useMemo(
    () => expenses.filter((e) => !e.deletedAt && !isSettlementExpense(e)),
    [expenses]
  );
  const settlementExpenses = useMemo(
    () =>
      showInlineSettlements
        ? expenses.filter((e) => !e.deletedAt && isSettlementExpense(e))
        : [],
    [expenses, showInlineSettlements],
  );
  const [settlementsCollapsed, setSettlementsCollapsed] = useState(true);

  const addItineraryItem = useTripStore((s) => s.addItineraryItem);
  const updateItineraryItem = useTripStore((s) => s.updateItineraryItem);
  const deleteItineraryItem = useTripStore((s) => s.deleteItineraryItem);
  const toggleItineraryItem = useTripStore((s) => s.toggleItineraryItem);
  const syncFromExpenses = useTripStore((s) => s.syncItineraryFromExpenses);
  const [syncMessage, setSyncMessage] = useState('');

  const activeActivities = useMemo(() => {
    return itinerary || trip?.itinerary || [];
  }, [itinerary, trip?.itinerary]);

  const hasLinkedStops = activeActivities.some((a) => a.linkedExpenseId);
  const canSync = Boolean(trip?.id) && (hasLinkedStops || actualExpenses.some(isItineraryEligible));
  const expenseById = useMemo(() => new Map(actualExpenses.map((e) => [e.id, e])), [actualExpenses]);
  const handleSync = async () => {
    if (!trip?.id) return;
    triggerHaptic('light');
    setSyncMessage(itinerarySyncMessage(await syncFromExpenses(trip.id)));
  };

  // Build unified Day-by-Day timeline
  const dayGroups = useMemo(() => {
    return buildItineraryTimeline({
      tripStartDate: trip?.startDate,
      tripEndDate: trip?.endDate,
      activities: activeActivities,
      passes,
      expenses: actualExpenses,
      sortOrder,
    });
  }, [trip?.startDate, trip?.endDate, activeActivities, passes, actualExpenses, sortOrder]);

  // Overall Timeline Spend Average
  const avgDailySpend = useMemo(() => {
    const nonZeroDays = dayGroups.filter((g) => g.totalSpend > 0);
    if (nonZeroDays.length === 0) return 0;
    const sum = nonZeroDays.reduce((acc, g) => acc + g.totalSpend, 0);
    return sum / nonZeroDays.length;
  }, [dayGroups]);

  const scrollToDay = (date: string) => {
    triggerHaptic('light');
    const el = dayRefs.current[date];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSaveActivity = async (
    data: Omit<ItineraryItem, 'id' | 'createdAt' | 'updatedAt' | 'tripId'>
  ) => {
    if (!trip?.id) return;
    if (activityModalState.item) {
      await updateItineraryItem(trip.id, activityModalState.item.id, data);
    } else {
      await addItineraryItem(trip.id, data);
    }
  };

  const handleDeleteActivity = async () => {
    if (!trip?.id || !activityModalState.item) return;
    await deleteItineraryItem(trip.id, activityModalState.item.id);
  };

  const DEFAULT_EXPANDED_DAYS = 3;
  const isDayCollapsed = (date: string, groupIndex: number) =>
    collapseOverrides[date] ?? groupIndex >= DEFAULT_EXPANDED_DAYS;
  // Button label = day cards only. Settlements follow as a side effect so a
  // collapsed settlements block does not force a no-op first Expand click.
  const allDaysExpanded =
    dayGroups.length > 0 && dayGroups.every((g, idx) => !isDayCollapsed(g.date, idx));
  const toggleDay = (date: string, groupIndex: number) => {
    triggerHaptic('light');
    const currentlyCollapsed = isDayCollapsed(date, groupIndex);
    setCollapseOverrides((prev) => ({ ...prev, [date]: !currentlyCollapsed }));
  };
  const toggleAllDays = () => {
    triggerHaptic('light');
    const nextCollapsed = allDaysExpanded;
    setCollapseOverrides(() => {
      const next: Record<string, boolean> = {};
      dayGroups.forEach((g) => {
        next[g.date] = nextCollapsed;
      });
      return next;
    });
    if (settlementExpenses.length > 0) setSettlementsCollapsed(nextCollapsed);
    onBulkExpandChange?.(!nextCollapsed);
  };

  return (
    <div className="vtt-container" data-testid="visual-travel-timeline">
      {/* Timeline Controls Header */}
      <div className="vtt-header-controls">
        {/* Scrubber pills for rapid day jumping */}
        {dayGroups.length > 1 && (
          <div className="vtt-day-scrubber" role="navigation" aria-label="Timeline days">
            {dayGroups.map((group) => {
              const label = group.dayNumber ? `Day ${group.dayNumber}` : group.date.slice(5);
              const hasActivity = group.items.length > 0;
              return (
                <button
                  key={group.date}
                  type="button"
                  className={`vtt-scrubber-pill${hasActivity ? ' has-activity' : ''}`}
                  onClick={() => scrollToDay(group.date)}
                  title={`${label} · ${group.dateLabel} (${formatAmount(group.totalSpend, symbol)})`}
                >
                  <span className="vtt-scrubber-label">{label}</span>
                  {group.totalSpend > 0 && <span className="vtt-scrubber-dot" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Filter bar & Sort toggle */}
        <div className="vtt-action-row">
          <div className="vtt-filter-group" role="tablist" aria-label="Timeline filters">
            <button
              type="button"
              className={`vtt-filter-pill${filterKind === 'all' ? ' active' : ''}`}
              onClick={() => {
                triggerHaptic('light');
                setFilterKind('all');
              }}
            >
              All Events ({actualExpenses.length + passes.length + activeActivities.length})
            </button>
            {activeActivities.length > 0 && (
              <button
                type="button"
                className={`vtt-filter-pill${filterKind === 'activities' ? ' active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setFilterKind('activities');
                }}
              >
                Activities ({activeActivities.length})
              </button>
            )}
            <button
              type="button"
              className={`vtt-filter-pill${filterKind === 'expenses' ? ' active' : ''}`}
              onClick={() => {
                triggerHaptic('light');
                setFilterKind('expenses');
              }}
            >
              Bills Only ({actualExpenses.length})
            </button>
            {passes.length > 0 && (
              <button
                type="button"
                className={`vtt-filter-pill${filterKind === 'passes' ? ' active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setFilterKind('passes');
                }}
              >
                Passes ({passes.length})
              </button>
            )}
          </div>

          <button
            type="button"
            className="vtt-sort-btn"
            onClick={() => {
              triggerHaptic('light');
              setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
            }}
            title="Toggle chronological vs reverse order"
          >
            <span>{sortOrder === 'asc' ? 'Day 1 → End' : 'Latest First'}</span>
          </button>

          {canSync && (
            <button type="button" className="vtt-sort-btn" data-testid="itinerary-sync" onClick={() => void handleSync()}>
              <span>{hasLinkedStops ? 'Refresh from expenses' : 'Build from expenses'}</span>
            </button>
          )}

          {dayGroups.length > 0 && (
            <button
              type="button"
              className={`spend-expand-all-btn vtt-expand-all-btn${allDaysExpanded ? ' is-expanded' : ''}`}
              onClick={toggleAllDays}
              aria-label={allDaysExpanded ? 'Collapse all days' : 'Expand all days'}
              title={allDaysExpanded ? 'Collapse all days' : 'Expand all days'}
              data-testid="spend-expand-collapse-all"
            >
              <IconChevronRight
                size={12}
                className="icon-sm"
                style={{
                  transition: 'transform 0.2s ease',
                  transform: allDaysExpanded ? 'rotate(-90deg)' : 'rotate(90deg)',
                }}
              />
              <span>{allDaysExpanded ? 'Collapse all' : 'Expand all'}</span>
            </button>
          )}
        </div>
      </div>

      {syncMessage && (
        <p className="vtt-sync-message" role="status" data-testid="itinerary-sync-message">
          {syncMessage}
        </p>
      )}

      {/* Main Spine Timeline Feed */}
      <div className="vtt-spine-track">
        {dayGroups.length === 0 ? (
          <div className="glass-card vtt-empty-state">
            <IconCalendar size={28} className="vtt-empty-icon" />
            <p className="vtt-empty-text">No itinerary or expenses logged for this trip yet.</p>
          </div>
        ) : (
          dayGroups.map((group, groupIdx) => {
            const isHighBurn =
              avgDailySpend > 0 &&
              group.totalSpend > avgDailySpend * 1.5 &&
              group.expenses.length > 1;

            // A stop built from a bill stands in for it, so the day does not list the same spend twice.
            const linkedIds = new Set(group.activities.map((a) => a.linkedExpenseId));
            const visibleItems = group.items.filter((item) => {
              if (filterKind === 'all' && item.kind === 'expense' && linkedIds.has(item.id)) return false;
              if (filterKind === 'activities') return item.kind === 'activity';
              if (filterKind === 'expenses') return item.kind === 'expense';
              if (filterKind === 'passes') return item.kind === 'pass';
              return true;
            });

            const collapsed = isDayCollapsed(group.date, groupIdx);
            const previewTitles = visibleItems
              .map((item) => {
                if (item.kind === 'expense') return item.data.title;
                if (item.kind === 'activity') return item.data.title;
                if (item.kind === 'pass') return item.data.title || item.data.provider || 'Pass';
                return '';
              })
              .filter(Boolean);
            const previewShown = previewTitles.slice(0, 2);
            const previewMore = previewTitles.length - previewShown.length;
            const billCount = filterKind === 'all' || filterKind === 'expenses' ? group.expenses.length : 0;
            const dayLabel = group.dayNumber ? `Day ${group.dayNumber}` : 'Travel Day';

            return (
              <div
                key={group.date}
                ref={(el) => {
                  dayRefs.current[group.date] = el;
                }}
                className={`vtt-day-section${collapsed ? ' is-collapsed' : ''}`}
              >
                {collapsed ? (
                  <button
                    type="button"
                    className="vtt-collapsed-day"
                    onClick={() => toggleDay(group.date, groupIdx)}
                    aria-expanded={false}
                    data-testid={`vtt-day-collapsed-${group.date}`}
                  >
                    <span className="vtt-collapsed-badge" aria-hidden="true">
                      {group.dayNumber ? `D${group.dayNumber}` : `#${groupIdx + 1}`}
                    </span>
                    <span className="vtt-collapsed-copy">
                      <span className="vtt-collapsed-title">
                        {dayLabel}
                        <span className="vtt-collapsed-date"> · {group.dateLabel}</span>
                      </span>
                      <span className="vtt-collapsed-preview">
                        {previewShown.length > 0
                          ? `${previewShown.join(' · ')}${previewMore > 0 ? ` · +${previewMore} more` : ''}`
                          : 'No items — tap to open'}
                        {visibleItems.some(
                          (i) =>
                            i.kind === 'expense' &&
                            (i.data.receiptImage || i.data.receiptPath),
                        )
                          ? ' · 📷'
                          : ''}
                      </span>
                    </span>
                    <span className="vtt-collapsed-meta">
                      <span className="vtt-collapsed-count">
                        {billCount > 0
                          ? `${billCount} bill${billCount === 1 ? '' : 's'}`
                          : `${visibleItems.length} item${visibleItems.length === 1 ? '' : 's'}`}
                      </span>
                      {group.totalSpend > 0 ? (
                        <span className="vtt-collapsed-amt amount-mono">
                          {formatAmount(group.totalSpend, symbol)}
                        </span>
                      ) : null}
                      {isHighBurn ? <span className="vtt-collapsed-burn">High</span> : null}
                    </span>
                    <IconChevronRight size={14} className="vtt-collapsed-chevron" aria-hidden="true" />
                  </button>
                ) : (
                <div className="vtt-day-node">
                  <button
                    type="button"
                    className="vtt-day-toggle"
                    onClick={() => toggleDay(group.date, groupIdx)}
                    aria-expanded
                    aria-label={`Collapse ${group.dateLabel}`}
                    title="Collapse day"
                  >
                    <IconChevronRight
                      size={14}
                      className="vtt-day-toggle-chevron"
                      style={{ transform: 'rotate(90deg)' }}
                    />
                  </button>
                  <div className="vtt-node-badge">
                    <span className="vtt-node-day">
                      {group.dayNumber ? `D${group.dayNumber}` : `#${groupIdx + 1}`}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="vtt-day-info vtt-day-info-btn"
                    onClick={() => toggleDay(group.date, groupIdx)}
                    aria-expanded
                  >
                    <div className="vtt-day-title-row">
                      <h3 className="vtt-day-title">
                        {dayLabel}
                        <span className="vtt-day-date"> · {group.dateLabel}</span>
                        {trip?.startDate && group.date < trip.startDate ? <span className="vtt-day-tag">Pre</span> : null}
                        {trip?.endDate && group.date > trip.endDate ? <span className="vtt-day-tag">Post</span> : null}
                      </h3>
                      {group.totalSpend > 0 && (
                        <div className="vtt-day-spend-wrap">
                          <span className="vtt-day-spend-pill money">
                            {formatAmount(group.totalSpend, symbol)}
                          </span>
                          {isHighBurn && (
                            <span
                              className="vtt-burn-pill"
                              title="Spending was >50% above daily average"
                            >
                              High
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="vtt-day-actions">
                    <button
                      type="button"
                      className="vtt-add-bill-btn vtt-add-bill-btn--activity"
                      onClick={() => {
                        triggerHaptic('medium');
                        setActivityModalState({ isOpen: true, date: group.date, item: null });
                      }}
                      title={`Add activity for ${group.dateLabel}`}
                      aria-label={`Add activity for ${group.dateLabel}`}
                    >
                      <IconPlus size={13} />
                      <span className="vtt-add-bill-label">Activity</span>
                    </button>

                    {onAddExpenseForDate && (
                      <button
                        type="button"
                        className="vtt-add-bill-btn"
                        onClick={() => {
                          triggerHaptic('medium');
                          onAddExpenseForDate(group.date);
                        }}
                        title={`Add expense for ${group.dateLabel}`}
                        aria-label={`Add expense for ${group.dateLabel}`}
                      >
                        <IconPlus size={13} />
                        <span className="vtt-add-bill-label">Bill</span>
                      </button>
                    )}
                  </div>
                </div>
                )}

                {/* Day Content Track */}
                {!collapsed && <div className="vtt-day-items">
                  {visibleItems.length === 0 ? (
                    <div className="vtt-empty-day-stub">
                      <span>No {filterKind === 'all' ? 'events' : filterKind} scheduled for this day</span>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                        <button
                          type="button"
                          className="vtt-empty-add-btn"
                          onClick={() => {
                            triggerHaptic('light');
                            setActivityModalState({ isOpen: true, date: group.date, item: null });
                          }}
                        >
                          + Add Activity
                        </button>
                        {onAddExpenseForDate && (
                          <button
                            type="button"
                            className="vtt-empty-add-btn"
                            onClick={() => {
                              triggerHaptic('light');
                              onAddExpenseForDate(group.date);
                            }}
                          >
                            + Log Bill
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    visibleItems.map((item) => {
                      // Activity Item Card
                      if (item.kind === 'activity') {
                        const act = item.data;
                        const emoji = CATEGORY_EMOJIS[act.category || 'activity'] || '🎟️';
                        const bill = act.linkedExpenseId ? expenseById.get(act.linkedExpenseId) : undefined;

                        return (
                          <div
                            key={`act-${act.id}`}
                            className={`vtt-item-card vtt-activity-card${act.completed ? ' completed' : ''}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              triggerHaptic('light');
                              setActivityModalState({ isOpen: true, date: act.date, item: act });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setActivityModalState({ isOpen: true, date: act.date, item: act });
                              }
                            }}
                          >
                            <div className="vtt-item-left" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={!!act.completed}
                                onChange={async () => {
                                  triggerHaptic('light');
                                  if (trip?.id) {
                                    await toggleItineraryItem(trip.id, act.id);
                                  }
                                }}
                                className="vtt-activity-checkbox"
                                title={act.completed ? 'Mark as pending' : 'Mark as completed'}
                              />
                            </div>

                            <div className="vtt-item-body">
                              <div className="vtt-item-headline">
                                <span style={{ fontSize: '15px' }}>{emoji}</span>
                                <h4 className="vtt-item-title">{act.title}</h4>
                                {act.time && (
                                  <span className="vtt-meta-pill font-mono">
                                    {formatTimeDisplay(act.time)}
                                  </span>
                                )}
                              </div>

                              <div className="vtt-item-subline" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                {act.location && (
                                  <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <IconMapPin size={12} style={{ color: 'var(--text-muted)' }} />
                                    {act.location}
                                  </span>
                                )}
                                {act.notes && (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                                    {act.notes}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="vtt-item-right" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                              {act.location && (
                                <a
                                  href={getDirectionsUrl(act.location)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="vtt-action-btn-pill"
                                  title="Open in Google Maps"
                                >
                                  <IconMapPin size={11} /> Directions
                                </a>
                              )}
                              {bill && (
                                <button
                                  type="button"
                                  className="vtt-action-btn-pill money"
                                  data-testid="itinerary-linked-bill"
                                  onClick={() => onReviewExpense(bill)}
                                  title="Open the expense"
                                >
                                  {formatAmount(bill.amount, symbol)}
                                </button>
                              )}
                              {onAddExpenseForDate && !bill && (
                                <button
                                  type="button"
                                  className="vtt-action-btn-pill"
                                  onClick={() => {
                                    triggerHaptic('medium');
                                    onAddExpenseForDate(act.date, {
                                      title: act.title,
                                      category: act.category === 'food' ? 'Food & Drinks' : undefined,
                                    });
                                  }}
                                  title="Log an expense for this activity"
                                >
                                  + Bill
                                </button>
                              )}
                              <span className="vtt-card-action-hint" style={{ marginLeft: '4px' }}>
                                Edit <IconChevronRight size={12} />
                              </span>
                            </div>
                          </div>
                        );
                      }

                      // Pass Item Card
                      if (item.kind === 'pass') {
                        const pass = item.data;
                        const isFlight = pass.type === 'flight';
                        const isStay = pass.type === 'stay';
                        const isTrain = pass.type === 'train';

                        return (
                          <div
                            key={`pass-${pass.id}`}
                            className="vtt-item-card vtt-pass-card"
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              triggerHaptic('light');
                              onOpenPassDetails?.(pass);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onOpenPassDetails?.(pass);
                              }
                            }}
                          >
                            <div className="vtt-item-left">
                              <div className={`vtt-pass-icon-badge ${pass.type}`}>
                                {isFlight ? (
                                  <span style={{ fontSize: '15px' }}>✈️</span>
                                ) : isStay ? (
                                  <IconCatStay size={15} />
                                ) : isTrain ? (
                                  <span style={{ fontSize: '15px' }}>🚆</span>
                                ) : (
                                  <IconCatTravel size={15} />
                                )}
                              </div>
                            </div>

                            <div className="vtt-item-body">
                              <div className="vtt-item-headline">
                                <span className="vtt-pass-type-badge">{pass.type.toUpperCase()}</span>
                                <h4 className="vtt-item-title">{pass.title}</h4>
                                {pass.referenceCode && (
                                  <span className="vtt-code-pill font-mono">{pass.referenceCode}</span>
                                )}
                              </div>

                              <div className="vtt-item-subline">
                                {pass.origin && pass.destination ? (
                                  <span>
                                    {pass.origin} → {pass.destination}
                                  </span>
                                ) : pass.address ? (
                                  <span>{pass.address}</span>
                                ) : pass.provider ? (
                                  <span>{pass.provider}</span>
                                ) : null}

                                {pass.seatOrRoom && (
                                  <span className="vtt-meta-pill font-mono">
                                    {isStay ? `Room ${pass.seatOrRoom}` : `Seat ${pass.seatOrRoom}`}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="vtt-item-right">
                              <span className="vtt-card-action-hint">
                                View <IconChevronRight size={12} />
                              </span>
                            </div>
                          </div>
                        );
                      }

                      // Expense Item Card
                      const exp = item.data;
                      const cat = categories.find((c) => c.id === exp.category);
                      const catColor = getCatColor(exp.category, 0);
                      const payerMember = members[exp.paidBy];
                      const myShare = myMemberId ? exp.resolvedShares[myMemberId] : undefined;
                      const showMyShare =
                        typeof myShare === 'number' && Math.abs(myShare - exp.amount) > 0.01;

                      return (
                        <div
                          key={`exp-${exp.id}`}
                          className="vtt-item-card vtt-expense-card"
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            triggerHaptic('light');
                            onReviewExpense(exp);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onReviewExpense(exp);
                            }
                          }}
                        >
                          <div className="vtt-item-left">
                            <div
                              className="vtt-expense-cat-badge"
                              style={{
                                background: `${catColor}18`,
                                color: catColor,
                                border: `1px solid ${catColor}33`,
                              }}
                            >
                              <CategoryIcon
                                categoryId={cat?.id || ''}
                                fallbackEmoji={cat?.icon || '🏷️'}
                                size={14}
                              />
                            </div>
                          </div>

                          <div className="vtt-item-body">
                            <div className="vtt-item-headline">
                              <h4 className="vtt-item-title">{exp.title}</h4>
                              {(exp.receiptImage || exp.receiptPath) && (
                                <span className="vtt-tag-icon" title="Receipt photo attached">
                                  <IconCamera size={13} />
                                </span>
                              )}
                              {exp.disputedAt && (
                                <span className="vtt-tag-icon dispute" title="Disputed bill">
                                  <IconFlag size={13} />
                                </span>
                              )}
                              {exp.location?.placeName && (
                                <span className="vtt-tag-icon location" title={exp.location.placeName}>
                                  <IconMapPin size={13} />
                                </span>
                              )}
                            </div>

                            <div className="vtt-item-subline">
                              <div className="vtt-payer-chip">
                                <MemberAvatarBadge member={payerMember} size={14} />
                                <span>{payerMember?.name || 'Removed'}</span>
                              </div>
                              <span className="vtt-split-summary">
                                · {exp.splitMemberIds.length}
                              </span>
                            </div>
                          </div>

                          <div className="vtt-item-right">
                            <span className="vtt-expense-amount money">
                              {formatAmount(exp.amount, symbol)}
                            </span>
                            {showMyShare ? (
                              <span className="vtt-my-share">
                                You {formatAmount(myShare, symbol)}
                              </span>
                            ) : null}
                            {exp.excludeFromTotals && (
                              <span className="vtt-excluded-tag">Excluded</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>}
              </div>
            );
          })
        )}

        {showInlineSettlements && settlementExpenses.length > 0 && (
          <section className={`vtt-settlements${settlementsCollapsed ? ' is-collapsed' : ''}`} data-testid="vtt-settlements">
            {settlementsCollapsed ? (
              <button
                type="button"
                className="vtt-collapsed-day vtt-collapsed-day--settle"
                onClick={() => {
                  triggerHaptic('light');
                  setSettlementsCollapsed(false);
                }}
                aria-expanded={false}
              >
                <span className="vtt-collapsed-badge vtt-collapsed-badge--settle" aria-hidden="true">$</span>
                <span className="vtt-collapsed-copy">
                  <span className="vtt-collapsed-title">Settlements</span>
                  <span className="vtt-collapsed-preview">
                    {settlementExpenses
                      .slice(0, 2)
                      .map((e) => e.title.replace(/^Settlement:\s*/i, '') || e.title)
                      .join(' · ')}
                    {settlementExpenses.length > 2 ? ` · +${settlementExpenses.length - 2} more` : ''}
                  </span>
                </span>
                <span className="vtt-collapsed-meta">
                  <span className="vtt-collapsed-count">
                    {settlementExpenses.length} paid
                  </span>
                  <span className="vtt-collapsed-amt amount-mono is-paid">
                    {formatAmount(
                      settlementExpenses.reduce((s, e) => s + e.amount, 0),
                      symbol,
                    )}
                  </span>
                </span>
                <IconChevronRight size={14} className="vtt-collapsed-chevron" aria-hidden="true" />
              </button>
            ) : (
              <>
                <div className="vtt-settlements-header">
                  <button
                    type="button"
                    className="vtt-day-toggle"
                    onClick={() => {
                      triggerHaptic('light');
                      setSettlementsCollapsed(true);
                    }}
                    aria-expanded
                    aria-label="Collapse settlements"
                  >
                    <IconChevronRight size={14} style={{ transform: 'rotate(90deg)' }} />
                  </button>
                  <h3 className="vtt-settlements-title">Settlements · {settlementExpenses.length}</h3>
                  <span className="vtt-collapsed-amt amount-mono is-paid">
                    {formatAmount(
                      settlementExpenses.reduce((s, e) => s + e.amount, 0),
                      symbol,
                    )}{' '}
                    settled
                  </span>
                </div>
                <ul className="vtt-settlements-list">
                  {settlementExpenses.map((exp) => {
                    const from = members[exp.paidBy]?.name || 'Someone';
                    const toId = exp.splitMemberIds[0];
                    const to = toId ? members[toId]?.name || 'Someone' : 'Someone';
                    return (
                      <li key={exp.id}>
                        <button
                          type="button"
                          className="vtt-settlement-row"
                          onClick={() => {
                            triggerHaptic('light');
                            onReviewExpense(exp);
                          }}
                        >
                          <span className="vtt-settlement-copy">
                            <strong>{from}</strong>
                            {' → '}
                            <strong>{to}</strong>
                            <span className="vtt-settlement-date">{exp.date}</span>
                          </span>
                          <span className="vtt-collapsed-amt amount-mono is-paid">
                            {formatAmount(exp.amount, symbol)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        )}
      </div>

      {activityModalState.isOpen && (
        <ItineraryActivityModal
          isOpen={activityModalState.isOpen}
          onClose={() => setActivityModalState({ isOpen: false, item: null })}
          onSave={handleSaveActivity}
          onDelete={activityModalState.item ? handleDeleteActivity : undefined}
          initialDate={activityModalState.date}
          initialItem={activityModalState.item}
          tripStartDate={trip?.startDate}
          tripEndDate={trip?.endDate}
        />
      )}
    </div>
  );
}
