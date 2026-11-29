import { useMemo, useState, useEffect } from 'react';
import type { Expense, Group, Member, Trip } from '../types';
import {
  calculateSettlements,
  groupSettlementsByPair,
  type Transfer,
} from '../utils/settlement';
import { formatAmount } from '../utils/currency';
import { IconChevronRight } from './Icons';
import { triggerHaptic } from '../utils/haptics';
import { avatarColorForName } from '../utils/avatarColor';
import { initial } from '../utils/initials';

type Props = {
  trip: Trip;
  members: Record<string, Member>;
  groups: Group[];
  /**
   * Filtered Spend expenses including recorded settlement payments.
   * Settlements must be included so already-paid transfers drop out of "still open".
   */
  filteredExpenses: Expense[];
  currencySymbol: string;
  hasActiveFilters: boolean;
  /** Controlled expand state — used by Spend Collapse/Expand all. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Match Spend Timeline inset vs Ledger List day cards. */
  layout?: 'timeline' | 'list';
  /** Open the same expense review popup used for Spend transactions. */
  onReviewExpense?: (expense: Expense) => void;
};

function isSettlementExpense(e: Expense): boolean {
  return Boolean(e.isSettlement) || e.title.startsWith('Settlement:');
}

function partyLabel(transfer: Transfer): {
  from: string;
  to: string;
  fromKind: 'person' | 'group';
  toKind: 'person' | 'group';
} {
  const fromKind = transfer.from.startsWith('group:') ? 'group' : 'person';
  const toKind = transfer.to.startsWith('group:') ? 'group' : 'person';
  return {
    from: transfer.fromLabel || 'Someone',
    to: transfer.toLabel || 'Someone',
    fromKind,
    toKind,
  };
}

function memberName(members: Record<string, Member>, id: string): string {
  return members[id]?.name || 'Someone';
}

/**
 * Single Spend Settlements card: open transfers + recorded payments.
 * Replaces duplicate timeline/list settlement lists when the flag is on.
 */
