import React, { useEffect, useMemo, useState } from 'react';
import { triggerHaptic } from '../utils/haptics';
import { useTripStore } from '../store/tripStore';
import { IconChevronRight, IconMembers, IconShare, IconPin } from './Icons';
import { SettingsSwitch } from './common/SettingsSwitch';
import type { SquircleGlow } from './common/SettingsCell';
import { useTripPhoto, COVER_WIDTH } from './TripStack';
import { avatarColorForName } from '../utils/avatarColor';
import { calculateSettlements } from '../utils/settlement';
import { formatAmount } from '../utils/currency';
import { getHubPinnedIds, toggleHubPinnedId } from '../utils/hubPinPrefs';
import { getHubNextUpLabel } from '../utils/hubNextUp';
import { getMyLocationShare, getActiveTripLocationShares } from '../services/locationShareApi';
import { MoneyText } from './MoneyText';

export interface TripHubItem {
  id: string;
  icon: React.ReactNode;
  iconGlow?: SquircleGlow;
  title: string;
  subtitle?: string;
  onClick: () => void;
}

type HubSectionId = 'tools' | 'more';

const SECTION_META: Record<HubSectionId, { label: string; order: number }> = {
  tools: { label: 'Tools', order: 0 },
  more: { label: 'More', order: 1 },
};

function sectionForItem(id: string): HubSectionId {
  if (id === 'hub-mute' || id === 'hub-settings' || id === 'hub-switch-trip' || id === 'hub-wrapped') {
    return 'more';
  }
  return 'tools';
}

/** Flutter HorizonHubTile tones (trip_hub_screen.dart). */
type HubTileTone = 'mint' | 'butter' | 'peach' | 'sky' | 'lilac';
const HUB_TILE_TONES: Record<string, HubTileTone> = {
  'hub-plans': 'sky',
  'hub-people': 'lilac',
  'hub-receipts': 'peach',
  'hub-insights': 'mint',
  'hub-invite': 'butter',
  'hub-tools': 'sky',
};
const HUB_BENTO_IDS = new Set(Object.keys(HUB_TILE_TONES));
/** List-card rows under polish (Flutter hub list after bento peel-off). */
const HUB_LIST_CARD_IDS = new Set(['hub-live', 'hub-settings', 'hub-edit', 'hub-mute', 'hub-switch-trip', 'hub-wrapped']);

