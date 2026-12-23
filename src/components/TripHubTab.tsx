import React, { useMemo } from 'react';
import { triggerHaptic } from '../utils/haptics';
import { useTripStore } from '../store/tripStore';
import { IconChevronRight } from './Icons';
import { SettingsSwitch } from './common/SettingsSwitch';
import type { SquircleGlow } from './common/SettingsCell';
import { avatarColorForName } from '../utils/avatarColor';
import { formatDateRange } from '../utils/dateRange';

export interface TripHubItem {
  id: string;
  icon: React.ReactNode;
  iconGlow?: SquircleGlow;
  title: string;
  subtitle?: string;
  onClick: () => void;
}

const PEOPLE_IDS = ['hub-people', 'hub-invite'];
const THIS_TRIP_IDS = ['hub-edit', 'hub-plans', 'hub-receipts', 'hub-insights', 'hub-activity', 'hub-map', 'hub-settings'];
const YOU_IDS = ['hub-mute', 'hub-live'];
const MORE_IDS = ['hub-tools', 'hub-wrapped', 'hub-manage', 'hub-switch-trip'];

function initial(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  return (name.trim()[0] ?? '?').toUpperCase();
}

function pick(items: TripHubItem[], ids: string[]): TripHubItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return ids.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

type Props = {
  tripName?: string;
  tripDestination?: string;
  coverImageUrl?: string;
  stops?: string[];
  items: TripHubItem[];
  isOnline?: boolean;
  currencySymbol?: string;
  myMemberId?: string | null;
  onOpenBalances?: () => void;
  onOpenNextUp?: () => void;
};

/**
 * Trip page: identity plus grouped settings rows.
 * Daily work stays on Home / Itinerary / Checklist / Chat. App settings stay on Me.
 */
