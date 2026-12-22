import { useState } from 'react';
import type { Category, Expense, Member } from '../types';
import { formatAmount } from '../utils/currency';
import { categoryTint } from '../utils/categoryTint';
import { formatDate } from '../utils/dateRange';
import { homeSpendDays } from '../utils/homeSpend';
import { cumulativeByDate } from '../utils/cumulativeSpend';
import { triggerHaptic } from '../utils/haptics';
import { FlutterCategoryIcon, FlutterGlyph } from './FlutterGlyph';
import { IconChevronDown, IconChevronRight, IconChevronUp, IconSearch } from './Icons';

const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })}`.toUpperCase();
};

/**
 * Flutter trip Home below the hero (flag `enableWebTripHome`): Total Spend and Settlements tiles,
 * the Spend list by day, the settlements history and Jump to Top.
 */
export function TripHomeCards({
  expenses,
  settlements,
  members,
  categories,
  currencySymbol,
  myMemberId,
  totalSpent,
  openCount,
  onOpenNumbers,
  onReview,
  onOpenFilters,
}: {
  /** This trip's expenses that count towards totals. */
  expenses: Expense[];
  /** Recorded settlement payments. */
  settlements: Expense[];
  members: Record<string, Member>;
  categories: Category[];
  currencySymbol: string;
  myMemberId: string | null;
  totalSpent: number;
  openCount: number;
  onOpenNumbers: () => void;
  onReview: (expense: Expense) => void;
  onOpenFilters: () => void;
}) {
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState<string | null>(null);
  const [closedDays, setClosedDays] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  const limit = typeof window !== 'undefined' && window.innerHeight < 720 ? 4 : 5;
  const money = (n: number) => formatAmount(n, currencySymbol);
  const tap = (fn: () => void) => () => {
    triggerHaptic('light');
    fn();
  };

  const catOf = (e: Expense) => categories.find((c) => c.id === e.category);
  const byCategory = new Map<string, number>();
  for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  const segments = [...byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const myShare = myMemberId ? expenses.reduce((sum, e) => sum + (e.resolvedShares[myMemberId] ?? 0), 0) : 0;
  const sharePct = myMemberId && totalSpent > 0 ? Math.round((myShare / totalSpent) * 100) : null;
  const settledSoFar = settlements.reduce((sum, e) => sum + e.amount, 0);
  const query = (search ?? '').trim().toLowerCase();
  const shown = expenses.filter((e) => (!category || e.category === category) && (!query || e.title.toLowerCase().includes(query)));
  const days = homeSpendDays(shown, expanded ? shown.length : limit);
  const running = cumulativeByDate(shown);
  const dayCount = days.length;
  const allOpen = days.every((d) => !closedDays.has(d.date));
  const pill = settlements.length > 0 ? `${settlements.length} settled up` : openCount > 0 ? 'Settle now' : 'All settled';
  // Scroll the sheet's list only; scrollIntoView also moves every container around it.
  const scrollTo = (id: string) => {
    const target = document.getElementById(id);
    const pane = target?.closest('.tab-pane');
    if (!target || !pane) return;
    pane.scrollTo({
      top: pane.scrollTop + target.getBoundingClientRect().top - pane.getBoundingClientRect().top,
      behavior: 'smooth',
    });
  };

  return (
    <div className="trip-home-cards" data-testid="trip-home-cards" id="trip-home-top">
      <div className="trip-home-tiles">
        <button type="button" className="trip-home-tile" data-testid="trip-home-spend" onClick={tap(onOpenNumbers)}>
          <span className="trip-home-tile-head">
            <i className="trip-home-tile-badge" aria-hidden="true"><FlutterGlyph name="trend" /></i>
            <strong>Total Spend</strong>
            <span className="trip-home-tile-chip">Analytics <IconChevronRight size={11} /></span>
          </span>
          <span className="trip-home-tile-value amount-mono">{money(totalSpent)}</span>
          <span className="trip-home-catbar" aria-hidden="true">
            {segments.map(([id, amount]) => {
              const cat = categories.find((c) => c.id === id);
              const tint = categoryTint(cat?.id, cat?.name);
              return (
                <i key={id} style={{ flexGrow: amount, background: tint ? `var(--calm-tile-${tint}-accent)` : 'var(--primary-accent)' }} />
              );
            })}
          </span>
          <span className="trip-home-tile-note">
            {expenses.length === 1 ? '1 expense' : `${expenses.length} expenses`}
            {sharePct !== null ? ` • Share ${sharePct}%` : ''}
          </span>
        </button>
        <button type="button" className="trip-home-tile" data-testid="trip-home-settlements" onClick={tap(() => scrollTo('trip-home-history'))}>
          <span className="trip-home-tile-head">
            <i className="trip-home-tile-badge" aria-hidden="true"><FlutterGlyph name="handshake" /></i>
            <strong>Settlements</strong>
            <IconChevronRight size={14} />
          </span>
          <span className="trip-home-tile-value amount-mono">{settlements.length ? money(settledSoFar) : '—'}</span>
          <span className="trip-home-tile-pill"><FlutterGlyph name="check" size={13} /> {pill}</span>
          <span className="trip-home-tile-note">View history</span>
        </button>
      </div>

      <div className="fh-filters">
        <div className="fh-chips" role="group" aria-label="Filter by category">
          <button type="button" className={category ? '' : 'is-on'} aria-pressed={!category} onClick={tap(() => setCategory(''))}>
            All · {expenses.length}
          </button>
          {categories.map((c) => (
            <button type="button" key={c.id} className={category === c.id ? 'is-on' : ''} aria-pressed={category === c.id} onClick={tap(() => setCategory(category === c.id ? '' : c.id))}>
              <FlutterCategoryIcon categoryId={c.id} fallbackEmoji={c.icon || '🏷️'} size={16} />
              {c.name.split(/[ &]/)[0]}
            </button>
          ))}
        </div>
        <button type="button" className="fh-icon-btn" aria-label="Search expenses" aria-pressed={search !== null} onClick={tap(() => setSearch(search === null ? '' : null))}>
          <IconSearch size={18} />
        </button>
        <button type="button" className="fh-icon-btn" aria-label="Filters" onClick={tap(onOpenFilters)}>
          <FlutterGlyph name="funnel" size={20} />
        </button>
      </div>
      {search !== null && (
        <input className="input-field" type="search" autoFocus placeholder="Search expenses" aria-label="Search expenses" value={search} onChange={(e) => setSearch(e.target.value)} />
      )}
      {dayCount > 0 && (
        <div className="fh-daybar">
          <span>{dayCount === 1 ? '1 day' : `${dayCount} days`}</span>
          <button type="button" className="fh-icon-btn" aria-label={allOpen ? 'Collapse all' : 'Expand all'} onClick={tap(() => setClosedDays(allOpen ? new Set(shown.map((e) => e.date)) : new Set()))}>
            <FlutterGlyph name={allOpen ? 'collapse' : 'expand'} size={20} />
          </button>
        </div>
      )}
      {days.map((day) => {
        const closed = closedDays.has(day.date);
        return (
          <section key={day.date}>
            <button
              type="button"
              className="trip-home-day"
              aria-expanded={!closed}
              onClick={tap(() =>
                setClosedDays((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(day.date)) next.add(day.date);
                  return next;
                })
              )}
            >
              <span className="trip-home-day-name">{dayLabel(day.date)}</span>
              <span className="trip-home-day-sum">
                <b>Day {money(day.total)}</b> · Total {money(running[day.date] ?? day.total)}
              </span>
              {closed ? <IconChevronDown size={14} /> : <IconChevronUp size={14} />}
            </button>
            {!closed && (
              <div className="trip-home-list">
                {day.expenses.map((e) => {
                  const cat = catOf(e);
                  const tint = categoryTint(cat?.id, cat?.name);
                  const share = myMemberId ? e.resolvedShares[myMemberId] ?? 0 : 0;
                  const net = myMemberId ? (e.paidBy === myMemberId ? e.amount : 0) - share : 0;
                  const involved = e.paidBy === myMemberId || share > 0;
                  return (
                    <button type="button" key={e.id} className="trip-home-row" onClick={tap(() => onReview(e))}>
                      <span
                        className="trip-home-row-icon"
                        style={tint ? { background: `var(--calm-tile-${tint}-bg)`, color: `var(--calm-tile-${tint}-accent)` } : undefined}
                      >
                        <FlutterCategoryIcon categoryId={cat?.id || ''} fallbackEmoji={cat?.icon || '🏷️'} size={19} />
                      </span>
                      <span className="trip-home-row-text">
                        <strong>{e.title}</strong>
                        <span>
                          Paid by {members[e.paidBy]?.name ?? 'Removed member'}
                          {e.splitMemberIds.length > 1 ? ` · Split with ${e.splitMemberIds.length}` : ''}
                        </span>
                      </span>
                      <span className="trip-home-row-money">
                        <b>{money(e.amount)}</b>
                        {!myMemberId ? null : !involved ? (
                          <small>not involved</small>
                        ) : net > 0.005 ? (
                          <small className="is-back">you lent {money(net)}</small>
                        ) : net < -0.005 ? (
                          <small className="is-owe">you owe {money(-net)}</small>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
      {shown.length === 0 && <p className="trip-home-empty">No expenses match.</p>}
      {shown.length > limit && (
        <button type="button" className="trip-home-link" data-testid="trip-home-view-more" onClick={tap(() => setExpanded((v) => !v))}>
          {expanded ? 'Show less' : 'View more'}
        </button>
      )}

      <h3 className="trip-home-heading" id="trip-home-history">
        <i className="trip-home-tile-badge" aria-hidden="true"><FlutterGlyph name="handshake" /></i>
        {settlements.length ? `Settlements (${settlements.length} recorded)` : 'Settlements'}
      </h3>
      {settlements.length > 0 && openCount === 0 && <p className="trip-home-cleared">✓ All balances cleared.</p>}
      {settlements.length > 0 ? (
        <div className="trip-home-list">
          {[...settlements].sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
            <button type="button" key={e.id} className="trip-home-row" onClick={tap(() => onReview(e))}>
              <span className="trip-home-row-text">
                <strong>{e.title}</strong>
                <span>{formatDate(e.date)}</span>
              </span>
              <span className="trip-home-row-money"><b className="amount-mono">{money(e.amount)}</b></span>
            </button>
          ))}
        </div>
      ) : (
        <p className="trip-home-empty">No payments recorded yet.</p>
      )}
      <button type="button" className="trip-home-top" data-testid="trip-home-top" onClick={tap(() => scrollTo('trip-home-top'))}>
        ↑ Jump to Top
      </button>
    </div>
  );
}
