import { useState } from 'react';
import type { ChecklistItem, Member } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { MaterialIcon } from './FlutterGlyph';

/** Flutter checklist pane: progress card, bars per category, chips, quick add, tinted item tiles. */

const CATEGORIES = ['packing', 'prep', 'documents', 'medical', 'general'] as const;
type Category = (typeof CATEGORIES)[number];
const TONE: Record<string, string> = { packing: 'sky', prep: 'butter', documents: 'lilac', medical: 'peach' };
const label = (c: string) => c[0].toUpperCase() + c.slice(1);

interface Props {
  items: ChecklistItem[];
  members: Member[];
  onToggle: (id: string) => void;
  onAdd: (text: string, category: Category) => void;
  onEdit: (item: ChecklistItem) => void;
  onMove: (from: number, to: number) => void;
  onDelete: (id: string) => void;
  onSuggest?: () => void;
}

export function FlutterChecklist({ items, members, onToggle, onAdd, onEdit, onMove, onDelete, onSuggest }: Props) {
  const [filter, setFilter] = useState<'all' | Category>('all');
  const [text, setText] = useState('');
  const [menu, setMenu] = useState<string | null>(null);

  const done = items.filter((i) => i.completed).length;
  const shown = items.filter((i) => filter === 'all' || i.category === filter);
  const nameOf = (i: ChecklistItem) => {
    const byId = members.find((m) => m.id === (i.assignedToMemberId || i.assignedTo));
    return byId?.name ?? i.assignedTo ?? 'Anyone';
  };
  const bars = CATEGORIES.map((c) => {
    const list = items.filter((i) => (i.category ?? 'general') === c);
    return { c, total: list.length, done: list.filter((i) => i.completed).length };
  }).filter((b) => b.total > 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    triggerHaptic('light');
    onAdd(text.trim(), filter === 'all' ? 'general' : filter);
    setText('');
  };

  return (
    <div className="fl-check" data-testid="flutter-checklist">
      <section className="fl-progress">
        <div>
          <strong>{items.length > 0 && done === items.length ? 'All done' : 'Packing and bookings'}</strong>
          <span>{items.length === 0 ? 'Start list' : `${done}/${items.length}`}</span>
        </div>
        {items.length > 0 ? (
          <progress value={done} max={items.length} aria-label="Checklist progress" />
        ) : (
          <small>Track gear, permits &amp; bookings together with your group.</small>
        )}
      </section>

      {bars.map((b) => (
        <div className={`fl-catbar${b.done === b.total ? ' is-done' : ''}`} key={b.c}>
          <span>{label(b.c)}</span>
          <progress value={b.done} max={b.total} aria-label={`${label(b.c)} progress`} />
          <b>{b.done}/{b.total}</b>
        </div>
      ))}

      <div className="fl-chips" role="group" aria-label="Filter checklist by category">
        {(['all', ...CATEGORIES] as const).map((c) => (
          <button type="button" key={c} className={filter === c ? 'is-on' : ''} aria-pressed={filter === c} onClick={() => setFilter(c)}>
            {c === 'documents' ? 'Docs' : label(c)}
          </button>
        ))}
      </div>

      <form className="fl-add" onSubmit={submit}>
        <MaterialIcon name="addCircle" size={19} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add item..." aria-label="Add item" />
        <button type="submit" aria-label="Add item">
          <MaterialIcon name="send" size={19} />
        </button>
      </form>

      {shown.length === 0 && (
        <p className="fl-empty">{items.length === 0 ? 'Nothing on the list yet.' : 'No items in this category.'}</p>
      )}

      <ul>
        {shown.map((item) => {
          const at = items.findIndex((i) => i.id === item.id);
          const tone = TONE[item.category ?? ''] ?? 'mint';
          return (
            <li key={item.id} className={item.completed ? 'is-done' : ''} style={{ background: `var(--calm-tile-${tone}-bg)` }}>
              <button type="button" className="fl-tick" role="checkbox" aria-checked={item.completed} aria-label={item.text} onClick={() => onToggle(item.id)}>
                <i>{item.completed && <MaterialIcon name="check" size={13} />}</i>
              </button>
              <div onClick={() => onToggle(item.id)}>
                <strong>{item.text}</strong>
                <span>
                  {item.category && <em>{item.category}</em>}
                  <em>
                    <MaterialIcon name="person" size={13} /> {nameOf(item)}
                  </em>
                </span>
              </div>
              <button type="button" className="fl-more" aria-label={`More for ${item.text}`} aria-expanded={menu === item.id} onClick={() => setMenu(menu === item.id ? null : item.id)}>
                <MaterialIcon name="more" />
              </button>
              {menu === item.id && (
                <>
                  <div className="fl-menu-scrim" onClick={() => setMenu(null)} />
                  <div className="fl-menu" role="menu" onClick={() => setMenu(null)}>
                    <button type="button" role="menuitem" onClick={() => onEdit(item)}>Edit</button>
                    {at > 0 && <button type="button" role="menuitem" onClick={() => onMove(at, at - 1)}>Move up</button>}
                    {at < items.length - 1 && <button type="button" role="menuitem" onClick={() => onMove(at, at + 1)}>Move down</button>}
                    <button type="button" role="menuitem" onClick={() => onDelete(item.id)}>Delete</button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {onSuggest && (
        <button type="button" className="fl-suggest" onClick={onSuggest}>
          Suggest packing
        </button>
      )}
    </div>
  );
}
