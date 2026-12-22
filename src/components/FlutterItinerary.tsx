import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ConfirmRequest } from './ConfirmDialog';
import { useEscapeKey } from '../utils/useEscapeKey';
import { useHistoryBack } from '../utils/useHistoryBack';
import type { Expense, ItineraryItem, Trip } from '../types';
import { useTripStore } from '../store/tripStore';
import { buildItineraryTimeline, type ItineraryTimelineItem } from '../utils/itineraryTimeline';
import { isItineraryEligible, itinerarySyncMessage } from '../utils/itineraryFromExpenses';
import { isSettlementExpense } from '../utils/settlement';
import { formatAmount, getCurrencySymbol } from '../utils/currency';
import { getDirectionsUrl } from '../utils/itineraryTimeline';
import { triggerHaptic } from '../utils/haptics';
import { ItineraryActivityModal } from './ItineraryActivityModal';
import { MaterialIcon, type MaterialIconName } from './FlutterGlyph';

/** Flutter HorizonItineraryDays: date strip, one day at a time, stops on a time line, bills folded under it. */

const LOOK: Record<string, [string, MaterialIconName]> = {
  food: ['peach', 'restaurant'],
  sightseeing: ['lilac', 'museum'],
  transport: ['mint', 'car'],
  lodging: ['sky', 'hotel'],
  other: ['butter', 'sparkle'],
};

const PASS_LOOK: Record<string, [string, MaterialIconName]> = {
  flight: ['sky', 'flight'],
  stay: ['sky', 'hotel'],
  train: ['mint', 'train'],
  transit: ['mint', 'bus'],
};