export function TripHubTab({
  tripName,
  tripDestination,
  items,
  isOnline = true,
}: Props) {
  const activeTripId = useTripStore((s) => s.activeTripId);
  const activeTrip = useTripStore((s) => s.trips.find((t) => t.id === s.activeTripId));
  const members = useTripStore((s) => s.members);
  const setTripMuted = useTripStore((s) => s.setTripMuted);
  const isTripMuted = useTripStore((s) =>
    s.activeTripId ? s.isTripMuted(s.activeTripId) : false,
  );

  const visibleMembers = useMemo(() => {
    const trip = activeTrip;
    if (!trip) return [];
    return trip.memberIds
      .map((id) => members[id])
      .filter((m): m is NonNullable<typeof m> => Boolean(m) && !m.archived);
  }, [activeTrip, members]);

  const enrichedItems = useMemo(() => {
    return items.map((item) => {
      if (item.id === 'hub-people') {
        const n = visibleMembers.length;
        return { ...item, subtitle: `${n} traveler${n === 1 ? '' : 's'}` };
      }
      if (item.id === 'hub-invite' && activeTrip?.joinCode) {
        return { ...item, subtitle: `Code ${activeTrip.joinCode}` };
      }
      if (item.id === 'hub-mute') {
        return {
          ...item,
          title: isTripMuted ? 'Unmute alerts' : 'Mute alerts',
          subtitle: isTripMuted ? 'Silenced on this device' : 'Silence this trip',
        };
      }
      return item;
    });
  }, [items, visibleMembers.length, activeTrip?.joinCode, isTripMuted]);

  const name = tripName || activeTrip?.name || 'Trip';
  const destination = tripDestination || activeTrip?.destination || '';
  const dates = activeTrip?.startDate
    ? formatDateRange(activeTrip.startDate, activeTrip.endDate || activeTrip.startDate)
    : '';
  const identity = [
    dates,
    destination,
    `${visibleMembers.length} traveler${visibleMembers.length === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const sections = [
    { key: 'people', label: 'People', items: pick(enrichedItems, PEOPLE_IDS) },
    { key: 'this-trip', label: 'This trip', items: pick(enrichedItems, THIS_TRIP_IDS) },
    { key: 'you', label: 'You', items: pick(enrichedItems, YOU_IDS) },
    { key: 'more', label: 'More', items: pick(enrichedItems, MORE_IDS) },
  ].filter((section) => section.items.length > 0);

  return (
    <div className="trip-hub-container trip-page fade-in" data-testid="trip-hub">
      <header className="trip-page-identity">
        <h2 className="trip-page-name">{name}</h2>
        {identity ? <p className="trip-page-meta">{identity}</p> : null}
      </header>

      {!isOnline && (
        <div className="horizon-hub-offline" role="status">
          You’re offline — trip actions stay on this device until you’re back.
        </div>
      )}

      {sections.map((section) => (
        <section
          key={section.key}
          className="trip-page-section"
          aria-labelledby={`hub-sec-${section.key}`}
          data-testid={section.key === 'more' ? 'hub-more' : undefined}
        >
          <h3 id={`hub-sec-${section.key}`} className="trip-page-section-label">
            {section.label}
          </h3>
          <ul className="horizon-hub-list-card">
            {section.items.map((item) => (
              <li key={item.id}>
                {item.id === 'hub-mute' ? (
                  <HubMuteRow
                    item={item}
                    muted={isTripMuted}
                    onToggle={(next) => {
                      if (!activeTripId) return;
                      triggerHaptic('light');
                      void setTripMuted(activeTripId, next);
                    }}
                  />
                ) : (
                  <HubRow
                    item={item}
                    members={item.id === 'hub-people' ? visibleMembers : undefined}
                    joinCode={item.id === 'hub-invite' ? activeTrip?.joinCode : undefined}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function HubMuteRow({
  item,
  muted,
  onToggle,
}: {
  item: TripHubItem;
  muted: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <div className="horizon-hub-row horizon-hub-row--mute" data-testid={item.id}>
      <span className={`settings-squircle horizon-hub-row-icon squircle-${item.iconGlow ?? 'slate'}-glow`} aria-hidden="true">
        {item.icon}
      </span>
      <span className="horizon-hub-row-copy">
        <span className="horizon-hub-row-title">{item.title}</span>
        {item.subtitle ? <span className="horizon-hub-row-sub">{item.subtitle}</span> : null}
      </span>
      <SettingsSwitch checked={muted} onChange={onToggle} label={item.title} />
    </div>
  );
}

function HubRow({
  item,
  members,
  joinCode,
}: {
  item: TripHubItem;
  members?: Array<{ id: string; name: string; avatarUrl?: string | null }>;
  joinCode?: string | null;
}) {
  return (
    <button
      type="button"
      className="horizon-hub-row"
      data-testid={item.id}
      onClick={() => {
        triggerHaptic('light');
        item.onClick();
      }}
    >
      <span className={`settings-squircle horizon-hub-row-icon squircle-${item.iconGlow ?? 'teal'}-glow`} aria-hidden="true">
        {item.icon}
      </span>
      <span className="horizon-hub-row-copy">
        <span className="horizon-hub-row-title">{item.title}</span>
        {item.id === 'hub-people' && members && members.length > 0 ? (
          <span className="horizon-hub-row-meta">
            <span className="horizon-hub-avatar-stack" aria-hidden="true">
              {members.slice(0, 4).map((m) =>
                m.avatarUrl ? (
                  <img key={m.id} src={m.avatarUrl} alt="" className="horizon-hub-av" />
                ) : (
                  <span key={m.id} className="horizon-hub-av" style={{ background: avatarColorForName(m.name) }}>
                    {initial(m.name)}
                  </span>
                ),
              )}
            </span>
            <span className="horizon-hub-row-sub">{item.subtitle}</span>
          </span>
        ) : item.id === 'hub-invite' && joinCode ? (
          <span className="horizon-hub-row-meta">
            <code className="horizon-hub-code">{joinCode}</code>
            <span className="horizon-hub-row-sub">Code, link, QR</span>
          </span>
        ) : item.subtitle ? (
          <span className="horizon-hub-row-sub">{item.subtitle}</span>
        ) : null}
      </span>
      <IconChevronRight size={16} className="horizon-hub-row-chevron" aria-hidden="true" />
    </button>
  );
}
