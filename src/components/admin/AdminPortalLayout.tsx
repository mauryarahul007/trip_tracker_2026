import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Category, Trip, Expense, Member } from '../../types';
import type { AdminUserRow, AuditLogEntry, DevicePlatformCount, NotificationStats } from '../../types/admin';
import type { BugRecord } from '../../services/bugApi';
import { useTripStore } from '../../store/tripStore';
import { useAuthStore } from '../../store/authStore';
import {
  fetchAllExpensesForTrips,
  fetchAllProfilesForAdmin,
  fetchAuditLogs,
  fetchDevicePlatformCounts,
  fetchNotificationStats,
  fetchRecycledExpenseCount,
  fetchSuperadminIds,
} from '../../services/tripApi';
import { fetchBugs } from '../../services/bugApi';
import { fetchFeatures, type FeatureRecord } from '../../services/featureApi';
import { IconRefresh, IconSearch } from '../Icons';
import { ConfirmDialog, type ConfirmRequest } from '../ConfirmDialog';
import { formatRelativeTime } from '../../utils/relativeTime';
import { initialsFrom } from '../../utils/initials';
import { useHistoryBack } from '../../utils/useHistoryBack';
import { useEscapeKey } from '../../utils/useEscapeKey';
// Each admin tab only ever renders one at a time (see the activeTab
// switches in <main> below) -- lazy per sub-page so opening the Ops Deck
// to check one tab doesn't also download the other seven's code (~2.9k
// lines combined) up front.
const AdminCommandCenterPage = lazy(() => import('./AdminCommandCenterPage').then((m) => ({ default: m.AdminCommandCenterPage })));
const AdminFlagsPage = lazy(() => import('./AdminFlagsPage').then((m) => ({ default: m.AdminFlagsPage })));
const AdminAnalyticsPage = lazy(() => import('./AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage })));
const AdminTripsPage = lazy(() => import('./AdminTripsPage').then((m) => ({ default: m.AdminTripsPage })));
const AdminUsersPage = lazy(() => import('./AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })));
const AdminAuditPage = lazy(() => import('./AdminAuditPage').then((m) => ({ default: m.AdminAuditPage })));
const AdminFeaturesPage = lazy(() => import('./AdminFeaturesPage').then((m) => ({ default: m.AdminFeaturesPage })));
const AdminToolsPage = lazy(() => import('./AdminToolsPage').then((m) => ({ default: m.AdminToolsPage })));
const SuperAdminBugTracker = lazy(() => import('../SuperAdminBugTracker').then((m) => ({ default: m.SuperAdminBugTracker })));
import './ops-deck.css';

function AdminTabLoadingFallback() {
  return (
    <div aria-hidden="true">
      <div className="ops-skeleton-row">
        <div className="ops-skeleton-block" style={{ height: 76 }} />
        <div className="ops-skeleton-block" style={{ height: 76 }} />
        <div className="ops-skeleton-block" style={{ height: 76 }} />
        <div className="ops-skeleton-block" style={{ height: 76 }} />
      </div>
      <div className="ops-skeleton-block" style={{ height: 160, marginBottom: 12 }} />
      <div className="ops-skeleton-block" style={{ height: 160 }} />
    </div>
  );
}

interface Props {
  trips: Trip[];
  members: Record<string, Member>;
  categories: Category[];
  activeTab: AdminTab;
  onActiveTabChange: (tab: AdminTab) => void;
  onExitToTravelerApp?: () => void;
  onInspectTrip?: (tripId: string) => void;
}

export type AdminTab = 'command' | 'flags' | 'analytics' | 'trips' | 'users' | 'audit' | 'features' | 'bugs' | 'tools';

type Section = { id: AdminTab; label: string; code: string };

// Grouped by what a superadmin is actually doing, not by build order --
// codes run #00-#08 top to bottom in the order the rail shows them.
// replaces the previous flat 7-item list where Flags, Analytics and Tools
// all sat at the same level with no relationship to each other.
const SECTION_GROUPS: { label: string; items: Section[] }[] = [
  {
    label: 'Overview',
    items: [
      { id: 'command', label: 'Command Center', code: '#00' },
      { id: 'analytics', label: 'Analytics', code: '#01' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'flags', label: 'Flags', code: '#02' },
      { id: 'trips', label: 'Trips', code: '#03' },
      { id: 'features', label: 'Features', code: '#04' },
      { id: 'bugs', label: 'Bugs', code: '#05' },
    ],
  },
  {
    label: 'People',
    items: [
      { id: 'users', label: 'Users', code: '#06' },
      { id: 'audit', label: 'Audit', code: '#07' },
    ],
  },
  { label: 'System', items: [{ id: 'tools', label: 'Tools', code: '#08' }] },
];

const SECTIONS: Section[] = SECTION_GROUPS.flatMap((g) => g.items);

type FleetKey =
  | 'bugs'
  | 'recycledCount'
  | 'users'
  | 'superadminIds'
  | 'features'
  | 'auditLogs'
  | 'expenses'
  | 'platformCounts'
  | 'notificationStats';

const TABS_NEEDING_EXPENSES: AdminTab[] = ['command', 'analytics', 'trips', 'tools'];

function keysForTab(tab: AdminTab): FleetKey[] {
  const shell: FleetKey[] = ['bugs', 'recycledCount'];
  switch (tab) {
    case 'command':
      return [...shell, 'users', 'features', 'auditLogs', 'expenses'];
    case 'analytics':
      return [...shell, 'expenses', 'users', 'platformCounts', 'notificationStats'];
    case 'trips':
      return [...shell, 'expenses'];
    case 'users':
      return [...shell, 'users', 'superadminIds'];
    case 'audit':
      return [...shell, 'auditLogs', 'users'];
    case 'features':
      return [...shell, 'features'];
    case 'tools':
      return [...shell, 'expenses'];
    case 'bugs':
    case 'flags':
    default:
      return shell;
  }
}

const SECTION_GLYPHS: Record<AdminTab, string> = {
  command: '⚡',
  flags: '🚩',
  analytics: '📈',
  trips: '🧭',
  users: '👥',
  audit: '📜',
  features: '✨',
  bugs: '🐛',
  tools: '🛠️',
};

type JumpResult = { kind: 'Section' | 'Action' | 'Trip' | 'User' | 'Bug'; label: string; sublabel: string; onSelect: () => void };

function useIstClock() {
  const [clock, setClock] = useState('--:--:-- IST');
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const timeStr = d.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
      setClock(`${timeStr} IST`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return clock;
}

export function AdminPortalLayout({
  trips,
  members,
  categories,
  activeTab,
  onActiveTabChange,
  onExitToTravelerApp,
  onInspectTrip,
}: Props) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [bugs, setBugs] = useState<BugRecord[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [platformCounts, setPlatformCounts] = useState<DevicePlatformCount[]>([]);
  const [superadminIds, setSuperadminIds] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notificationStats, setNotificationStats] = useState<NotificationStats>({ totalCount: 0, readCount: 0, last7dCount: 0 });
  const [recycledCount, setRecycledCount] = useState(0);
  const [features, setFeatures] = useState<FeatureRecord[]>([]);
  const [showSectionSwitcher, setShowSectionSwitcher] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [justSynced, setJustSynced] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const activeDockPillRef = useRef<HTMLButtonElement | null>(null);
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileProfileOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setMobileProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [mobileProfileOpen]);
  const lockSuperadmin = useTripStore((s) => s.lockSuperadmin);
  const signOut = useAuthStore((s) => s.signOut);
  const userDisplayName = useTripStore((s) => s.userDisplayName) || 'Superadmin';
  const superadminEmail = useAuthStore((s) => s.session?.user.email) || 'superadmin@triptracker.local';
  const clock = useIstClock();

  const fetchedRef = useRef(new Set<FleetKey>());
  // Counts first-time fetches in flight. While the current tab's data has
  // never arrived, the panel shows a skeleton instead of pages full of zeros
  // and "nothing yet" states that were really still loading.
  const [firstLoads, setFirstLoads] = useState(0);
  const tripsRef = useRef(trips);
  tripsRef.current = trips;

  const markSynced = () => {
    setLastSyncedAt(Date.now());
    setJustSynced(true);
    setTimeout(() => setJustSynced(false), 1200);
  };

  const fetchKeys = useCallback((keys: FleetKey[], force = false) => {
    const toFetch = force ? keys : keys.filter((k) => !fetchedRef.current.has(k));
    if (toFetch.length === 0) return Promise.resolve();
    toFetch.forEach((k) => fetchedRef.current.add(k));

    const tripIds = tripsRef.current.map((t) => t.id);
    const jobs: Promise<unknown>[] = [];
    if (toFetch.includes('bugs')) jobs.push(fetchBugs().then(setBugs).catch(() => setBugs([])));
    if (toFetch.includes('users')) jobs.push(fetchAllProfilesForAdmin().then(setUsers).catch(() => setUsers([])));
    if (toFetch.includes('platformCounts')) jobs.push(fetchDevicePlatformCounts().then(setPlatformCounts).catch(() => setPlatformCounts([])));
    if (toFetch.includes('superadminIds')) jobs.push(fetchSuperadminIds().then(setSuperadminIds).catch(() => setSuperadminIds([])));
    if (toFetch.includes('auditLogs')) jobs.push(fetchAuditLogs().then(setAuditLogs).catch(() => setAuditLogs([])));
    if (toFetch.includes('notificationStats')) jobs.push(fetchNotificationStats().then(setNotificationStats).catch(() => {}));
    if (toFetch.includes('recycledCount')) jobs.push(fetchRecycledExpenseCount().then(setRecycledCount).catch(() => {}));
    if (toFetch.includes('features')) jobs.push(fetchFeatures().then(setFeatures).catch(() => setFeatures([])));
    if (toFetch.includes('expenses')) {
      if (tripIds.length === 0) {
        setExpenses([]);
      } else {
        jobs.push(fetchAllExpensesForTrips(tripIds).then(setExpenses).catch(() => setExpenses([])));
      }
    }
    if (!force) setFirstLoads((n) => n + 1);
    return Promise.all(jobs)
      .then(markSynced)
      .finally(() => {
        if (!force) setFirstLoads((n) => n - 1);
      });
  }, []);

  // Load only what the current tab needs. Refresh-all still refetches every
  // key that has already been seen, plus the current tab.
  useEffect(() => {
    void fetchKeys(keysForTab(activeTab));
  }, [activeTab, fetchKeys]);

  const tripIdsKey = trips.map((t) => t.id).join(',');
  const tripIdsReady = useRef(false);
  useEffect(() => {
    if (!tripIdsReady.current) {
      tripIdsReady.current = true;
      return;
    }
    fetchedRef.current.delete('expenses');
    if (TABS_NEEDING_EXPENSES.includes(activeTab) && tripIdsKey) {
      void fetchKeys(['expenses'], true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripIdsKey]);

  const reloadFleetData = () => fetchKeys(keysForTab(activeTab), true);

  const reloadBugs = () => {
    fetchedRef.current.delete('bugs');
    return fetchKeys(['bugs'], true);
  };

  // Keeps the "synced Xs ago" note fresh without a full clock — a
  // lightweight re-render tick, not a new timestamp source.
  const [, forceSyncNoteTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => forceSyncNoteTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  const handleRefreshAll = async () => {
    setIsRefreshing(true);
    try {
      const seen = Array.from(fetchedRef.current);
      const keys = Array.from(new Set([...seen, ...keysForTab(activeTab)]));
      await fetchKeys(keys, true);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleAdminLogout = async () => {
    lockSuperadmin();
    await signOut();
  };

  const currentSection = SECTIONS.find((s) => s.id === activeTab) ?? SECTIONS[0];

  // Switching sections should land at the top of the new one, not wherever
  // the scroll happened to be on the previous section's (independently
  // scrollable) panel.
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    activeDockPillRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [activeTab]);

  // Real fleet-state signal for the top bar lamp, replacing a lamp that
  // always read "ALL SYSTEMS NOMINAL" regardless of what was actually
  // happening.
  const criticalBugCount = bugs.filter((b) => b.severity === 'critical' && b.status !== 'resolved' && b.status !== 'wont_fix').length;
  const groundedTripCount = trips.filter((t) => t.frozen).length;
  const health =
    criticalBugCount > 0
      ? { ok: false, label: `${criticalBugCount} critical case${criticalBugCount === 1 ? '' : 's'} open` }
      : groundedTripCount > 0
        ? { ok: false, label: `${groundedTripCount} trip${groundedTripCount === 1 ? '' : 's'} grounded` }
        : { ok: true, label: 'All systems nominal' };

  // Global jump search / Command Palette: find a trip, user, bug case, or section
  const [jumpQuery, setJumpQuery] = useState('');
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpIndex, setJumpIndex] = useState(0);
  const cmdkInputRef = useRef<HTMLInputElement>(null);

  // Concept 4 Mini-rail state (persisted)
  const [railCollapsed, setRailCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ops-deck-rail-collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleRailCollapsed = () => {
    setRailCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('ops-deck-rail-collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Stack navigation: close jump menu first, then return to command center.
  // The section switcher sheet deliberately has no history-back entry of its
  // own: selecting a row from Command Center closes the sheet AND pushes the
  // "leaving Command Center" entry (below) in the same tick. That push is
  // synchronous (pushState) while a back-close here would be async
  // (history.back()'s popstate lands on a later task), racing it and
  // corrupting the nav stack -- on mobile (the only place this sheet is
  // used) that raced back() reliably stranded the tab on Command Center.
  // Backdrop tap, the Close button and Escape still close the sheet.
  useHistoryBack(jumpOpen, () => setJumpOpen(false));
  useHistoryBack(activeTab !== 'command', () => onActiveTabChange('command'));

  useEscapeKey(showSectionSwitcher, () => setShowSectionSwitcher(false));
  useEscapeKey(jumpOpen, () => setJumpOpen(false));
  // ConfirmDialog owns its own Back/Escape stack

  // Global Cmd+K / Ctrl+K keyboard shortcut & Cmd+\ / Ctrl+\ rail toggle
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        cmdkInputRef.current?.focus();
        setJumpOpen(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        toggleRailCollapsed();
      }
      if (e.key === 'Escape') {
        setJumpOpen(false);
        cmdkInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const jumpResults = useMemo<JumpResult[]>(() => {
    const q = jumpQuery.trim().toLowerCase();
    const results: JumpResult[] = [];

    // Section shortcuts
    SECTIONS
      .filter((s) => !q || s.label.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((s) =>
        results.push({
          kind: 'Section',
          label: `${s.code} · ${s.label}`,
          sublabel: 'Ops section',
          onSelect: () => onActiveTabChange(s.id),
        })
      );

    if (!q) {
      // Default quick actions when query is empty
      results.push({
        kind: 'Action',
        label: 'Refresh all fleet data',
        sublabel: 'Sync all metrics, users & trips',
        onSelect: () => void handleRefreshAll(),
      });
      return results;
    }

    trips
      .filter((t) => t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((t) =>
        results.push({
          kind: 'Trip',
          label: t.name,
          sublabel: `${t.baseCurrency} · ${t.archived ? 'Archived' : t.frozen ? 'Grounded' : 'Active'}`,
          onSelect: () => {
            onActiveTabChange('trips');
            if (onInspectTrip) onInspectTrip(t.id);
          },
        })
      );

    users
      .filter((u) => u.email.toLowerCase().includes(q) || (u.displayName || '').toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((u) =>
        results.push({
          kind: 'User',
          label: u.displayName || u.email,
          sublabel: `${u.email} · ${u.banned ? 'Suspended' : 'Active'}`,
          onSelect: () => onActiveTabChange('users'),
        })
      );

    bugs
      .filter((b) => b.id.toLowerCase().includes(q) || b.title.toLowerCase().includes(q) || b.category.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((b) =>
        results.push({
          kind: 'Bug',
          label: `${b.id} — ${b.title}`,
          sublabel: `${b.severity.toUpperCase()} · ${b.status}`,
          onSelect: () => onActiveTabChange('bugs'),
        })
      );

    return results.slice(0, 8);
  }, [jumpQuery, trips, users, bugs, onActiveTabChange, onInspectTrip]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!jumpOpen || jumpResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setJumpIndex((prev) => (prev + 1) % jumpResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setJumpIndex((prev) => (prev - 1 + jumpResults.length) % jumpResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = jumpResults[jumpIndex] || jumpResults[0];
      if (target) {
        target.onSelect();
        setJumpQuery('');
        setJumpOpen(false);
        cmdkInputRef.current?.blur();
      }
    }
  };

  return (
    <div className="ops-deck ops-shell">
      <div className="ops-vitals-app">
        <div className="ops-layout" data-rail-collapsed={railCollapsed}>
          <nav className="ops-rail" data-collapsed={railCollapsed} aria-label="Ops sections">
            <div className="ops-vitals-brand">
              <div className="ops-glyph">TT</div>
              <div>
                <h1>Trip Tracker</h1>
                <div className="ops-sub">Ops Deck</div>
              </div>
            </div>

            <button
              type="button"
              className="ops-rail-toggle-btn"
              onClick={toggleRailCollapsed}
              title={railCollapsed ? 'Expand sidebar (Ctrl+\\)' : 'Collapse sidebar (Ctrl+\\)'}
              aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <span>{railCollapsed ? '⇥' : '⇤'}</span>
              <span className="toggle-text">{railCollapsed ? 'Expand' : 'Collapse'}</span>
            </button>

            {SECTION_GROUPS.map((group) => (
              <div className="ops-rail-group" key={group.label}>
                <div className="ops-rail-label">{group.label}</div>
                {group.items.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="ops-switch-item"
                    data-current={activeTab === s.id}
                    onClick={() => onActiveTabChange(s.id)}
                    title={`${s.label} (${s.code})`}
                  >
                    <span className="ops-lamp" />
                    <span className="ops-rail-glyph">{SECTION_GLYPHS[s.id] || '•'}</span>
                    <span>
                      <span className="ops-lbl">{s.label}</span>
                      <span className="ops-code">{s.code}</span>
                    </span>
                    {s.id === 'bugs' && criticalBugCount > 0 && (
                      <span className="ops-rail-item-count" title={`${criticalBugCount} critical case(s) open`}>
                        {criticalBugCount}
                      </span>
                    )}
                    {s.id === 'tools' && recycledCount > 0 && <span className="ops-rail-item-flag" title={`${recycledCount} item(s) in recycle bin`} />}
                  </button>
                ))}
              </div>
            ))}

            <div className="ops-vitals-promo">
              {recycledCount > 0 ? (
                <>
                  <p>{recycledCount} item{recycledCount === 1 ? '' : 's'} sitting in the recycle bin</p>
                  <button type="button" onClick={() => onActiveTabChange('tools')}>Review now</button>
                </>
              ) : (
                <>
                  <p>Fleet running clean &mdash; nothing pending cleanup</p>
                  <button type="button" disabled={isRefreshing} onClick={() => void handleRefreshAll()}>
                    {isRefreshing ? 'Refreshing…' : 'Refresh data'}
                  </button>
                </>
              )}
            </div>

            <div className="ops-vitals-who">
              <div className="ops-vitals-who-avatar">{initialsFrom(userDisplayName)}</div>
              <div>
                <b>{userDisplayName}</b>
                <span>{superadminEmail}</span>
              </div>
            </div>
          </nav>

          <div className="ops-vitals-main">
            <div className="ops-vitals-topbar">
              {/* Mobile Single-Row Brand & Section Title (<= 760px) */}
              <div className="ops-mobile-top-brand">
                <div className="ops-glyph" style={{ width: '28px', height: '28px', fontSize: '11px' }}>TT</div>
                <div className="ops-mobile-title-wrap">
                  <span className="ops-mobile-section-name">{currentSection.label}</span>
                  <span className="ops-mobile-section-code">{currentSection.code}</span>
                </div>
              </div>

              {/* Mobile Right Action Cluster: Status dot + Sync + Avatar Menu */}
              <div className="ops-mobile-top-actions">
                <span
                  className={`ops-health-dot ${health.ok ? 'ok' : 'warn'}`}
                  title={health.label}
                  style={{ width: '8px', height: '8px', borderRadius: '50%', background: health.ok ? '#10B981' : '#F59E0B', boxShadow: health.ok ? '0 0 8px #10B981' : '0 0 8px #F59E0B', flexShrink: 0 }}
                />
                <button
                  type="button"
                  className="ops-btn"
                  style={{ padding: '6px 8px', borderRadius: '9999px', minWidth: '32px', height: '32px' }}
                  disabled={isRefreshing}
                  onClick={() => void handleRefreshAll()}
                  title="Sync fleet telemetry"
                >
                  <IconRefresh size={14} className={isRefreshing ? 'ops-spin' : undefined} />
                </button>
                <button
                  type="button"
                  className={`ops-mobile-avatar-btn ${mobileProfileOpen ? 'active' : ''}`}
                  onClick={() => setMobileProfileOpen((v) => !v)}
                  aria-expanded={mobileProfileOpen}
                  aria-haspopup="menu"
                  title={`${userDisplayName} (${superadminEmail}) - Tap for options`}
                >
                  {initialsFrom(userDisplayName)}
                </button>

                {mobileProfileOpen && (
                  <div className="ops-mobile-profile-menu" ref={profileMenuRef} role="menu">
                    <div className="ops-mobile-profile-user">
                      <div className="ops-vitals-who-avatar">{initialsFrom(userDisplayName)}</div>
                      <div>
                        <div className="ops-mobile-user-name">{userDisplayName}</div>
                        <div className="ops-mobile-user-email">{superadminEmail}</div>
                      </div>
                    </div>
                    <div className="ops-mobile-profile-divider" />
                    <div className="ops-mobile-profile-meta">
                      <span className={`ops-health-pill ${health.ok ? 'ok' : 'warn'}`}>
                        <span className="dot" /> <span className="label">{health.label}</span>
                      </span>
                      <span className="ops-mobile-ist-time">{clock}</span>
                    </div>
                    <div className="ops-mobile-profile-divider" />
                    {onExitToTravelerApp && (
                      <button
                        type="button"
                        className="ops-btn"
                        style={{ width: '100%', justifyContent: 'center', marginBottom: '8px' }}
                        onClick={() => {
                          setMobileProfileOpen(false);
                          onExitToTravelerApp();
                        }}
                      >
                        <span>✈️</span> Preview Traveler View
                      </button>
                    )}
                    <button
                      type="button"
                      className="ops-btn ops-btn-ghost"
                      style={{ width: '100%', justifyContent: 'center', marginBottom: '8px', fontSize: '11.5px' }}
                      onClick={() => {
                        setMobileProfileOpen(false);
                        setShowSectionSwitcher(true);
                      }}
                    >
                      <span>📜</span> Full Section Index
                    </button>
                    <button
                      type="button"
                      className="ops-btn ops-btn-danger"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => {
                        setMobileProfileOpen(false);
                        void handleAdminLogout();
                      }}
                    >
                      <span>🔒</span> Lock &amp; Logout
                    </button>
                  </div>
                )}
              </div>

              {/* Desktop Command Palette (Shown on desktop) */}
              <div className="ops-cmdk-wrap">
                <div className="ops-cmdk" onClick={() => cmdkInputRef.current?.focus()}>
                  <IconSearch size={15} className="icon-sm" style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                  <input
                    ref={cmdkInputRef}
                    type="text"
                    placeholder="Search or jump (⌘K / Ctrl+K)..."
                    value={jumpQuery}
                    onChange={(e) => {
                      setJumpQuery(e.target.value);
                      setJumpIndex(0);
                    }}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setJumpOpen(true)}
                    onBlur={() => setTimeout(() => setJumpOpen(false), 200)}
                  />
                  <span className="ops-cmdk-kbd">⌘K</span>
                </div>
                {jumpOpen && (
                  <div className="ops-cmdk-results">
                    {jumpResults.length === 0 ? (
                      <div className="ops-cmdk-empty">No matching trip, user, section or case for &ldquo;{jumpQuery}&rdquo;.</div>
                    ) : (
                      jumpResults.map((r, i) => (
                        <button
                          key={`${r.kind}-${i}`}
                          type="button"
                          className={`ops-cmdk-row ${i === jumpIndex ? 'selected' : ''}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            r.onSelect();
                            setJumpQuery('');
                            setJumpOpen(false);
                          }}
                          onMouseEnter={() => setJumpIndex(i)}
                        >
                          <span className={`kind kind-${r.kind.toLowerCase()}`}>{r.kind}</span>
                          <span style={{ minWidth: 0, overflow: 'hidden' }}>
                            <span style={{ display: 'block', fontSize: '12.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span>
                            <span style={{ display: 'block', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{r.sublabel}</span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <div className="ops-status-right">
                <div className={`ops-health-pill ${health.ok ? 'ok' : 'warn'}`}>
                  <span className="dot" /> <span className="label">{health.label}</span>
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>{clock}</div>
                {lastSyncedAt && (
                  <span className="ops-sync-note" data-pulsing={justSynced}>
                    synced {formatRelativeTime(new Date(lastSyncedAt).toISOString())}
                  </span>
                )}
                {onExitToTravelerApp && (
                  <button type="button" className="ops-btn" onClick={onExitToTravelerApp}>
                    Preview Traveler View
                  </button>
                )}
                <button type="button" className="ops-btn ops-btn-danger" onClick={handleAdminLogout}>
                  Lock &amp; Logout
                </button>
              </div>
            </div>

        <main className="ops-panel" ref={panelRef}>
          <Suspense fallback={<AdminTabLoadingFallback />}>
          {firstLoads > 0 && activeTab !== 'flags' ? <AdminTabLoadingFallback /> : <>
          {activeTab === 'command' && (
            <AdminCommandCenterPage
              trips={trips}
              bugs={bugs}
              features={features}
              users={users}
              auditLogs={auditLogs}
              health={health}
              expenses={expenses}
              members={members}
              categories={categories}
              onNavigate={onActiveTabChange}
              onRefresh={handleRefreshAll}
              isRefreshing={isRefreshing}
              onExitToTravelerApp={onExitToTravelerApp}
            />
          )}
          {activeTab === 'flags' && (
            <AdminFlagsPage trips={trips} members={members} onRequestConfirm={setConfirmRequest} />
          )}
          {activeTab === 'analytics' && (
            <AdminAnalyticsPage
              trips={trips}
              expenses={expenses}
              members={members}
              categories={categories}
              bugs={bugs}
              users={users}
              auditLogs={auditLogs}
              platformCounts={platformCounts}
              notificationStats={notificationStats}
              recycledCount={recycledCount}
              onRefresh={handleRefreshAll}
              isRefreshing={isRefreshing}
            />
          )}
          {activeTab === 'trips' && (
            <AdminTripsPage
              trips={trips}
              expenses={expenses}
              members={members}
              onInspectTrip={onInspectTrip}
              onRefresh={handleRefreshAll}
              isRefreshing={isRefreshing}
              onRequestConfirm={setConfirmRequest}
            />
          )}
          {activeTab === 'users' && (
            <AdminUsersPage
              users={users}
              trips={trips}
              superadminIds={superadminIds}
              onUsersChanged={reloadFleetData}
              onRefresh={handleRefreshAll}
              isRefreshing={isRefreshing}
              onRequestConfirm={setConfirmRequest}
            />
          )}
          {activeTab === 'audit' && (
            <AdminAuditPage
              logs={auditLogs}
              trips={trips}
              users={users}
              onLogsChanged={reloadFleetData}
              onRefresh={handleRefreshAll}
              isRefreshing={isRefreshing}
              onRequestConfirm={setConfirmRequest}
            />
          )}
          {activeTab === 'features' && <AdminFeaturesPage features={features} onFeaturesChanged={reloadFleetData} />}
          {activeTab === 'bugs' && (
            <SuperAdminBugTracker
              embedded
              isAdmin
              bugs={bugs}
              skipFetch
              onRequestConfirm={setConfirmRequest}
              onBugsChanged={reloadBugs}
            />
          )}
          {activeTab === 'tools' && (
            <AdminToolsPage
              categories={categories}
              trips={trips}
              expenses={expenses}
              onRefresh={handleRefreshAll}
              isRefreshing={isRefreshing}
              onRequestConfirm={setConfirmRequest}
            />
          )}
          </>}
          </Suspense>
        </main>

        {/* Concept 4: Liquid Velvet OLED Floating Dock - Persistent Across All Admin Pages */}
        <nav className="ops-floating-action-rail" role="toolbar" aria-label="Quick Section Navigation Dock">
          {SECTIONS.map((s) => {
            const isActive = activeTab === s.id;
            const isBugWithCritical = s.id === 'bugs' && criticalBugCount > 0;
            const isToolsWithRecycled = s.id === 'tools' && recycledCount > 0;
            const displayLabel = s.id === 'command' ? 'Command' : s.label;
            return (
              <button
                key={s.id}
                ref={isActive ? activeDockPillRef : undefined}
                type="button"
                className={`ops-action-rail-pill ${isActive ? 'active' : ''}`}
                onClick={() => onActiveTabChange(s.id)}
                title={`${s.code} ${s.label}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="ops-action-rail-glyph">{SECTION_GLYPHS[s.id] || '•'}</span>
                <span className="ops-action-rail-label">{displayLabel}</span>
                {isBugWithCritical && (
                  <span className="ops-action-rail-badge danger" title={`${criticalBugCount} critical case(s) open`}>
                    {criticalBugCount}
                  </span>
                )}
                {isToolsWithRecycled && (
                  <span className="ops-action-rail-badge warn" title={`${recycledCount} item(s) in recycle bin`}>
                    {recycledCount}
                  </span>
                )}
              </button>
            );
          })}
          <div className="ops-action-rail-sep" />
          <button
            type="button"
            className="ops-action-rail-pill ops-action-rail-pill-aux"
            disabled={isRefreshing}
            onClick={() => void handleRefreshAll()}
            title="Sync fleet metrics & telemetry"
          >
            <IconRefresh size={13} className={isRefreshing ? 'ops-spin' : undefined} />
            <span className="ops-action-rail-label">Sync</span>
          </button>
          {onExitToTravelerApp && (
            <button
              type="button"
              className="ops-action-rail-pill ops-action-rail-pill-aux"
              onClick={onExitToTravelerApp}
              title="Return to Traveler App view"
            >
              <span className="ops-action-rail-glyph">✈️</span>
              <span className="ops-action-rail-label">Traveler</span>
            </button>
          )}
        </nav>
          </div>
        </div>
      </div>

      {showSectionSwitcher && (
        <div className="ops-overlay" onClick={() => setShowSectionSwitcher(false)}>
          <div className="ops-sheet fade-in" style={{ maxWidth: '360px', padding: '18px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ fontFamily: 'var(--display)', fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Switch Section
              </h3>
              <button type="button" onClick={() => setShowSectionSwitcher(false)} className="ops-btn" style={{ padding: '6px 10px' }}>
                Close
              </button>
            </div>
            <div className="ops-switcher-list" role="listbox">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="option"
                  aria-selected={activeTab === s.id}
                  className="ops-switcher-row"
                  data-current={activeTab === s.id}
                  onClick={() => {
                    onActiveTabChange(s.id);
                    setShowSectionSwitcher(false);
                  }}
                >
                  <span className="ops-lamp" />
                  <span className="ops-switcher-row-code">{s.code}</span>
                  <span className="ops-switcher-row-label">{s.label}</span>
                  {s.id === 'bugs' && criticalBugCount > 0 && (
                    <span className="ops-rail-item-count" title={`${criticalBugCount} critical case(s) open`}>
                      {criticalBugCount}
                    </span>
                  )}
                  {activeTab === s.id && <span className="ops-switcher-row-current">CURRENT</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {confirmRequest && (
        <ConfirmDialog request={confirmRequest} onCancel={() => setConfirmRequest(null)} />
      )}
    </div>
  );
}