const day = (iso: string) => new Date(`${iso}T00:00:00`);
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => day(iso).toLocaleDateString('en-US', o);
const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` : '';
};
// A stop saved without a time has none; the timeline fills one in only to sort.
const timeOf = (i: ItineraryTimelineItem) => (i.kind === 'activity' ? i.data.time ?? '' : i.time ?? '');

interface Props {
  trip: Trip;
  expenses: Expense[];
  onReviewExpense: (expense: Expense) => void;
  onAddExpenseForDate?: (date: string, prefill?: { title?: string; category?: string }) => void;
  onRequestConfirm: (request: ConfirmRequest) => void;
}

export function FlutterItinerary({ trip, expenses, onReviewExpense, onAddExpenseForDate, onRequestConfirm }: Props) {
  const addItem = useTripStore((s) => s.addItineraryItem);
  const updateItem = useTripStore((s) => s.updateItineraryItem);
  const deleteItem = useTripStore((s) => s.deleteItineraryItem);
  const toggleItem = useTripStore((s) => s.toggleItineraryItem);
  const sync = useTripStore((s) => s.syncItineraryFromExpenses);

  const [selected, setSelected] = useState('');
  const [billsOpen, setBillsOpen] = useState(false);
  const [actions, setActions] = useState<ItineraryItem | null>(null);
  const [editing, setEditing] = useState<{ date: string; item: ItineraryItem | null } | null>(null);
  const [message, setMessage] = useState('');
  useEscapeKey(Boolean(actions), () => setActions(null));
  useHistoryBack(Boolean(actions), () => setActions(null));

  const bills = useMemo(() => expenses.filter((e) => !e.deletedAt && !isSettlementExpense(e)), [expenses]);
  const activities = useMemo(() => trip.itinerary ?? [], [trip.itinerary]);
  const days = useMemo(
    () => buildItineraryTimeline({ tripStartDate: trip.startDate, tripEndDate: trip.endDate, activities, passes: trip.passes ?? [], expenses: bills }),
    [trip.startDate, trip.endDate, activities, trip.passes, bills]
  );
  const symbol = getCurrencySymbol(trip.baseCurrency || '');
  const current = days.find((d) => d.date === selected) ?? days.find((d) => d.isToday) ?? days[0];
  const hasLinked = activities.some((a) => a.linkedExpenseId);
  const eligible = bills.some(isItineraryEligible);

  // Closing the menu steps back in history; anything it opens must wait, or that Back closes it again.
  const afterMenu = (next: () => void) => {
    setActions(null);
    window.setTimeout(next, 200);
  };
  const open = (date: string, item: ItineraryItem | null) => {
    triggerHaptic('light');
    setActions(null);
    setEditing({ date, item });
  };
  const runSync = async () => {
    triggerHaptic('light');
    setMessage(itinerarySyncMessage(await sync(trip.id)));
  };

  if (!current) return <p className="fl-empty">Add trip dates to plan the days.</p>;

  const stops = current.items.filter((i) => i.kind !== 'expense');
  const anytime = stops.filter((i) => !timeOf(i));
  const timed = stops.filter((i) => timeOf(i)).sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
  const now = new Date();
  const nowHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const nextId = current.isToday ? timed.find((i) => i.kind === 'activity' && !i.completed && timeOf(i) >= nowHm)?.id : undefined;
  const short = `${fmt(current.date, { weekday: 'short' })} ${day(current.date).getDate()}`;

  const card = (i: ItineraryTimelineItem) => {
    const act = i.kind === 'activity' ? i.data : null;
    const pass = i.kind === 'pass' ? i.data : null;
    const [tone, icon] = (pass ? PASS_LOOK[pass.type] : LOOK[act?.category ?? '']) ?? [pass ? 'butter' : 'lilac', 'ticket'];
    const bill = act?.linkedExpenseId ? bills.find((e) => e.id === act.linkedExpenseId) : undefined;
    const cost = act?.costEstimate ?? bill?.amount;
    const sub = pass
      ? [pass.provider, pass.referenceCode].filter(Boolean).join(' · ')
      : act?.location?.trim() || act?.notes?.trim() || '';
    const done = Boolean(act?.completed);
    return (
      <button
        type="button"
        key={i.id}
        className={`fl-stop${done ? ' is-done' : ''}${i.id === nextId ? ' is-next' : ''}`}
        onClick={() => act && setActions(act)}
      >
        <i style={{ background: `var(--calm-tile-${tone}-bg)`, color: `var(--calm-tile-${tone}-accent)` }}>
          <MaterialIcon name={done ? 'check' : icon} size={20} />
        </i>
        <span>
          <strong>{i.kind === 'activity' ? i.data.title : pass?.title}</strong>
          {sub && <small>{sub}</small>}
          {i.id === nextId && <em>NEXT UP</em>}
        </span>
        {cost ? <b>{formatAmount(cost, symbol)}</b> : null}
      </button>
    );
  };

  return (
    <div className="fl-itin" data-testid="flutter-itinerary">
      {days.length > 1 && (
        <div className="fl-strip" role="group" aria-label="Trip days">
          {days.map((d) => {
            const tag = trip.startDate && d.date < trip.startDate ? 'Pre' : trip.endDate && d.date > trip.endDate ? 'Post' : null;
            return (
              <button
                type="button"
                key={d.date}
                className={d.date === current.date ? 'is-on' : ''}
                aria-pressed={d.date === current.date}
                aria-label={`${d.dayNumber ? `Day ${d.dayNumber}, ` : ''}${d.dateLabel}`}
                onClick={() => {
                  triggerHaptic('light');
                  setSelected(d.date);
                  setBillsOpen(false);
                }}
              >
                <small>{tag ?? fmt(d.date, { weekday: 'short' })}</small>
                <b>{day(d.date).getDate()}</b>
                <i className={d.items.some((i) => i.kind !== 'expense') ? 'has' : ''} />
              </button>
            );
          })}
        </div>
      )}

      <div className="fl-dayhead">
        <div>
          <h3>
            {current.dayNumber ? `Day ${current.dayNumber} · ` : ''}
            {fmt(current.date, { weekday: 'short' })} {day(current.date).getDate()} {fmt(current.date, { month: 'short' })}
          </h3>
          {stops.length > 0 && (
            <span>
              {stops.length} {stops.length === 1 ? 'stop' : 'stops'}
              {current.totalActivitiesCount > 0 ? ` · ${current.completedActivitiesCount}/${current.totalActivitiesCount} done` : ''}
            </span>
          )}
        </div>
        {stops.length > 0 && (
          <>
            {(hasLinked || eligible) && (
              <button type="button" className="fl-text" data-testid="itinerary-sync" onClick={() => void runSync()}>
                {hasLinked ? 'Refresh from expenses' : 'Build from expenses'}
              </button>
            )}
            <button type="button" className="fl-tonal" onClick={() => open(current.date, null)}>
              <MaterialIcon name="add" size={18} /> Add
            </button>
          </>
        )}
      </div>

      {message && <p className="fl-note" role="status">{message}</p>}

      {stops.length === 0 ? (
        <div className="fl-emptyday">
          <i><MaterialIcon name="sun" size={24} /></i>
          <strong>Nothing planned for {short}</strong>
          <span>{eligible && !hasLinked ? 'Build a plan from trip expenses, or add a stop by hand.' : 'Add a stop, a meal or a ride to plan the day.'}</span>
          {eligible && !hasLinked && (
            <button type="button" className="fl-tonal" onClick={() => void runSync()}>Build from expenses</button>
          )}
          <button type="button" className="fl-text" onClick={() => open(current.date, null)}>
            <MaterialIcon name="add" size={18} /> Add a stop
          </button>
        </div>
      ) : (
        <>
          {anytime.length > 0 && <p className="fl-eyebrow">ANYTIME</p>}
          {anytime.map(card)}
          {timed.map((i, n) => (
            <div className={`fl-time${i.id === nextId ? ' is-next' : ''}${n === timed.length - 1 ? ' is-last' : ''}`} key={i.id}>
              <span>{clock(timeOf(i))}</span>
              <i aria-hidden="true" />
              {card(i)}
            </div>
          ))}
          <button type="button" className="fl-ghost" onClick={() => open(current.date, null)}>
            <MaterialIcon name="add" size={17} /> Add stop for {short}
          </button>
        </>
      )}

      {current.expenses.length > 0 && (
        <div className="fl-bills">
          <button type="button" aria-expanded={billsOpen} onClick={() => setBillsOpen((v) => !v)}>
            <MaterialIcon name="receipt" size={20} />
            <span>
              Spent {formatAmount(current.totalSpend, symbol)} · {current.expenses.length} {current.expenses.length === 1 ? 'bill' : 'bills'}
            </span>
            <MaterialIcon name={billsOpen ? 'up' : 'down'} size={20} />
          </button>
          {billsOpen &&
            current.expenses.map((e) => (
              <button type="button" key={e.id} className="fl-bill" onClick={() => onReviewExpense(e)}>
                <span>{e.title}</span>
                <b>{formatAmount(e.amount, symbol)}</b>
              </button>
            ))}
        </div>
      )}

      {actions && createPortal(
        <div className="fl-sheet" onClick={() => setActions(null)}>
          <div className="fl-actions" role="dialog" aria-label={actions.title} onClick={(e) => e.stopPropagation()}>
            <h3>{actions.title}</h3>
            {actions.location?.trim() && (
              <a href={getDirectionsUrl(actions.location)} target="_blank" rel="noopener noreferrer">
                <MaterialIcon name="directions" /> Directions
              </a>
            )}
            {actions.linkedExpenseId && bills.some((e) => e.id === actions.linkedExpenseId) ? (
              <button type="button" onClick={() => { const bill = bills.find((e) => e.id === actions.linkedExpenseId); if (bill) afterMenu(() => onReviewExpense(bill)); }}>
                <MaterialIcon name="receipt" /> Open bill
              </button>
            ) : onAddExpenseForDate ? (
              <button type="button" onClick={() => { const { date, title, category } = actions; afterMenu(() => onAddExpenseForDate(date, { title, category: category === 'food' ? 'Food & Drinks' : undefined })); }}>
                <MaterialIcon name="receipt" /> Add bill for this
              </button>
            ) : null}
            <button type="button" onClick={() => { void toggleItem(trip.id, actions.id); setActions(null); }}>
              <MaterialIcon name="check" /> {actions.completed ? 'Mark not done' : 'Mark done'}
            </button>
            <button type="button" onClick={() => { const item = actions; afterMenu(() => open(item.date, item)); }}>
              <MaterialIcon name="edit" /> Edit
            </button>
            <button
              type="button"
              className="is-danger"
              onClick={() => {
                const { id, title } = actions;
                afterMenu(() =>
                  onRequestConfirm({
                    title: 'Delete this stop?',
                    message: `"${title}" will be removed from the plan.`,
                    confirmLabel: 'Delete',
                    danger: true,
                    onConfirm: () => void deleteItem(trip.id, id),
                  })
                );
              }}
            >
              <MaterialIcon name="trash" /> Delete
            </button>
          </div>
        </div>,
        document.body
      )}

      {editing && (
        <ItineraryActivityModal
          isOpen
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (editing.item) await updateItem(trip.id, editing.item.id, data);
            else await addItem(trip.id, data);
          }}
          onDelete={editing.item ? async () => { await deleteItem(trip.id, editing.item!.id); } : undefined}
          initialDate={editing.date}
          initialItem={editing.item}
          tripStartDate={trip.startDate}
          tripEndDate={trip.endDate}
        />
      )}
    </div>
  );
}
