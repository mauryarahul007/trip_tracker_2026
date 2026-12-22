import type { ReactNode } from 'react';
import { avatarColor } from '../utils/flutterAvatar';
import { IconChevronLeft, IconMoreVertical } from './Icons';

/** Flutter trip top bar: back, name and dates, sync pill, invite, bell, more (`enableWebTripHome`). */
export function TripHomeHeader({
  title,
  dates,
  syncLabel,
  syncOk,
  onSync,
  people,
  onPeople,
  onBack,
  onInvite,
  bell,
  onMore,
}: {
  title: string;
  dates: string;
  syncLabel: string;
  syncOk: boolean;
  onSync: () => void;
  /** Given on tabs other than Home: avatars take the sync pill's place. */
  people?: string[];
  onPeople: () => void;
  onBack: () => void;
  onInvite: () => void;
  bell: ReactNode;
  onMore: () => void;
}) {
  return (
    <header className="fh-header" data-testid="trip-home-header">
      <button type="button" className="fh-icon-btn" onClick={onBack} aria-label="Back to trips">
        <IconChevronLeft size={22} />
      </button>
      <div className="fh-title">
        <h1>{title}</h1>
        <div>
          <span>{dates}</span>
          {!people && <button type="button" className={`fh-sync${syncOk ? '' : ' is-waiting'}`} onClick={onSync} aria-label={`Sync status: ${syncLabel}`}>
            {syncLabel}
          </button>}
        </div>
      </div>
      {people && (
        <button type="button" className="fh-people" onClick={onPeople} aria-label={`${people.length} people`}>
          {people.slice(0, 2).map((name, i) => (
            <i key={`${name}-${i}`} style={{ background: avatarColor(name) }}>{name[0]?.toUpperCase()}</i>
          ))}
          {people.length > 2 && <b>+{people.length - 2}</b>}
        </button>
      )}
      <button type="button" className="fh-icon-btn" onClick={onInvite} aria-label="Invite people">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20a6.5 5 0 0 1 13 0M19 8v6M16 11h6" />
        </svg>
      </button>
      {bell}
      <button type="button" className="fh-icon-btn" onClick={onMore} aria-label={`${title} options and details`}>
        <IconMoreVertical size={20} />
      </button>
    </header>
  );
}