export function SpendWhoOwesSection({
  trip,
  members,
  groups,
  filteredExpenses,
  currencySymbol,
  hasActiveFilters,
  open: openControlled,
  onOpenChange,
  layout = 'list',
  onReviewExpense,
}: Props) {
  const { transfers } = useMemo(
    () => calculateSettlements(trip, members, filteredExpenses, groups),
    [trip, members, filteredExpenses, groups],
  );

  const openTransfers = useMemo(
    () => transfers.filter((t) => t.amount >= 0.01).sort((a, b) => b.amount - a.amount),
    [transfers],
  );

  const paidGroups = useMemo(() => {
    const settlements = filteredExpenses.filter(isSettlementExpense);
    return groupSettlementsByPair(settlements);
  }, [filteredExpenses]);

  const allSettled = openTransfers.length === 0;
  const paidTotal = useMemo(
    () => paidGroups.reduce((sum, g) => sum + g.totalPaid, 0),
    [paidGroups],
  );
  const isControlled = typeof openControlled === 'boolean';
  /** Uncontrolled: open when money is still due; stay collapsed when already settled. */
  const [sectionOpenUncontrolled, setSectionOpenUncontrolled] = useState(!allSettled);
  const sectionOpen = isControlled ? openControlled : sectionOpenUncontrolled;
  const setSectionOpen = (next: boolean) => {
    if (!isControlled) setSectionOpenUncontrolled(next);
    onOpenChange?.(next);
  };
  const [openRowsExpanded, setOpenRowsExpanded] = useState(true);
  const [paidRowsExpanded, setPaidRowsExpanded] = useState(false);

  useEffect(() => {
    if (!isControlled) {
      setSectionOpenUncontrolled(!allSettled);
    }
    setOpenRowsExpanded(true);
    setPaidRowsExpanded(false);
  }, [filteredExpenses, hasActiveFilters, allSettled, isControlled]);

  const visibleOpen = openRowsExpanded ? openTransfers : openTransfers.slice(0, 3);
  const hiddenOpen = openTransfers.length - visibleOpen.length;
  const visiblePaid = paidRowsExpanded ? paidGroups : paidGroups.slice(0, 2);
  const hiddenPaid = paidGroups.length - visiblePaid.length;

  const statusLabel = allSettled ? 'All settled' : `Still open · ${openTransfers.length}`;
  const statusClass = allSettled ? 'is-settled' : 'is-open';
  const previewLine = allSettled
    ? paidGroups.length > 0
      ? paidGroups
          .slice(0, 2)
          .map((g) => `${memberName(members, g.fromMemberId)} → ${memberName(members, g.toMemberId)}`)
          .join(' · ') + (paidGroups.length > 2 ? ` · +${paidGroups.length - 2}` : '')
      : 'Balances are square'
    : openTransfers
        .slice(0, 2)
        .map((t) => {
          const { from, to } = partyLabel(t);
          return `${from} → ${to}`;
        })
        .join(' · ');

  // Nothing useful to show (no open balances and no recorded payments)
  if (allSettled && paidGroups.length === 0 && !hasActiveFilters) {
    return null;
  }

  return (
    <section
      className={`spend-who-owes spend-who-owes--${layout} ${statusClass}${sectionOpen ? '' : ' is-collapsed'}`}
      data-testid={allSettled ? 'spend-who-owes-settled' : 'spend-who-owes'}
    >
      <button
        type="button"
        className="spend-who-owes-header"
        onClick={() => {
          triggerHaptic('light');
          setSectionOpen(!sectionOpen);
        }}
        aria-expanded={sectionOpen}
      >
        <span className="spend-who-owes-badge" aria-hidden="true">
          $
        </span>
        <span className="spend-who-owes-header-copy">
          <span className="spend-who-owes-title-row">
            <span className="spend-who-owes-title">Settlements</span>
            <span className={`spend-who-owes-status ${statusClass}`}>{statusLabel}</span>
            {hasActiveFilters ? <em className="spend-who-owes-filter-tag">Filtered</em> : null}
          </span>
          {!sectionOpen ? (
            <span className="spend-who-owes-preview">{previewLine}</span>
          ) : null}
        </span>
        <span className="spend-who-owes-header-aside">
          {paidGroups.length > 0 || !allSettled ? (
            <span className={`spend-who-owes-amt amount-mono ${allSettled ? 'is-paid' : 'is-due'}`}>
              {formatAmount(allSettled ? paidTotal : openTransfers.reduce((s, t) => s + t.amount, 0), currencySymbol)}
            </span>
          ) : null}
          <IconChevronRight
            size={14}
            className="spend-who-owes-chevron"
            style={{ transform: sectionOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}
          />
        </span>
      </button>

      {sectionOpen && (
        <>
          {!allSettled && (
            <div className="spend-who-owes-block">
              <h4 className="spend-who-owes-block-title">Open</h4>
              <ul className="spend-who-owes-list">
                {visibleOpen.map((t) => {
                  const { from, to, fromKind, toKind } = partyLabel(t);
                  return (
                    <li
                      key={`${t.from}-${t.to}-${t.amount}`}
                      className="spend-who-owes-row is-open-row"
                    >
                      <span
                        className="spend-who-owes-av"
                        style={{ background: avatarColorForName(from) }}
                        aria-hidden="true"
                      >
                        {initial(from)}
                      </span>
                      <span className="spend-who-owes-copy">
                        <span className="spend-who-owes-line">
                          <strong>{from}</strong>
                          {fromKind === 'group' ? <span className="spend-who-owes-kind"> group</span> : null}
                          {' → '}
                          <strong>{to}</strong>
                          {toKind === 'group' ? <span className="spend-who-owes-kind"> group</span> : null}
                        </span>
                      </span>
                      <span className="spend-who-owes-amt amount-mono is-due">
                        {formatAmount(t.amount, currencySymbol)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {openTransfers.length > 3 && (
                <button
                  type="button"
                  className="spend-who-owes-toggle-rows"
                  onClick={() => {
                    triggerHaptic('light');
                    setOpenRowsExpanded((v) => !v);
                  }}
                  aria-expanded={openRowsExpanded}
                >
                  {openRowsExpanded ? 'Show fewer' : `+${hiddenOpen} more`}
                </button>
              )}
            </div>
          )}

          {allSettled && (
            <div className="spend-who-owes-settled-banner" role="status">
              <span className="spend-who-owes-settled-check" aria-hidden="true">✓</span>
              <span>Nothing left to pay</span>
            </div>
          )}

          {paidGroups.length > 0 && (
            <div className="spend-who-owes-block">
              <h4 className="spend-who-owes-block-title">Paid</h4>
              <ul className="spend-who-owes-list">
                {visiblePaid.map((g) => {
                  const from = memberName(members, g.fromMemberId);
                  const to = memberName(members, g.toMemberId);
                  const count = g.payments.length;
                  const latest = g.payments[0];
                  const clickable = Boolean(onReviewExpense && latest);
                  const rowInner = (
                    <>
                      <span
                        className="spend-who-owes-av is-paid-av"
                        style={{ background: avatarColorForName(from) }}
                        aria-hidden="true"
                      >
                        {initial(from)}
                      </span>
                      <span className="spend-who-owes-copy">
                        <span className="spend-who-owes-line">
                          <strong>{from}</strong>
                          {' → '}
                          <strong>{to}</strong>
                          {count > 1 ? (
                            <span className="spend-who-owes-kind"> · {count}×</span>
                          ) : null}
                        </span>
                        {clickable ? (
                          <span className="spend-who-owes-tap-hint">
                            {count > 1 ? 'Tap for latest payment' : 'Tap for details'}
                          </span>
                        ) : null}
                      </span>
                      <span className="spend-who-owes-amt amount-mono is-paid">
                        {formatAmount(g.totalPaid, currencySymbol)}
                      </span>
                    </>
                  );
                  return (
                    <li key={`${g.fromMemberId}-${g.toMemberId}`}>
                      {clickable ? (
                        <button
                          type="button"
                          className="spend-who-owes-row is-paid-row is-clickable"
                          onClick={() => {
                            triggerHaptic('light');
                            onReviewExpense?.(latest);
                          }}
                        >
                          {rowInner}
                        </button>
                      ) : (
                        <div className="spend-who-owes-row is-paid-row">{rowInner}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {paidGroups.length > 2 && (
                <button
                  type="button"
                  className="spend-who-owes-toggle-rows"
                  onClick={() => {
                    triggerHaptic('light');
                    setPaidRowsExpanded((v) => !v);
                  }}
                  aria-expanded={paidRowsExpanded}
                >
                  {paidRowsExpanded ? 'Show fewer' : `+${hiddenPaid} more`}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
