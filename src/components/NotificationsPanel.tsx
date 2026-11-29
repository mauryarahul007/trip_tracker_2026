import React, { useEffect, useRef, useState } from 'react';
import type { AppNotification } from '../types';
import { groupNotificationBursts, isMoneyNotification } from '../utils/notificationGroups';
import type { ConfirmRequest } from './ConfirmDialog';
import { useNotificationsStore } from '../store/notificationsStore';
import { useTripStore } from '../store/tripStore';
import { useHistoryBack } from '../utils/useHistoryBack';
import { getWebNotificationPermission, isWebNotificationSupported, requestWebNotificationPermission } from '../utils/webNotifications';
import { renderNotificationBody, getNotificationHeadline } from '../utils/notificationText';
import { horizonActivityFallbackSub, horizonActivityLine } from '../utils/horizonActivityLine';
import { avatarColorForName } from '../utils/avatarColor';
import { initial } from '../utils/initials';
import { useFocusTrap } from '../hooks/useFocusTrap';
import {
  IconClose,
  IconTrash,
  IconCheck,
  IconCheckCircle,
  IconExpenses,
  IconMembers,
  IconBell,
  IconEdit,
  IconSparkles,
  IconMail,
  IconRotateCcw,
} from './Icons';


function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay === 1) return 'yesterday';
  return `${diffDay}d ago`;
}

export function getNotificationMeta(type?: string): { icon: React.ReactNode; colorClass: string } {
  switch (type) {
    case 'expense_refunded':
      return { icon: <IconRotateCcw size={17} />, colorClass: 'squircle-emerald' };
    case 'expense_added':
      return { icon: <IconExpenses size={17} />, colorClass: 'squircle-teal' };
    case 'expense_updated':
      return { icon: <IconEdit size={17} />, colorClass: 'squircle-amber' };
    case 'expense_deleted':
    case 'trip_deleted':
      return { icon: <IconTrash size={17} />, colorClass: 'squircle-rose' };
    case 'expense_restored':
      return { icon: <IconSparkles size={17} />, colorClass: 'squircle-emerald' };
    case 'member_added':
    case 'member_added_notice':
    case 'member_joined':
      return { icon: <IconMembers size={17} />, colorClass: 'squircle-purple' };
    case 'settlement':
    case 'settle':
    case 'settlement_reminder':
      return { icon: <IconCheckCircle size={17} />, colorClass: 'squircle-emerald' };
    case 'chat_message':
      return { icon: <IconMail size={17} />, colorClass: 'squircle-indigo' };
    default:
      return { icon: <IconBell size={17} />, colorClass: 'squircle-blue' };
  }
}

// headline (short action label) + trip badge + detail body, so the trip
// name never has to repeat inside the sentence itself. The detail body
// comes from renderNotificationBody (src/utils/notificationText.ts),
// which renders from type+data for current rows and falls back to the
// legacy stored sentence for rows written before that existed — this
// function no longer needs its own text-parsing fallback for that case.
export function getNotificationDisplay(
  notification: AppNotification,
  resolvedTripName: string | null
): { headline: string; badge: string | null; body: string } {
  const type = notification.data?.type;
  const headline = getNotificationHeadline(type);
  const body = renderNotificationBody(notification);
  const badge =
    resolvedTripName && resolvedTripName.toLowerCase() !== headline.toLowerCase() ? resolvedTripName : null;

  return { headline, badge, body };
}

const SWIPE_DELETE_THRESHOLD = 75;