function initial(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  return (name.trim()[0] ?? '?').toUpperCase();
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
 * Trip Hub — secondary trip actions.
 * Horizon (`enableHorizonUi`): destination hero, quick chips, widgets, list rows, pin.
 * Flag OFF: Calm glass tiles.
 */
export function TripHubTab({
  tripName,
  tripDestination,
  coverImageUrl,
  stops,
  items,
  isOnline = true,
  currencySymbol = '',
  myMemberId,
  onOpenBalances,
  onOpenNextUp,
}: Props) {
  const activeTripId = useTripStore((s) => s.activeTripId);
  const activeTrip = useTripStore((s) => s.trips.find((t) => t.id === s.activeTripId));
  const members = useTripStore((s) => s.members);
  const expenses = useTripStore((s) => s.expenses);
  const groupsMap = useTripStore((s) => s.groups);
  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);
  const setTripMuted = useTripStore((s) => s.setTripMuted);
  const isTripMuted = useTripStore((s) =>
    s.activeTripId ? s.isTripMuted(s.activeTripId) : false,
  );

  const isHorizonUi = isFeatureEnabled('enableHorizonUi', { tripId: activeTripId || undefined });
  const visualPolish = isHorizonUi && isFeatureEnabled('enableWebVisualPolish', { tripId: activeTripId || undefined });
  const widgetsOn = isHorizonUi && isFeatureEnabled('enableHorizonHubWidgets', { tripId: activeTripId || undefined });
  const pinOn = isHorizonUi && isFeatureEnabled('enableHorizonHubPin', { tripId: activeTripId || undefined });
  const nextUpFlag = isFeatureEnabled('enableNextUpCapsule', { tripId: activeTripId || undefined });
  const [moreOpen, setMoreOpen] = useState(false);

  const photoUrl = useTripPhoto(
    tripDestination || activeTrip?.destination,
    coverImageUrl || activeTrip?.coverImageUrl,
    tripName || activeTrip?.name,
    COVER_WIDTH,
    stops,
  );

  const visibleMembers = useMemo(() => {
    const trip = activeTrip;
    if (!trip) return [];
    return trip.memberIds
      .map((id) => members[id])
      .filter((m): m is NonNullable<typeof m> => Boolean(m) && !m.archived);
  }, [activeTrip, members]);

  const checklist = activeTrip?.checklist || [];
  const checklistTotal = checklist.length;
  const checklistDone = checklist.filter((c) => c.completed).length;

  const tripGroups = useMemo(() => {
    if (!activeTrip) return [];
    return (activeTrip.groupIds || []).map((id) => groupsMap[id]).filter(Boolean);
  }, [activeTrip, groupsMap]);

  const myNet = useMemo(() => {
    if (!activeTrip || !myMemberId) return 0;
    const { balances } = calculateSettlements(activeTrip, members, expenses, tripGroups);
    return balances.find((b) => b.memberId === myMemberId)?.balance ?? 0;
  }, [activeTrip, members, expenses, tripGroups, myMemberId]);

  const nextUpLabel = useMemo(() => {
    if (!nextUpFlag || !widgetsOn) return null;
    return getHubNextUpLabel(activeTrip?.passes);
  }, [nextUpFlag, widgetsOn, activeTrip?.passes]);

  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  useEffect(() => {
    if (!activeTripId || !pinOn) {
      setPinnedIds([]);
      return;
    }
    setPinnedIds(getHubPinnedIds(activeTripId));
  }, [activeTripId, pinOn]);

  const [liveSharing, setLiveSharing] = useState<boolean | null>(null);
  const [liveOthers, setLiveOthers] = useState(0);
  useEffect(() => {
    if (!isHorizonUi || !activeTripId) return;
    let cancelled = false;
    Promise.all([getMyLocationShare(activeTripId), getActiveTripLocationShares(activeTripId)])
      .then(([mine, active]) => {
        if (cancelled) return;
        setLiveSharing(Boolean(mine?.isSharing));
        setLiveOthers(active.filter((s) => s.memberId !== myMemberId).length);
      })
      .catch(() => {
        if (!cancelled) {
          setLiveSharing(null);
          setLiveOthers(0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isHorizonUi, activeTripId, myMemberId]);

  const enrichedItems = useMemo(() => {
    return items.map((item) => {
      if (item.id === 'hub-people') {
        const n = visibleMembers.length;
        return { ...item, subtitle: `${n} traveler${n === 1 ? '' : 's'}` };
      }
      if (item.id === 'hub-invite' && activeTrip?.joinCode) {
        return { ...item, subtitle: `Code ${activeTrip.joinCode}` };
      }
      if (item.id === 'hub-plans' && checklistTotal > 0) {
        return { ...item, subtitle: `${checklistDone} of ${checklistTotal} checklist done` };
      }
      if (item.id === 'hub-live') {
        if (liveSharing === true) {
          return {
            ...item,
            subtitle: liveOthers > 0 ? `Sharing · ${liveOthers} seeing you` : 'Sharing now',
          };
        }
        if (liveSharing === false) {
          return { ...item, subtitle: liveOthers > 0 ? `${liveOthers} sharing · you’re off` : 'Off' };
        }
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
  }, [items, visibleMembers.length, activeTrip?.joinCode, checklistDone, checklistTotal, liveSharing, liveOthers, isTripMuted]);

  const bentoItems = useMemo(
    () => (visualPolish ? enrichedItems.filter((i) => HUB_BENTO_IDS.has(i.id)) : []),
    [enrichedItems, visualPolish],
  );

  const sections = useMemo(() => {
    const tools = enrichedItems.filter((i) => {
      if (sectionForItem(i.id) !== 'tools') return false;
      // Bento tiles replace these in the list when polish is on.
      if (visualPolish && HUB_BENTO_IDS.has(i.id)) return false;
      return true;
    });
    const more = enrichedItems.filter((i) => sectionForItem(i.id) === 'more');
    const pinnedSet = new Set(pinnedIds);
    const pinned = tools.filter((i) => pinnedSet.has(i.id));
    const unpinned = tools.filter((i) => !pinnedSet.has(i.id));
    const orderedTools = [...pinned, ...unpinned];

    const out: Array<{ key: HubSectionId; label: string; items: TripHubItem[] }> = [];
    if (orderedTools.length) out.push({ key: 'tools', label: SECTION_META.tools.label, items: orderedTools });
    if (more.length) out.push({ key: 'more', label: SECTION_META.more.label, items: more });
    return out;
  }, [enrichedItems, pinnedIds, visualPolish]);

  const peopleItem = enrichedItems.find((i) => i.id === 'hub-people');
  const inviteItem = enrichedItems.find((i) => i.id === 'hub-invite');

  const handlePin = (itemId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeTripId || !pinOn) return;
    triggerHaptic('light');
    setPinnedIds(toggleHubPinnedId(activeTripId, itemId));
  };

  if (isHorizonUi) {
    const heroPrimary = tripDestination || activeTrip?.destination || tripName || activeTrip?.name;
    const showBalanceWidget = widgetsOn && Math.abs(myNet) >= 0.01;
    const showNextWidget = widgetsOn && Boolean(nextUpLabel);

    return (
      <div className="trip-hub-container horizon-hub fade-in" data-testid="horizon-hub">
        {!visualPolish ? (
          <header className="horizon-hub-hero">
            {photoUrl ? (
              <div
                className="horizon-hub-hero-media"
                style={{ backgroundImage: `url("${photoUrl}")` }}
                aria-hidden="true"
              />
            ) : (
              <div className="horizon-hub-hero-media horizon-hub-hero-media--fallback" aria-hidden="true" />
            )}
            <div className="horizon-hub-hero-scrim" aria-hidden="true" />
            <div className="horizon-hub-hero-copy">
              {heroPrimary ? <h2 className="horizon-hub-title">{heroPrimary}</h2> : null}
            </div>
          </header>
        ) : null}

        <div className="horizon-hub-body">
          {!isOnline && (
            <div className="horizon-hub-offline" role="status">
              You’re offline — Hub actions stay on this device until you’re back.
            </div>
          )}

          {/* Flutter chips when polish OFF; polish uses tinted bento tiles instead */}
          {!visualPolish && (peopleItem || inviteItem) && (
            <div className="horizon-hub-chips" role="group" aria-label="Quick actions">
              {peopleItem && (
                <button type="button" className="horizon-hub-chip" onClick={() => { triggerHaptic('light'); peopleItem.onClick(); }}>
                  <IconMembers size={16} aria-hidden="true" />
                  <span>People</span>
                  {visibleMembers.length > 0 && (
                    <span className="horizon-hub-chip-avatars" aria-hidden="true">
                      {visibleMembers.slice(0, 3).map((m) =>
                        m.avatarUrl ? (
                          <img key={m.id} src={m.avatarUrl} alt="" className="horizon-hub-chip-av" />
                        ) : (
                          <span key={m.id} className="horizon-hub-chip-av" style={{ background: avatarColorForName(m.name) }}>
                            {initial(m.name)}
                          </span>
                        ),
                      )}
                      {visibleMembers.length > 3 ? (
                        <span className="horizon-hub-chip-av horizon-hub-chip-av--more">+{visibleMembers.length - 3}</span>
                      ) : null}
                    </span>
                  )}
                </button>
              )}
              {inviteItem && (
                <button type="button" className="horizon-hub-chip horizon-hub-chip--invite" onClick={() => { triggerHaptic('light'); inviteItem.onClick(); }}>
                  <IconShare size={16} aria-hidden="true" />
                  <span>Invite</span>
                  {activeTrip?.joinCode ? <code className="horizon-hub-code">{activeTrip.joinCode}</code> : null}
                </button>
              )}
            </div>
          )}

          {visualPolish && bentoItems.length > 0 ? (
            <div className="horizon-hub-bento" role="list">
              {bentoItems.map((item) => {
                const tone = HUB_TILE_TONES[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="listitem"
                    className={`horizon-hub-tile tone-${tone}`}
                    onClick={() => {
                      triggerHaptic('light');
                      item.onClick();
                    }}
                  >
                    <span className="horizon-hub-tile-icon" aria-hidden="true">{item.icon}</span>
                    <span className="horizon-hub-tile-title">{item.title}</span>
                    {item.subtitle ? <span className="horizon-hub-tile-sub">{item.subtitle}</span> : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          {(showBalanceWidget || showNextWidget) && (
            <div
              className={`horizon-hub-widgets${showBalanceWidget && showNextWidget ? ' horizon-hub-widgets--compact' : ''}`}
            >
              {showBalanceWidget && (
                <button
                  type="button"
                  className={`horizon-hub-widget${myNet > 0 ? ' is-owed' : ' is-owe'}`}
                  onClick={() => { triggerHaptic('light'); onOpenBalances?.(); }}
                  data-testid="hub-widget-balance"
                >
                  <span className="horizon-hub-widget-label">{myNet > 0 ? 'You’re owed' : 'You owe'}</span>
                  <span className="horizon-hub-widget-value amount-mono">
                    {visualPolish
                      ? <MoneyText amount={Math.abs(myNet)} currencySymbol={currencySymbol} />
                      : formatAmount(Math.abs(myNet), currencySymbol)}
                  </span>
                </button>
              )}
              {showNextWidget && nextUpLabel && (
                <button
                  type="button"
                  className="horizon-hub-widget horizon-hub-widget--next"
                  onClick={() => { triggerHaptic('light'); onOpenNextUp?.(); }}
                  data-testid="hub-widget-nextup"
                >
                  <span className="horizon-hub-widget-label">Next up</span>
                  <span className="horizon-hub-widget-value">{nextUpLabel}</span>
                </button>
              )}
            </div>
          )}

          {visualPolish ? (
            (() => {
              const listItems = enrichedItems.filter(
                (i) => HUB_LIST_CARD_IDS.has(i.id) && !HUB_BENTO_IDS.has(i.id),
              );
              if (!listItems.length) return null;
              return (
                <ul className="horizon-hub-list-card" data-testid="horizon-hub-list-card">
                  {listItems.map((item) => (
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
                          pinned={false}
                          showPin={false}
                          onPin={handlePin}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              );
            })()
          ) : (
            sections.map((section) => {
              if (section.key === 'more' && !moreOpen) {
                return (
                  <button
                    key="hub-more-toggle"
                    type="button"
                    className="horizon-hub-more-toggle"
                    aria-expanded={false}
                    onClick={() => {
                      triggerHaptic('light');
                      setMoreOpen(true);
                    }}
                  >
                    More tools
                  </button>
                );
              }
              return (
                <section key={section.key} className="horizon-hub-section" aria-labelledby={`hub-sec-${section.key}`}>
                  <h3 id={`hub-sec-${section.key}`} className="horizon-hub-section-label">
                    {section.key === 'more' ? (
                      <button
                        type="button"
                        className="horizon-hub-more-heading"
                        aria-expanded={moreOpen}
                        onClick={() => {
                          triggerHaptic('light');
                          setMoreOpen(false);
                        }}
                      >
                        More tools
                      </button>
                    ) : (
                      section.label
                    )}
                  </h3>
                  <ul className="horizon-hub-list">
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
                            pinned={pinOn && pinnedIds.includes(item.id)}
                            showPin={pinOn && section.key === 'tools'}
                            onPin={handlePin}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="trip-hub-container fade-in">
      {photoUrl && (
        <div
          className="trip-hub-ambient-backdrop"
          style={{ backgroundImage: `url("${photoUrl}")` }}
          aria-hidden="true"
        />
      )}
      <div className="trip-hub-content">
        {(tripName || tripDestination) && (
          <div className="hub-route-card">
            {tripName && <h2 className="hub-route-title">{tripName}</h2>}
            {tripDestination && <p className="hub-route-dest">{tripDestination}</p>}
          </div>
        )}
        <div className="hub-tile-grid">
          {items.map((item) => (
            <HubTile key={item.id} item={item} />
          ))}
        </div>
      </div>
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
  pinned,
  showPin,
  onPin,
}: {
  item: TripHubItem;
  members?: Array<{ id: string; name: string; avatarUrl?: string | null }>;
  joinCode?: string | null;
  pinned?: boolean;
  showPin?: boolean;
  onPin?: (id: string, e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      className={`horizon-hub-row${pinned ? ' is-pinned' : ''}`}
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
      {showPin && onPin ? (
        <span
          role="button"
          tabIndex={0}
          className={`horizon-hub-pin${pinned ? ' is-on' : ''}`}
          aria-label={pinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
          aria-pressed={pinned}
          onClick={(e) => onPin(item.id, e)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onPin(item.id, e as unknown as React.MouseEvent);
            }
          }}
        >
          <IconPin size={14} aria-hidden="true" />
        </span>
      ) : null}
      <IconChevronRight size={16} className="horizon-hub-row-chevron" aria-hidden="true" />
    </button>
  );
}

function HubTile({ item }: { item: TripHubItem }) {
  return (
    <button
      type="button"
      className="glass-card hub-tile-btn"
      data-testid={item.id}
      onClick={() => {
        triggerHaptic('light');
        item.onClick();
      }}
    >
      <div className={`settings-squircle squircle-${item.iconGlow ?? 'teal'}-glow`} aria-hidden="true">
        {item.icon}
      </div>
      <span className="hub-tile-title">{item.title}</span>
      {item.subtitle ? <span className="hub-tile-sub">{item.subtitle}</span> : null}
    </button>
  );
}