export function NotificationCard({
  notification,
  tripName,
  isCurrentTrip,
  onOpen,
  onToggleRead,
  onDelete,
}: {
  notification: AppNotification;
  tripName?: string | null;
  isCurrentTrip: boolean;
  onOpen: () => void;
  onToggleRead: () => void;
  onDelete: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const directionRef = useRef<'horizontal' | 'vertical' | null>(null);
  const dragXRef = useRef(0);
  const rowRef = useRef<HTMLDivElement>(null);
  const isHorizonUi = useTripStore((s) =>
    s.isFeatureEnabled('enableHorizonUi', { tripId: notification.tripId || undefined }),
  );

  const handleStart = (x: number, y: number) => {
    startRef.current = { x, y };
    directionRef.current = null;
    setDragging(true);
  };

  const handleMove = (x: number, y: number): boolean => {
    if (!startRef.current) return false;
    const dx = x - startRef.current.x;
    const dy = y - startRef.current.y;

    if (directionRef.current === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return false;
      directionRef.current = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
    }
    if (directionRef.current !== 'horizontal') return false;

    const next = Math.min(0, dx);
    dragXRef.current = next;
    if (rowRef.current) {
      rowRef.current.style.transition = 'none';
      rowRef.current.style.transform = `translateX(${next}px)`;
    }
    return true;
  };

  const handleEnd = () => {
    if (directionRef.current === 'horizontal' && dragXRef.current < -SWIPE_DELETE_THRESHOLD) {
      onDelete();
    } else if (rowRef.current) {
      rowRef.current.style.transition = 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)';
      rowRef.current.style.transform = 'translateX(0px)';
    }
    dragXRef.current = 0;
    setDragging(false);
    startRef.current = null;
    directionRef.current = null;
  };

  const meta = getNotificationMeta(notification.data?.type);
  const display = getNotificationDisplay(notification, tripName ?? null);
  const horizonLine = isHorizonUi ? horizonActivityLine(notification) : null;
  const horizonTitle = horizonLine?.title ?? (isHorizonUi ? display.body : null);
  const horizonSub = horizonLine?.sub ?? (isHorizonUi ? horizonActivityFallbackSub(notification) : null);
  const ariaTitle = horizonTitle || display.headline;

  return (
    <div className="notif-swipe-container">
      {/* Swipe reveal action */}
      <div className="notif-swipe-delete-action" aria-hidden="true">
        <IconTrash size={17} />
      </div>

      <div
        ref={rowRef}
        className={`notif-card ${!notification.read ? 'unread' : 'read'}${isHorizonUi ? ' notif-card-horizon' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={`${notification.read ? 'Read' : 'Unread'} notification: ${ariaTitle}`}
        onClick={() => {
          if (dragXRef.current === 0) onOpen();
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
        onTouchStart={(e) => handleStart(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => {
          if (handleMove(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault();
        }}
        onTouchEnd={handleEnd}
        onPointerDown={(e) => handleStart(e.clientX, e.clientY)}
        onPointerMove={(e) => {
          if (startRef.current) handleMove(e.clientX, e.clientY);
        }}
        onPointerUp={handleEnd}
        onPointerLeave={() => startRef.current && handleEnd()}
        style={{
          transform: 'translateX(0px)',
          transition: dragging ? 'none' : 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Left Squircle Avatar with quick Read/Unread click */}
        <div
          className="notif-avatar-wrap"
          onClick={(e) => {
            e.stopPropagation();
            onToggleRead();
          }}
          title={notification.read ? 'Mark as unread' : 'Mark as read'}
          aria-label={notification.read ? 'Read. Mark as unread' : 'Unread. Mark as read'}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.stopPropagation();
              e.preventDefault();
              onToggleRead();
            }
          }}
        >
          {horizonLine?.actor ? (
            <div
              className="notif-actor-avatar"
              data-testid="activity-actor"
              style={{ background: avatarColorForName(horizonLine.actor) }}
              aria-hidden="true"
            >
              {initial(horizonLine.actor)}
            </div>
          ) : (
            <div className={`notif-squircle ${meta.colorClass}`}>
              {meta.icon}
            </div>
          )}
          {!notification.read && <span className="notif-unread-dot" />}
        </div>

        {/* Center Content */}
        {isHorizonUi ? (
          <div className="notif-body">
            <h4 className="notif-card-title">{horizonTitle}</h4>
            <p className="notif-card-text notif-horizon-sub">{horizonSub}</p>
          </div>
        ) : (
          <div className="notif-body">
            <div className="notif-row-top">
              <div className="notif-title-wrap">
                <h4 className="notif-card-title">{display.headline}</h4>
                {display.badge && (
                  <span className={`notif-trip-badge ${isCurrentTrip ? 'current' : 'other'}`}>
                    {display.badge}
                  </span>
                )}
              </div>
              <span className="notif-time">{relativeTime(notification.createdAt)}</span>
            </div>
            <p className="notif-card-text">{display.body}</p>
          </div>
        )}

        {/* Actions Toolbar for Read/Unread and Delete */}
        <div className="notif-hover-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={`notif-row-action-btn ${notification.read ? 'notif-btn-unread' : 'notif-btn-read'}`}
            onClick={onToggleRead}
            title={notification.read ? 'Mark as unread' : 'Mark as read'}
            aria-label={notification.read ? 'Mark as unread' : 'Mark as read'}
          >
            {notification.read ? <IconMail size={13} /> : <IconCheck size={13} />}
          </button>
          <button
            type="button"
            className="notif-row-action-btn danger"
            onClick={onDelete}
            title="Delete notification"
            aria-label="Delete notification"
          >
            <IconTrash size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function NotificationsPanel({
  onRequestConfirm,
  onNavigate,
}: {
  onRequestConfirm?: (req: ConfirmRequest) => void;
  onNavigate?: (notification: AppNotification) => void;
} = {}) {
  const isPanelOpen = useNotificationsStore((s) => s.isPanelOpen);
  const closePanel = useNotificationsStore((s) => s.closePanel);
  const notifications = useNotificationsStore((s) => s.notifications);
  const unreadCount = useNotificationsStore((s) => s.unreadCount);
  const markAsRead = useNotificationsStore((s) => s.markAsRead);
  const toggleRead = useNotificationsStore((s) => s.toggleRead);
  const markAllAsRead = useNotificationsStore((s) => s.markAllAsRead);
  const deleteOne = useNotificationsStore((s) => s.deleteOne);
  const clearAll = useNotificationsStore((s) => s.clearAll);
  const [permission, setPermission] = useState(getWebNotificationPermission());
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [showBlockedGuide, setShowBlockedGuide] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('tt_dismiss_alerts_banner') === '1';
    } catch {
      return false;
    }
  });
  const sheetRef = useRef<HTMLDivElement>(null);

  // Sync notification permission on mount and when browser permissions change
  useEffect(() => {
    setPermission(getWebNotificationPermission());

    if (typeof navigator !== 'undefined' && 'permissions' in navigator) {
      let mounted = true;
      try {
        navigator.permissions
          .query({ name: 'notifications' as PermissionName })
          .then((status) => {
            if (!mounted) return;
            const handleChange = () => {
              if (!mounted) return;
              setPermission(getWebNotificationPermission());
            };
            status.addEventListener('change', handleChange);
          })
          .catch(() => {
            // Notifications permission query not supported in all browsers
          });
      } catch {
        // Ignored
      }
      return () => {
        mounted = false;
      };
    }
  }, [isPanelOpen]);

  const handleEnableAlerts = async () => {
    setIsRequestingPermission(true);
    try {
      const res = await requestWebNotificationPermission();
      setPermission(res);
      if (res === 'denied') {
        setShowBlockedGuide(true);
      }
    } finally {
      setIsRequestingPermission(false);
    }
  };

  const handleDismissBanner = () => {
    setIsBannerDismissed(true);
    try {
      sessionStorage.setItem('tt_dismiss_alerts_banner', '1');
    } catch {
      // Ignored
    }
  };

  // Multi-Trip Filter State (Option C Hybrid)
  const activeTripId = useTripStore((s) => s.activeTripId);
  const trips = useTripStore((s) => s.trips);
  const activeTrip = trips.find((t) => t.id === activeTripId);

  const [tripFilter, setTripFilter] = useState<'current' | 'all'>(activeTripId ? 'current' : 'all');
  // enableNotificationGrouping: Money-only view and folded bursts.
  const groupingOn = useTripStore((s) => s.isFeatureEnabled('enableNotificationGrouping'));
  const [moneyOnly, setMoneyOnly] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Stack navigation: swipe/browser back closes notifications panel
  useHistoryBack(isPanelOpen, closePanel);
  useFocusTrap(sheetRef, isPanelOpen, false, closePanel);

  if (!isPanelOpen) return null;

  // Filtered notifications
  const tripNotifications =
    tripFilter === 'current' && activeTripId
      ? notifications.filter((n) => n.tripId === activeTripId)
      : notifications;
  const displayedNotifications =
    groupingOn && moneyOnly ? tripNotifications.filter(isMoneyNotification) : tripNotifications;
  // The Money chip hid everything, not "there is nothing": say so.
  const moneyFilteredEmpty = groupingOn && moneyOnly && displayedNotifications.length === 0 && tripNotifications.length > 0;
  const notificationGroups = groupingOn
    ? groupNotificationBursts(displayedNotifications)
    : displayedNotifications.map((n) => [n]);

  const currentTripUnreadCount = activeTripId
    ? notifications.filter((n) => n.tripId === activeTripId && !n.read).length
    : 0;

  const displayedUnreadCount =
    tripFilter === 'current' && activeTripId ? currentTripUnreadCount : unreadCount;

  const handleOpenNotification = (n: AppNotification) => {
    markAsRead(n.id);
    if (n.data?.type === 'trip_deleted') {
      return;
    }
    if (n.tripId && n.tripId !== useTripStore.getState().activeTripId) {
      const tripExists = trips.some((t) => t.id === n.tripId);
      if (!tripExists) return;
      useTripStore.getState().selectTrip(n.tripId);
    }
    onNavigate?.(n);
    closePanel();
  };

  const handleMarkFilteredAsRead = () => {
    if (tripFilter === 'current' && activeTripId) {
      displayedNotifications.filter((n) => !n.read).forEach((n) => markAsRead(n.id));
    } else {
      markAllAsRead();
    }
  };

  const handleClearAll = () => {
    if (tripFilter === 'current' && activeTrip) {
      onRequestConfirm?.({
        title: 'Clear notifications',
        message: `Clear all notifications for "${activeTrip.name}"?`,
        confirmLabel: 'Clear',
        danger: true,
        onConfirm: () => displayedNotifications.forEach((n) => deleteOne(n.id)),
      });
    } else {
      onRequestConfirm?.({
        title: 'Clear all notifications',
        message: 'Are you sure you want to clear all notifications across all trips? This cannot be undone.',
        confirmLabel: 'Clear All',
        danger: true,
        onConfirm: () => clearAll(),
      });
    }
  };

  const getTripNameForNotification = (n: AppNotification): string | null => {
    if (n.data?.tripName) return n.data.tripName;
    if (n.tripId) {
      const matched = trips.find((t) => t.id === n.tripId);
      return matched?.name || null;
    }
    return null;
  };

  return (
    <div className="modal-backdrop notif-backdrop" onClick={closePanel}>

      <div
        ref={sheetRef}
        tabIndex={-1}
        className="modal-sheet notif-modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notifications-panel-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Top Row */}
        <div className="notif-header">
          <div className="notif-header-left">
            <div className="notif-title-group">
              <div className="notif-bell-icon-badge" aria-hidden="true">
                <IconBell size={18} />
              </div>
              <h2 id="notifications-panel-title" className="notif-heading">
                Notifications
              </h2>
              {displayedUnreadCount > 0 && (
                <span className="notif-count-badge" aria-label={`${displayedUnreadCount} unread notifications`}>
                  {displayedUnreadCount} new
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className="notif-close-btn touch-target-btn"
            style={{ minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={closePanel}
            aria-label="Close notifications"
            title="Close"
          >
            <IconClose size={15} />
          </button>
        </div>

        {/* Sub-Header Toolbar & Filter Controls */}
        <div className="notif-controls-bar">
          {activeTrip ? (
            <div className="notif-filter-tabs" role="tablist" aria-label="Filter notifications">
              <button
                type="button"
                role="tab"
                aria-selected={tripFilter === 'current'}
                className={`notif-filter-tab ${tripFilter === 'current' ? 'active' : ''}`}
                onClick={() => setTripFilter('current')}
              >
                <span className="notif-filter-tab-label">Current Trip</span>
                {currentTripUnreadCount > 0 && (
                  <span className="notif-tab-count-badge">{currentTripUnreadCount}</span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tripFilter === 'all'}
                className={`notif-filter-tab ${tripFilter === 'all' ? 'active' : ''}`}
                onClick={() => setTripFilter('all')}
              >
                <span className="notif-filter-tab-label">All Trips</span>
                {unreadCount > 0 && (
                  <span className="notif-tab-count-badge">{unreadCount}</span>
                )}
              </button>
            </div>
          ) : (
            <div className="notif-controls-spacer" />
          )}

          {groupingOn && (
            <div className="notif-kind-filter" role="group" aria-label="Notification kind">
              <button type="button" className={`notif-kind-chip${!moneyOnly ? ' active' : ''}`} aria-pressed={!moneyOnly} onClick={() => setMoneyOnly(false)}>
                Everything
              </button>
              <button type="button" className={`notif-kind-chip${moneyOnly ? ' active' : ''}`} aria-pressed={moneyOnly} onClick={() => setMoneyOnly(true)}>
                Money
              </button>
            </div>
          )}

          {(displayedUnreadCount > 0 || displayedNotifications.length > 0) && (
            <div className="notif-header-actions">
              {displayedUnreadCount > 0 && (
                <button
                  type="button"
                  className="notif-toolbar-btn"
                  onClick={handleMarkFilteredAsRead}
                  title="Mark as read"
                >
                  <IconCheck size={13} />
                  <span className="notif-toolbar-btn-text">Mark read</span>
                </button>
              )}
              {displayedNotifications.length > 0 && (
                <button
                  type="button"
                  className="notif-toolbar-btn notif-toolbar-btn-danger"
                  onClick={handleClearAll}
                  title="Clear notifications"
                >
                  <IconTrash size={13} />
                  <span className="notif-toolbar-btn-text">
                    Clear {tripFilter === 'current' && activeTrip ? 'trip' : 'all'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Web Notification Alert Opt-In Banner -- browser-tab-open fallback
            only; native (Android/iOS) has its own FCM permission flow via
            pushRegistration.ts, and Notification.requestPermission() is a
            silent no-op there, so this must never render on native. */}
        {isWebNotificationSupported() && permission !== 'granted' && !isBannerDismissed && (
          <>
            <div className={`notif-alert-banner ${permission === 'denied' ? 'notif-alert-banner-denied' : ''}`}>
              <div className="notif-alert-banner-left">
                <span className="notif-alert-icon" aria-hidden="true">
                  {permission === 'denied' ? '🔕' : '🔔'}
                </span>
                <div className="notif-alert-text">
                  <strong className="notif-alert-title">
                    {permission === 'denied' ? 'Live Alerts Blocked' : 'Enable Live Alerts'}
                  </strong>
                  <span className="notif-alert-desc">
                    {permission === 'denied'
                      ? 'Notifications are blocked in your browser settings'
                      : 'Get browser alerts when friends add expenses or settle'}
                  </span>
                </div>
              </div>
              <div className="notif-alert-actions">
                {permission === 'denied' ? (
                  <button
                    type="button"
                    className="notif-alert-help-btn"
                    onClick={() => setShowBlockedGuide((prev) => !prev)}
                    aria-expanded={showBlockedGuide}
                  >
                    {showBlockedGuide ? 'Hide Guide' : 'How to Fix'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="notif-alert-enable-btn"
                    onClick={handleEnableAlerts}
                    disabled={isRequestingPermission}
                  >
                    {isRequestingPermission ? 'Enabling...' : 'Enable'}
                  </button>
                )}
                <button
                  type="button"
                  className="notif-alert-dismiss-btn"
                  onClick={handleDismissBanner}
                  title="Dismiss banner"
                  aria-label="Dismiss banner"
                >
                  <IconClose size={13} />
                </button>
              </div>
            </div>

            {permission === 'denied' && showBlockedGuide && (
              <div className="notif-alert-guide" role="region" aria-label="Notification unblock guide">
                <div className="notif-alert-guide-header">
                  <strong>How to unblock in your browser:</strong>
                </div>
                <ol className="notif-alert-guide-steps">
                  <li>
                    Click the <strong>site info / padlock / tune</strong> icon in your browser address bar.
                  </li>
                  <li>
                    Find <strong>Notifications</strong> and change it from <em>Block</em> to <strong>Allow</strong>.
                  </li>
                  <li>
                    Reload the page or switch back here to start receiving live alerts.
                  </li>
                </ol>
              </div>
            )}
          </>
        )}

        {/* Content List or Empty State */}
        <div className="notif-content-area">
          {displayedNotifications.length === 0 ? (
            <div className="notif-empty-state">
              <div className="notif-empty-icon-wrap">
                <IconSparkles size={28} />
              </div>
              <h4 className="notif-empty-title">
                {moneyFilteredEmpty
                  ? 'No money updates'
                  : tripFilter === 'current' && activeTrip
                  ? `No Notifications for ${activeTrip.name}`
                  : "You're All Caught Up"}
              </h4>
              <p className="notif-empty-subtitle">
                {moneyFilteredEmpty ? (
                  <>
                    Settlements, reminders and payment requests show up here. You have {tripNotifications.length} other
                    notification{tripNotifications.length > 1 ? 's' : ''}.{' '}
                    <button type="button" onClick={() => setMoneyOnly(false)} className="notif-empty-switch-link">
                      Show everything
                    </button>
                  </>
                ) : tripFilter === 'current' && activeTrip ? (
                  notifications.length > 0 ? (
                    <>
                      There are no notifications in this trip. You have {notifications.length} notification
                      {notifications.length > 1 ? 's' : ''} in other trips.{' '}
                      <button
                        type="button"
                        onClick={() => setTripFilter('all')}
                        className="notif-empty-switch-link"
                      >
                        View All Trips
                      </button>
                    </>
                  ) : (
                    'No notifications for this trip right now.'
                  )
                ) : (
                  'No notifications right now. When friends add expenses, update settlements, or join your trips, you\'ll see them right here.'
                )}
              </p>
            </div>
          ) : (
            <div className="notif-list">
              {notificationGroups.map((group) => {
                const [head, ...rest] = group;
                const expanded = expandedGroups.has(head.id);
                const renderCard = (n: AppNotification) => (
                  <NotificationCard
                    key={n.id}
                    notification={n}
                    tripName={getTripNameForNotification(n)}
                    isCurrentTrip={n.tripId === activeTripId}
                    onOpen={() => handleOpenNotification(n)}
                    onToggleRead={() => toggleRead(n.id)}
                    onDelete={() => deleteOne(n.id)}
                  />
                );
                if (rest.length === 0) return renderCard(head);
                const restUnread = rest.filter((n) => !n.read).length;
                return (
                  <div key={head.id} className="notif-burst">
                    {renderCard(head)}
                    <button
                      type="button"
                      className="notif-burst-toggle"
                      aria-expanded={expanded}
                      onClick={() =>
                        setExpandedGroups((prev) => {
                          const next = new Set(prev);
                          if (next.has(head.id)) next.delete(head.id);
                          else next.add(head.id);
                          return next;
                        })
                      }
                    >
                      {expanded ? 'Show less' : `+${rest.length} more like this`}
                      {!expanded && restUnread > 0 && <span className="notif-burst-unread">{restUnread} unread</span>}
                    </button>
                    {expanded && <div className="notif-burst-rest">{rest.map(renderCard)}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
