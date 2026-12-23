import { netAmount, refundsFor, refundableRemaining, isRefund } from './utils/refunds';
import React, { useEffect, useLayoutEffect, useRef, useState, useMemo, useCallback, lazy, Suspense } from 'react';
import { flushSync } from 'react-dom';
import { useTripStore, getTripNotificationRecipients, collectDirtyExpenseIds } from './store/tripStore';
import { useAuthStore } from './store/authStore';
import { calculateSettlements, summarizeSettlement, memberBalancesForDisplay, isSettlementExpense, isMemberOnExpense, REMOVED_MEMBER } from './utils/settlement';
import { planCover, coverNote, FORMER_MEMBER, type CoverChoice } from './utils/coverShare';
import { CoverShareChoice } from './components/CoverShareChoice';
import type { Expense, Trip, Group, Member, TripStop, AppNotification } from './types';
import { exportTripToCSV } from './utils/csvExport';
import { fetchPlaceCoverImage } from './services/placeImageService';

import { getCurrencySymbol, formatAmount } from './utils/currency';
import { syncStatusBarTone, resolveTheme } from './utils/nativeShell';
import { isMissingSupabaseEnv } from './services/supabaseClient';
import { sendPushNotification } from './services/pushApi';
import { fetchAppFlag } from './services/tripApi';
import { getMyLocationShare } from './services/locationShareApi';
import { startLiveLocationHeartbeat, stopLiveLocationHeartbeat } from './services/liveLocationHeartbeat';
import { ConfirmDialog, type ConfirmRequest } from './components/ConfirmDialog';
import { SettlementDateNoteFields } from './components/SettlementDateNoteFields';
import { SettlementSummaryRow } from './components/SettlementSummaryRow';
import type { ExpenseFormTemplate } from './components/ExpenseForm';
import { TabErrorBoundary } from './components/TabErrorBoundary';
import { TripsListScreen } from './components/TripsListScreen';
import { lazyImport } from './utils/lazyImport';
import { syncOfflineMapTilesFlag } from './utils/mapTileCacheFlag';
import { useCrossTripBalances } from './hooks/useCrossTripBalances';
import { useDataSaverEnabled, setDataSaverEnabled } from './hooks/useDataSaverEnabled';
import { useTripChatUnread, useTripChatUnreadCount } from './hooks/useTripChatUnread';
// Code-split secondary modals and heavy views so initial bundle only ships
// the critical path for the active trip view.
const GlobalSettingsModal = lazy(lazyImport(() =>
  import('./components/GlobalSettingsModal').then((m) => ({ default: m.GlobalSettingsModal }))
));
// ExpenseForm is heavy (OCR, geolocation, currency conversion) and only
// needed when the user taps +/FAB. Lazy-load so the initial bundle skips
// its ~1,200 lines until actually opened.
const ExpenseForm = lazy(lazyImport(() =>
  import('./components/ExpenseForm').then((m) => ({ default: m.ExpenseForm }))
));
const ConflictResolverModal = lazy(lazyImport(() =>
  import('./components/ConflictResolverModal').then((m) => ({ default: m.ConflictResolverModal }))
));
import { TripContentSheet } from './components/TripContentSheet';
import { AnalyticsTab } from './components/AnalyticsTab';
import { ExpenseList } from './components/ExpenseList';
import { OfflineTravelBanner } from './components/OfflineTravelBanner';
import { closeTripConfirm } from './utils/closeTripConfirm';
import { TripHomeHeader } from './components/TripHomeHeader';
import { TripSettingsScreen } from './components/TripSettingsScreen';
import { TripHomeCards } from './components/TripHomeCards';
import { SummaryAttentionStrip } from './components/SummaryAttentionStrip';
import { PulseLoader } from './components/PulseLoader';
import { getReduceMotionPref } from './utils/reduceMotionPref';
// Superadmin-only screens (Ops Deck + Bug Ledger) never load for a normal
// traveler -- code-split so their combined ~2.4k lines don't inflate the
// bundle everyone else downloads. RLS still gates the actual data/actions
// underneath regardless of when the JS arrives.
const AdminPortalLayout = lazy(lazyImport(() =>
  import('./components/admin/AdminPortalLayout').then((m) => ({ default: m.AdminPortalLayout }))
));
import { BalancesSettlements } from './components/BalancesSettlements';
import { ExpenseFilterDrawer } from './components/ExpenseFilterDrawer';
// MembersGroupsTab (1,159 lines) stays mounted once visited (display:none
// swap, see .tab-pane below) -- code-split and gate its first mount on
// hasVisitedMembers, same pattern as SettingsTab/hasVisitedSettings above.
const MembersGroupsTab = lazy(lazyImport(() =>
  import('./components/MembersGroupsTab').then((m) => ({ default: m.MembersGroupsTab }))
));
// SettingsTab is a primary nav tab (see hasVisitedSettings below for why
// this needs mount-gating, not just lazy()).
const SettingsTab = lazy(lazyImport(() =>
  import('./components/SettingsTab').then((m) => ({ default: m.SettingsTab }))
));
const ExpenseReviewModal = lazy(lazyImport(() =>
  import('./components/ExpenseReviewModal').then((m) => ({ default: m.ExpenseReviewModal }))
));
import { UndoToasts } from './components/UndoToasts';
import { NavTabs } from './components/NavTabs';
import { TripHubTab } from './components/TripHubTab';
import { TripActivityTab } from './components/TripActivityTab';
import { buildTripActivityLog } from './utils/tripActivityLog';
import { useNotificationsStore } from './store/notificationsStore';
const ShareTripModal = lazy(lazyImport(() =>
  import('./components/ShareTripModal').then((m) => ({ default: m.ShareTripModal }))
));
import { NotificationsPanel } from './components/NotificationsPanel';
import { NotificationsBellButton } from './components/NotificationsBellButton';
import { InAppNotificationBanner } from './components/InAppNotificationBanner';
import { FitHeading } from './components/FitHeading';
import { triggerHaptic, configureHaptics } from './utils/haptics';
import { getLatestNonSettlementExpense } from './utils/lastExpense';
import { useEscapeKey } from './utils/useEscapeKey';
import { IconCalendar, IconChevronLeft, IconChevronDown, IconChevronUp, IconShield, IconSearch, IconPlus, IconWallet, IconMapPin, IconCheck, IconMembers, IconClose, IconShare, IconSettings, IconBell, IconEdit, IconPieChart, IconReceipt, IconTag, IconLock, IconClipboardList, IconSparkles, IconAnalytics, IconLayers, IconAlertCircle, IconZap, IconX, IconActivity, IconArchive } from './components/Icons';
import { TripStartCard } from './components/TripStartCard';
import { DeferredTripMapHero } from './components/DeferredTripMapHero';
import { ActionSheet } from './components/common/ActionSheet';
import { formatDateRange } from './utils/dateRange';
import { useScrollLock } from './utils/useScrollLock';
import { useHistoryBack, useHistoryStack } from './utils/useHistoryBack';
import { pushTab, popTab } from './utils/tabTrail';
import { parseDeepLink, withDeepLink, type DeepLink } from './utils/deepLink';
import { getCatColor } from './utils/categoryColor';
import { useTabSwipe } from './utils/useTabSwipe';
import { showNotesNavTab, visibleTripTabs, calmDockTabs, horizonDockTabs } from './utils/tripTabs';
// ChecklistNotesTab (1,183 lines) stays mounted once visited -- code-split
// and gate on hasVisitedNotes, same pattern as MembersGroupsTab above.
const ChecklistNotesTab = lazy(lazyImport(() =>
  import('./components/ChecklistNotesTab').then((m) => ({ default: m.ChecklistNotesTab }))
));
const TripChatPanel = lazy(lazyImport(() =>
  import('./components/TripChatPanel').then((m) => ({ default: m.TripChatPanel }))
));
import { withViewTransition } from './utils/viewTransition';
import { installGhostExit } from './utils/ghostExit';
import { SheetSkeleton } from './components/common/SheetSkeleton';
import { preloadModule } from './utils/modulePreload';
import { configureGrowthTelemetry } from './utils/growthTelemetry';
// CommandPalette (Ctrl+K) is only needed once the user opens it -- code-split
// like the other secondary modals so it doesn't ship in the initial bundle.
const CommandPalette = lazy(lazyImport(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
));
const TripCloseoutModal = lazy(lazyImport(() =>
  import('./components/TripCloseoutModal').then((m) => ({ default: m.TripCloseoutModal }))
));
// TripWrappedModal draws a large 1080x1920 canvas story image and is only
// needed when the user opens Trip Wrapped, so it's lazy-loaded like ExpenseForm.
const TripWrappedModal = lazy(lazyImport(() =>
  import('./components/TripWrappedModal').then((m) => ({ default: m.TripWrappedModal }))
));
const AchievementBadgeModal = lazy(lazyImport(() =>
  import('./components/AchievementBadgeModal').then((m) => ({ default: m.AchievementBadgeModal }))
));
const TripRouteModal = lazy(lazyImport(() =>
  import('./components/TripRouteModal').then((m) => ({ default: m.TripRouteModal }))
));
const SmartExpenseQuickAddModal = lazy(lazyImport(() =>
  import('./components/SmartExpenseQuickAddModal').then((m) => ({ default: m.SmartExpenseQuickAddModal }))
));
const SplitwiseImportModal = lazy(lazyImport(() =>
  import('./components/SplitwiseImportModal').then((m) => ({ default: m.SplitwiseImportModal }))
));
const OfflineSnapshotModal = lazy(lazyImport(() =>
  import('./components/OfflineSnapshotModal').then((m) => ({ default: m.OfflineSnapshotModal }))
));
const TripMediaGalleryModal = lazy(lazyImport(() =>
  import('./components/TripMediaGalleryModal').then((m) => ({ default: m.TripMediaGalleryModal }))
));
const DocumentVaultModal = lazy(lazyImport(() =>
  import('./components/DocumentVaultModal').then((m) => ({ default: m.DocumentVaultModal }))
));
const LiveLocationShareModal = lazy(lazyImport(() =>
  import('./components/LiveLocationShareModal').then((m) => ({ default: m.LiveLocationShareModal }))
));
const FxRatesModal = lazy(lazyImport(() =>
  import('./components/FxRatesModal').then((m) => ({ default: m.FxRatesModal }))
));
import { usePeerPresence } from './hooks/usePeerPresence';
import { useDesktopCommandCenterHotkeys } from './hooks/useDesktopCommandCenterHotkeys';
import type { AdminTab } from './components/admin/AdminPortalLayout';
import { BiometricLockOverlay } from './components/BiometricLockOverlay';
import {
  isBiometricAvailable,
  isBiometricEnrolled,
  isSessionUnlocked,
  registerBiometricCredential,
} from './utils/webAuthn';


function AdminLoadingFallback() {
  return (
    <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '100dvh' }}>
      <PulseLoader label="Loading Ops Deck…" />
    </div>
  );
}

const resolvedCoverKeys = new Set<string>();

export default function App() {
  const {
    trips,
    activeTripId,
    members,
    groups,
    expenses,
    categories,
    initialized,
    storageError,
    initialize,
    clearStorageError,
    createTrip,
    updateTrip,
    selectTrip,
    archiveTrip,
    deleteTrip,
    closeTrip,
    recordCloseoutPulse,
    addMember,
    toggleArchiveMember,
    settleRemovedMember,
    updateMember,
    deleteMember,
    setMemberAdminRole,
    setMemberRole,
    createGroup,
    updateGroup,
    deleteGroup,
    addExpense,
    updateExpense,
    deleteExpense,
    flagExpenseDispute,
    resolveExpenseDispute,
    toggleExpenseExcludeFromTotals,
    confirmSettlement,
    approveExpense,
    addCategory,
    deleteCategory,
    exportDatabase,
    importDatabase,
    clearDatabase,
    loadDemoTrip,
    setTripFxConfig,
  } = useTripStore();

  const userEmail = useAuthStore((s) => s.session?.user.email ?? null);
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  const userAvatarUrl = useAuthStore((s) => s.session?.user.user_metadata?.avatar_url as string | undefined);
  const userDisplayName = useTripStore((s) => s.userDisplayName);
  const {
    byCurrency: crossTripBalances,
    getByCurrency: crossTripGetByCurrency,
    payByCurrency: crossTripPayByCurrency,
    settledTripIds,
    tripSpending,
    netByTripId,
  } = useCrossTripBalances(trips, userId);
  const signOut = useAuthStore((s) => s.signOut);
  const deleteOwnAccount = useAuthStore((s) => s.deleteOwnAccount);
  const signInSuperadmin = useAuthStore((s) => s.signInSuperadmin);

  // Biometric App Lock & Prompt State
  const isBiometricFeatureEnabled = useTripStore((s) => s.isFeatureEnabled('enableBiometricAuth'));
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(false);
  const [showBioEnrollPrompt, setShowBioEnrollPrompt] = useState(false);
  const [bioEnrollError, setBioEnrollError] = useState('');

  useEffect(() => {
    if (!userId || !isBiometricFeatureEnabled) {
      setIsScreenLocked(false);
      setShowBioEnrollPrompt(false);
      return;
    }
    if (isBiometricEnrolled(userId) && !isSessionUnlocked()) {
      setIsScreenLocked(true);
    } else if (!isBiometricEnrolled(userId)) {
      isBiometricAvailable().then((avail) => {
        if (avail) {
          let dismissed: string | null = null;
          try { dismissed = localStorage.getItem(`tt_bio_prompt_dismissed_${userId}`); } catch { /* storage blocked */ }
          if (!dismissed) {
            setShowBioEnrollPrompt(true);
          }
        }
      });
    }
  }, [userId, isBiometricFeatureEnabled]);

  // Navigation tabs: 'chat' (if elevated) | 'expenses' (Summary) | 'ledger' (day-wise Expenses) | 'members' | 'notes' | 'settings'
  // Calm Passport dock (flag `enableCalmPassportUi`) adds 'hub' and 'activity' -- see calmDockTabs in utils/tripTabs.ts.
  type Tab = 'chat' | 'expenses' | 'ledger' | 'members' | 'notes' | 'settings' | 'hub' | 'activity';
  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);
  const isNotesEnabled = isFeatureEnabled('enableNotesAndChecklist', { tripId: activeTripId || undefined, userId: userId || undefined });
  const isPassesEnabled = isFeatureEnabled('enableTravelPasses', { tripId: activeTripId || undefined, userId: userId || undefined });
  const isChatFirstNav = isFeatureEnabled('enableChatFirstNav', { tripId: activeTripId || undefined, userId: userId || undefined });
  const isTripChatEnabled = isFeatureEnabled('enableTripChat', { tripId: activeTripId || undefined, userId: userId || undefined });
  const isOfflineMapTilesEnabled = isFeatureEnabled('enableOfflineMapTiles', { tripId: activeTripId || undefined, userId: userId || undefined });
  // Warm the dialogs people open most from a trip while the browser is idle,
  // so their first open doesn't wait on a chunk download.
  useEffect(() => {
    if (!activeTripId) return;
    preloadModule(() => import('./components/ShareTripModal'));
    preloadModule(() => import('./components/FxRatesModal'));
    preloadModule(() => import('./components/TripRouteModal'));
    preloadModule(() => import('./components/ExpenseReviewModal'));
    preloadModule(() => import('./components/DocumentVaultModal'));
  }, [activeTripId]);

  // enableCalmHaptics: important-only default + native haptic engine.
  const isCalmHaptics = isFeatureEnabled('enableCalmHaptics', { userId: userId || undefined });
  useEffect(() => {
    configureHaptics({ calm: isCalmHaptics });
  }, [isCalmHaptics]);

  // Global, not per-trip: the Calm Passport look should not change as you switch
  // trips. Every enableCalmPassportUi CSS rule is scoped under :root[data-calm-ui].
  const isCalmPassportUi = isFeatureEnabled('enableCalmPassportUi', { userId: userId || undefined });
  // Horizon blue look (flag `enableHorizonUi`): overrides Calm colours when ON.
  // CSS under :root[data-horizon-ui] wins over data-calm-ui (same as Flutter).
  const isHorizonUi = isFeatureEnabled('enableHorizonUi', { userId: userId || undefined });
  // Hub + Activity panes exist for either Calm or Horizon docks.
  const isDockUi = isCalmPassportUi || isHorizonUi;
  const isNavPolish = isFeatureEnabled('enableNavPolish', { userId: userId || undefined });
  const isDesktopRail = true;
  const isDesktopCommandCenter = isFeatureEnabled('enableDesktopCommandCenter', { tripId: activeTripId || undefined, userId: userId || undefined });

  const [desktopWindowWidth, setDesktopWindowWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setDesktopWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isDesktopInspector = isDesktopCommandCenter && Boolean(activeTripId) && desktopWindowWidth >= 1100;

  useDesktopCommandCenterHotkeys({
    enabled: isDesktopCommandCenter && Boolean(activeTripId),
    onNewExpense: () => handleOpenAddExpense(),
    onSelectTab: (tabKey) => setActiveTab(tabKey),
    onEscape: () => {
      if (showAddExpense) handleCancelExpenseForm();
      else if (selectedReviewExpense) setSelectedReviewExpense(null);
      else if (showExpenseFilterDrawer) setShowExpenseFilterDrawer(false);
      else if (showTripActionSheet) setShowTripActionSheet(false);
      else if (showCommandPalette) setShowCommandPalette(false);
    },
    onToggleTimeline: () => {
      const isTimelineFeatureEnabled = true;
      if (!isTimelineFeatureEnabled) return;
      const current = localStorage.getItem('tt-ledger-view-mode') === 'timeline' ? 'timeline' : 'list';
      const next = current === 'timeline' ? 'list' : 'timeline';
      try {
        localStorage.setItem('tt-ledger-view-mode', next);
      } catch {}
      window.dispatchEvent(new CustomEvent('tt-ledger-view-mode-changed', { detail: next }));
    },
  });
  // data-calm-ui / data-horizon-ui are owned by UiThemeAttributes in main.tsx
  // so public routes (/login, /join, …) get the same look without mounting App.

  // Global, not per-trip: motion should not change as you switch trips.
  // Every enableMotionPolish CSS rule is scoped under :root[data-motion].
  const isMotionPolish = isFeatureEnabled('enableMotionPolish', { userId: userId || undefined });
  useEffect(() => {
    if (!isMotionPolish) return;
    document.documentElement.setAttribute('data-motion', '');
    const uninstall = installGhostExit();
    return () => {
      uninstall();
      document.documentElement.removeAttribute('data-motion');
    };
  }, [isMotionPolish]);
  // Web Horizon visual parity CSS is scoped under :root[data-web-visual-polish="on"].
  const isWebVisualPolish = isFeatureEnabled('enableWebVisualPolish', {
    tripId: activeTripId || undefined,
    userId: userId || undefined,
  });
  useEffect(() => {
    if (!isWebVisualPolish) {
      document.documentElement.removeAttribute('data-web-visual-polish');
      return;
    }
    document.documentElement.setAttribute('data-web-visual-polish', 'on');
    return () => {
      document.documentElement.removeAttribute('data-web-visual-polish');
    };
  }, [isWebVisualPolish]);
  const isCalmDesk = isFeatureEnabled('enableWebCalmDesk', { userId: userId || undefined });
  useEffect(() => {
    if (!isCalmDesk) {
      document.documentElement.removeAttribute('data-calm-desk');
      return;
    }
    document.documentElement.setAttribute('data-calm-desk', 'on');
    return () => {
      document.documentElement.removeAttribute('data-calm-desk');
    };
  }, [isCalmDesk]);
  useEffect(() => {
    void syncOfflineMapTilesFlag(isOfflineMapTilesEnabled);
  }, [isOfflineMapTilesEnabled]);
  const isGrowthTelemetryEnabled = isFeatureEnabled('enableGrowthTelemetry', { userId: userId || undefined });
  useEffect(() => {
    configureGrowthTelemetry(isGrowthTelemetryEnabled, userId, () => useTripStore.getState().syncQueue.length);
    return () => configureGrowthTelemetry(false, null, () => 0);
  }, [isGrowthTelemetryEnabled, userId]);
  // Notes hub also hosts Chat when trip chat is on and chat-first nav is off
  // (otherwise Chat would have nowhere to live if Notes + Passes are both off).
  const showNotesTab = showNotesNavTab({
    isNotesEnabled,
    isPassesEnabled,
    isTripChatEnabled,
    isChatFirstNav,
  });
  // Flag `enableWebTripHome`: Flutter's trip Home and dock, on top of the existing tab keys.
  const tripHomeOn =
    isHorizonUi && isFeatureEnabled('enableWebTripHome', { tripId: activeTripId || undefined, userId: userId || undefined });
  const [notesView, setNotesView] = useState<string>('checklist');
  const [showTripNumbers, setShowTripNumbers] = useState(false);
  useHistoryBack(showTripNumbers, () => setShowTripNumbers(false));
  const currentTabOrder = useMemo(
    () => tripHomeOn
      ? (isTripChatEnabled ? ['expenses', 'chat'] : ['expenses']) as Tab[]
      : isHorizonUi
      ? horizonDockTabs({ chatEnabled: isTripChatEnabled })
      : isCalmPassportUi
        ? calmDockTabs({ chatEnabled: isTripChatEnabled })
        : visibleTripTabs({ isChatFirstNav, showNotesTab }),
    [tripHomeOn, isHorizonUi, isCalmPassportUi, isTripChatEnabled, isChatFirstNav, showNotesTab],
  );

  const [activeTab, setActiveTabRaw] = useState<Tab>('expenses');
  useEffect(() => setShowTripNumbers(false), [activeTripId, activeTab]);
  useEffect(() => {
    if (activeTab !== 'settings') setSettingsSubScreen(null);
  }, [activeTab]);
  // The tab to go back to while a Settings sub-screen opened from Trip settings is showing.
  const [tripSettingsReturn, setTripSettingsReturn] = useState<Tab | null>(null);
  // Leaving the Settings sub-screen any other way also drops the Trip settings waiting behind it.
  // Keyed on having been on the tab: the animated tab switch lands a render after the state above.
  const wasOnSettingsRef = useRef(false);
  const coverChoiceRef = useRef<CoverChoice>('keep');
  useEffect(() => {
    const left = wasOnSettingsRef.current && activeTab !== 'settings';
    wasOnSettingsRef.current = activeTab === 'settings';
    if (left && tripSettingsReturn) {
      setTripSettingsReturn(null);
      setShowTripSettings(false);
    }
  }, [activeTab, tripSettingsReturn]);
  const [mapShown, setMapShown] = useState(false);
  useEffect(() => setMapShown(false), [activeTripId, activeTab]);
  // The trip tabs that mirror Flutter: plain top bar, full screen, no map behind.
  const flatTrip = tripHomeOn && (activeTab === 'expenses' || activeTab === 'notes' || activeTab === 'chat') && !showTripNumbers && !mapShown;
  const flatHome = flatTrip && activeTab === 'expenses';
  const activeTabRef = useRef(activeTab);
  // Tab first, sub-screen second, so Back closes the sub-screen before it touches the tab.
  const openFromTripSettings = (screen: 'categories' | 'recycle-bin') => {
    setTripSettingsReturn(activeTabRef.current);
    setHasVisitedSettings(true);
    setActiveTab('settings');
    window.setTimeout(() => setSettingsSubScreen(screen), 250);
  };
  activeTabRef.current = activeTab;

  // enableTabBackHistory: each tab switch leaves a back-step behind, so the
  // back gesture walks the tabs in reverse. tabTrail feeds useHistoryStack
  // (one history entry per step); the ref mirror lets pop handlers that fire
  // back-to-back from a fast swipe see each other's updates.
  const tabBackHistoryOn = !!activeTripId && isFeatureEnabled('enableTabBackHistory', { tripId: activeTripId, userId: userId || undefined });
  const tabBackHistoryOnRef = useRef(tabBackHistoryOn);
  tabBackHistoryOnRef.current = tabBackHistoryOn;
  const [tabTrail, setTabTrailState] = useState<Tab[]>([]);
  const tabTrailRef = useRef<Tab[]>([]);
  const setTabTrail = useCallback((next: Tab[]) => {
    tabTrailRef.current = next;
    setTabTrailState(next);
  }, []);
  const recordTabSwitch = useCallback((to: Tab) => {
    if (tabBackHistoryOnRef.current) setTabTrail(pushTab(tabTrailRef.current, activeTabRef.current, to));
  }, [setTabTrail]);
  const setActiveTabTracked = useCallback((tab: Tab) => {
    recordTabSwitch(tab);
    setActiveTabRaw(tab);
  }, [recordTabSwitch]);
  useEffect(() => {
    if (!tabBackHistoryOn && tabTrailRef.current.length > 0) setTabTrail([]);
  }, [tabBackHistoryOn, setTabTrail]);
  const [swipeHost, setSwipeHost] = useState<HTMLElement | null>(null);

  // Set only for notification types whose destination is a sub-tab inside
  // the Notes pane (currently just chat) rather than a top-level Tab --
  // consumed once by ChecklistNotesTab via onInitialViewModeConsumed so it
  // doesn't override a later manual sub-tab switch.
  const [pendingNotesView, setPendingNotesView] = useState<'chat' | 'itinerary' | 'checklist' | null>(null);

  // At its default 50%-collapsed state, TripContentSheet only covers the
  // bottom half of the screen -- the map fills the rest. An iOS keyboard
  // covering that same bottom half leaves the chat composer nowhere to
  // render, so the sheet forces fully open as soon as the Chat sub-tab
  // becomes active (see TripContentSheet's forceFull prop). Triggered on
  // tab-switch rather than input focus -- resizing the sheet synchronously
  // inside a focus event made iOS cancel the keyboard outright.
  const [chatViewActive, setChatViewActive] = useState(false);
  const [chatComposerFocused, setChatComposerFocused] = useState(false);

  useEffect(() => {
    if (activeTab === 'notes' && !showNotesTab) {
      setActiveTabRaw('expenses');
    }
    // Calm / Horizon docks give Chat its own real tab (gated on isTripChatEnabled, not
    // isChatFirstNav, which is a legacy-nav-only concept) -- don't bounce it back.
    if (activeTab === 'chat' && !isChatFirstNav && !(isDockUi && isTripChatEnabled)) {
      setActiveTabRaw('expenses');
    }
    if ((activeTab === 'hub' || activeTab === 'activity') && !isDockUi) {
      setActiveTabRaw('expenses');
    }
  }, [activeTab, showNotesTab, isChatFirstNav, isDockUi, isTripChatEnabled]);

  // Activity tab (Calm Passport): this trip's own notifications, newest first.
  // Mark-all/delete-all loop the single-item store actions rather than the
  // store's global markAllAsRead/clearAll, which are not trip-scoped and
  // would otherwise touch every other trip's notifications too.
  const allNotifications = useNotificationsStore((s) => s.notifications);
  const notifMarkAsRead = useNotificationsStore((s) => s.markAsRead);
  const notifToggleRead = useNotificationsStore((s) => s.toggleRead);
  const notifDeleteOne = useNotificationsStore((s) => s.deleteOne);
  const deletedExpenses = useTripStore((s) => s.deletedExpenses);
  const [dismissedLogIds, setDismissedLogIds] = useState<Set<string>>(new Set());

  const tripActivityNotifications = useMemo(() => {
    if (!activeTripId) return [];
    const base = buildTripActivityLog({
      tripId: activeTripId,
      expenses: expenses.filter((e) => e.tripId === activeTripId),
      recycled: deletedExpenses.filter((e) => e.tripId === activeTripId),
      members,
      notifications: allNotifications,
    });
    return dismissedLogIds.size > 0 ? base.filter((n) => !dismissedLogIds.has(n.id)) : base;
  }, [activeTripId, expenses, deletedExpenses, members, allNotifications, dismissedLogIds]);

  const tripActivityUnreadCount = useMemo(
    () => tripActivityNotifications.filter((n) => !n.read).length,
    [tripActivityNotifications],
  );
  const handleActivityMarkAllRead = useCallback(() => {
    tripActivityNotifications.forEach((n) => { if (!n.read && !n.id.startsWith('log-')) notifMarkAsRead(n.id); });
  }, [tripActivityNotifications, notifMarkAsRead]);
  const handleActivityDeleteOne = useCallback((id: string) => {
    if (id.startsWith('log-')) {
      setDismissedLogIds((prev) => new Set([...prev, id]));
    } else {
      notifDeleteOne(id);
    }
  }, [notifDeleteOne]);
  const handleActivityDeleteBatch = useCallback((ids: string[]) => {
    const logIdsToAdd: string[] = [];
    ids.forEach((id) => {
      if (id.startsWith('log-')) {
        logIdsToAdd.push(id);
      } else {
        notifDeleteOne(id);
      }
    });
    if (logIdsToAdd.length > 0) {
      setDismissedLogIds((prev) => new Set([...prev, ...logIdsToAdd]));
    }
  }, [notifDeleteOne]);
  const handleActivityDeleteAll = useCallback(() => {
    tripActivityNotifications.forEach((n) => {
      if (n.id.startsWith('log-')) {
        setDismissedLogIds((prev) => new Set([...prev, n.id]));
      } else {
        notifDeleteOne(n.id);
      }
    });
  }, [tripActivityNotifications, notifDeleteOne]);

  // Tab panes stay mounted once rendered (display:none swap, not unmount --
  // see the .tab-pane comment below), so a lazy SettingsTab would suspend on
  // the very first paint if simply dropped in unconditionally. Gate its
  // first mount on having actually visited the tab at least once; it then
  // stays mounted like the other panes.
  const [hasVisitedSettings, setHasVisitedSettings] = useState(activeTab === 'settings');
  const [hasVisitedMembers, setHasVisitedMembers] = useState(activeTab === 'members');
  const [hasVisitedNotes, setHasVisitedNotes] = useState(activeTab === 'notes');
  const [hasVisitedChat, setHasVisitedChat] = useState(activeTab === 'chat');
  const [pendingOpenSettle, setPendingOpenSettle] = useState(false);
  useEffect(() => {
    if (activeTab === 'settings') setHasVisitedSettings(true);
    if (activeTab === 'members') setHasVisitedMembers(true);
    if (activeTab === 'notes') setHasVisitedNotes(true);
    if (activeTab === 'chat') setHasVisitedChat(true);
  }, [activeTab]);

  useEffect(() => {
    if (!activeTripId) {
      setHasVisitedSettings(false);
      setHasVisitedChat(false);
    }
  }, [activeTripId]);

  // Native crossfade between tabs where supported -- browser-compositor
  // only, no animation library. flushSync forces the DOM update to happen
  // synchronously inside the transition callback, which is what the API
  // needs to capture old/new snapshots correctly with React's batching.
  const setActiveTab = useCallback((tab: Tab) => {
    recordTabSwitch(tab);
    // data-tab-dir steers the enableMotionPolish slide (index.css): content
    // enters from the side the nav pill is moving toward. Cleared once the
    // transition ends so trip open/close transitions don't inherit it.
    const order = currentTabOrder as readonly Tab[];
    const root = document.documentElement;
    const hops = order.indexOf(tab) - order.indexOf(activeTabRef.current);
    root.setAttribute('data-tab-dir', hops >= 0 ? 'next' : 'prev');
    // Jumping past a tab fades instead of sliding (enableNavPolish), so it doesn't read as sweeping through the tabs between.
    if (isNavPolish && Math.abs(hops) > 1) root.setAttribute('data-tab-jump', 'far');
    const transition = withViewTransition(
      () => {
        flushSync(() => setActiveTabRaw(tab));
      },
      [hops >= 0 ? 'tab-next' : 'tab-prev', ...(isNavPolish && Math.abs(hops) > 1 ? ['tab-far'] : [])],
    );
    const clearDir = () => {
      root.removeAttribute('data-tab-dir');
      root.removeAttribute('data-tab-jump');
    };
    // then(clear, clear), not finally(): `finished` rejects when a newer
    // transition interrupts this one, and finally() would re-throw that.
    if (transition) transition.finished.then(clearDir, clearDir);
    else clearDir();
  }, [recordTabSwitch, currentTabOrder, isNavPolish]);



  // Right-hand-friendly horizontal swipe between the bottom-nav tabs,
  // WhatsApp-style. Skips gestures that start on a row/map that already
  // owns horizontal drag (see data-no-tab-swipe in SwipeableRow/TripMapHero/
  // TripJourneyMap).
  // Swipe-completed changes use the raw setter, not setActiveTab's
  // view-transition crossfade -- the drag itself already animates the
  // handoff (the pane visually slides into place), so layering a
  // second, independent crossfade on top would fight it.
  const tabSwipe = useTabSwipe(swipeHost, currentTabOrder, activeTab, setActiveTabTracked);
  useEffect(() => {
    const shown = tabSwipe.previewTab;
    if (!shown) return;
    if (shown === 'members') setHasVisitedMembers(true);
    if (shown === 'notes') setHasVisitedNotes(true);
    if (shown === 'chat') setHasVisitedChat(true);
  }, [tabSwipe.previewTab]);

  // ?trip=<id>&tab=<tab> mirrors the open screen so a refresh or shared link
  // lands back on it. Read once at load, applied after trips have loaded;
  // replaceState (keeping history.state) so it never disturbs back-stack entries.
  const deepLinkOn = true;
  const extendedUndoOn = isFeatureEnabled('enableExtendedUndo', { tripId: activeTripId ?? undefined, userId: userId || undefined });
  const pendingDeepLinkRef = useRef<DeepLink | null | undefined>(undefined);
  if (pendingDeepLinkRef.current === undefined) {
    const parsed = parseDeepLink(window.location.search);
    pendingDeepLinkRef.current = parsed.tripId ? parsed : null;
  }
  const deepLinkTabRef = useRef<{ tripId: string; tab: string } | null>(null);
  useEffect(() => {
    const pending = pendingDeepLinkRef.current;
    if (!deepLinkOn || !initialized || !pending?.tripId) return;
    pendingDeepLinkRef.current = null;
    if (!trips.some((t) => t.id === pending.tripId)) return;
    if (pending.tab) deepLinkTabRef.current = { tripId: pending.tripId, tab: pending.tab };
    if (activeTripId !== pending.tripId) void selectTrip(pending.tripId);
  }, [deepLinkOn, initialized, trips, activeTripId, selectTrip]);
  useEffect(() => {
    const target = deepLinkTabRef.current;
    if (!target || target.tripId !== activeTripId) return;
    deepLinkTabRef.current = null;
    const tab = (currentTabOrder as readonly string[]).includes(target.tab) ? (target.tab as Tab) : null;
    if (!tab || tab === activeTabRef.current) return;
    if (tabBackHistoryOnRef.current) setTabTrail(['expenses']);
    setActiveTabRaw(tab);
  // trips/initialized/deepLinkOn re-run this after the effect above queues a tab
  }, [activeTripId, currentTabOrder, setTabTrail, trips, initialized, deepLinkOn]);
  useEffect(() => {
    if (!deepLinkOn || !initialized || pendingDeepLinkRef.current || deepLinkTabRef.current) return;
    const sync = () => {
      const search = withDeepLink(window.location.search, useTripStore.getState().activeTripId, activeTabRef.current);
      if (search !== window.location.search) {
        window.history.replaceState(window.history.state, '', window.location.pathname + search + window.location.hash);
      }
    };
    sync();
    // Opening a trip rewrites the *home* history entry to ?trip=… before the
    // back-stack pushes its own entry, so closing the trip (history.back())
    // lands on that stale URL after this effect already ran, and a reload
    // then reopened the trip. Re-sync after every back/forward step; the
    // timeout lets the popstate handlers' state updates settle first.
    let timer = 0;
    const onPop = () => { window.clearTimeout(timer); timer = window.setTimeout(sync, 0); };
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('popstate', onPop); window.clearTimeout(timer); };
  }, [deepLinkOn, initialized, activeTripId, activeTab]);

  // Bumped to tell MembersGroupsTab to open its add-member popup -- the
  // nav bar's FAB triggers this instead of add-expense while on the
  // Members tab (see NavTabs' onAddMember).
  const [addMemberSignal, setAddMemberSignal] = useState(0);


  // Appearance — 'system' follows the OS; 'light'/'dark' pin the "night
  // flight" variant explicitly. Persisted locally; it's a display
  // preference, not trip data, so it stays out of the IndexedDB store.
  type ThemePref = 'light' | 'dark' | 'oled' | 'system';
  const [themePref, setThemePref] = useState<ThemePref>(() => {
    try {
      const stored = localStorage.getItem('theme-pref');
      return stored === 'light' || stored === 'dark' || stored === 'oled' ? (stored as ThemePref) : 'system';
    } catch { return 'system'; }
  });

  // Layout effect so data-theme lands inside the same flushSync commit the
  // theme crossfade below snapshots; a passive effect could land after it.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (themePref === 'system') {
      delete root.dataset.theme;
      root.style.colorScheme = 'light dark';
    } else {
      root.dataset.theme = themePref;
      root.style.colorScheme = themePref === 'oled' ? 'dark' : themePref;
    }
    try { localStorage.setItem('theme-pref', themePref); } catch { /* storage blocked or full */ }
  }, [themePref]);
  // enableMotionPolish: the tapped trip card morphs into the dashboard
  // header (and back). Only one element may carry a view-transition-name at
  // a time, so the card is named just for the transition, never in CSS.
  const nameTripCard = (id: string | null) => {
    const card = id ? document.querySelector<HTMLElement>(`[data-trip-card="${CSS.escape(id)}"]`) : null;
    if (card) card.style.viewTransitionName = 'trip-hero';
    return () => { if (card) card.style.viewTransitionName = ''; };
  };
  const openTripAnimated = (id: string) => {
    // Always land on Balances when opening a trip from the list (Hub switch
    // trip leaves activeTab on 'hub' otherwise).
    setActiveTabRaw('expenses');
    if (!isMotionPolish) { withViewTransition(() => selectTrip(id)); return; }
    nameTripCard(id);
    withViewTransition(() => { flushSync(() => { void selectTrip(id); }); });
  };
  const closeTripAnimated = () => {
    if (!isMotionPolish) { withViewTransition(() => selectTrip(null)); return; }
    const id = activeTripId;
    let clear = () => {};
    const transition = withViewTransition(() => {
      flushSync(() => { void selectTrip(null); });
      clear = nameTripCard(id);
    });
    if (transition) transition.finished.then(() => clear(), () => clear());
    else clear();
  };
  const setThemePrefAnimated = useCallback((next: ThemePref) => {
    if (!isMotionPolish) { setThemePref(next); return; }
    withViewTransition(() => { flushSync(() => setThemePref(next)); });
  }, [isMotionPolish]);

  // Data Saver: device preference (see useDataSaverEnabled), gated behind
  // enableDataSaverMode. When active, the map backdrop (TripMapHero) stays
  // unmounted -- no tiles, no OSRM routing calls -- until the user taps to
  // reveal it, for this session only (revealing permanently would defeat
  // the point on the next visit).
  const dataSaverPref = useDataSaverEnabled();
  const dataSaverActive = isFeatureEnabled('enableDataSaverMode') && dataSaverPref;
  const [mapRevealedThisSession, setMapRevealedThisSession] = useState(false);

  // One-time nudge when the browser itself reports a constrained
  // connection (native Network Information API -- no polling, no deps).
  const [showDataSaverSuggestion, setShowDataSaverSuggestion] = useState(false);
  useEffect(() => {
    if (dataSaverPref) return;
    try {
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      const constrained = !!conn && (conn.saveData === true || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g');
      if (constrained && !localStorage.getItem('tt-data-saver-suggested')) {
        setShowDataSaverSuggestion(true);
      }
    } catch { /* Network Information API unavailable -- skip the suggestion */ }
  }, [dataSaverPref]);
  const dismissDataSaverSuggestion = () => {
    setShowDataSaverSuggestion(false);
    try { localStorage.setItem('tt-data-saver-suggested', '1'); } catch { /* storage blocked or full */ }
  };

  // App-wide micro-haptic tap feedback: fires a light pulse on any real
  // button/toggle press, everywhere in the app. Interactions that need a
  // stronger/curated pattern (success, warning, delete...) call
  // triggerHaptic explicitly in their own handler — that call runs after
  // this one in the same tick and simply overwrites the light pulse
  // (navigator.vibrate replaces any in-flight pattern), so nothing here
  // fights those.
  useEffect(() => {
    const HAPTIC_COOLDOWN_MS = 80;
    let lastFired = 0;
    const handleTapFeedback = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const interactive = target.closest(
        'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), input[type="checkbox"], input[type="radio"]'
      );
      if (!interactive) return;
      const now = Date.now();
      if (now - lastFired < HAPTIC_COOLDOWN_MS) return;
      lastFired = now;
      triggerHaptic('light');
    };
    document.body.addEventListener('pointerdown', handleTapFeedback, { capture: true, passive: true });
    return () => document.body.removeEventListener('pointerdown', handleTapFeedback, true);
  }, []);

  // Form states - Trips
  const [showAddTrip, setShowAddTrip] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [newTripName, setNewTripName] = useState('');
  const [newTripDestination, setNewTripDestination] = useState('');
  const [newTripStops, setNewTripStops] = useState<TripStop[]>([]);
  const [newTripStart, setNewTripStart] = useState('');
  const [newTripEnd, setNewTripEnd] = useState('');
  const [newTripCurrency, setNewTripCurrency] = useState('INR');

  // Superadmin Bug Ledger lives in the Ops Deck (SEC.08). Deep links
  // `#/bugs` land there instead of a full-screen overlay that left the portal.
  const openOpsBugs = () => {
    setAdminActiveTab('bugs');
    setIsTravelerPreview(false);
  };

  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#/bugs' || window.location.hash === '#/bug-tracker') {
        openOpsBugs();
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Local dev convenience only, and only against the dummy/offline Supabase
  // project (never a real one, never a production build): auto-sign-in as
  // superadmin so `npm run dev` lands straight on the Bug Ledger without
  // typing credentials. Against a real project the dev still logs in
  // manually through the normal Super User Login form — there's no
  // hardcoded account left to bootstrap from.
  useEffect(() => {
    if (!import.meta.env.DEV || !isMissingSupabaseEnv) return;
    if (!useTripStore.getState().isSuperadmin) {
      signInSuperadmin('dev@local', 'dev').catch(() => {});
    }
    openOpsBugs();
    if (window.location.hash !== '#/bugs') {
      window.location.hash = '#/bugs';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PWA Install Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPwaNudge, setShowPwaNudge] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setShowPwaNudge(false);
      try { localStorage.setItem('tt-pwa-nudge-dismissed', '1'); } catch { /* storage blocked */ }
    }
  };

  const dismissPwaNudge = () => {
    setShowPwaNudge(false);
    try { localStorage.setItem('tt-pwa-nudge-dismissed', '1'); } catch { /* storage blocked */ }
  };

  const maybeShowPwaNudge = (tripId: string) => {
    const nudgeOn = isFeatureEnabled('enablePwaInstallNudge', {
      tripId,
      userId: userId || undefined,
    });
    if (!nudgeOn || !deferredPrompt) return;
    try {
      if (localStorage.getItem('tt-pwa-nudge-dismissed')) return;
    } catch { /* storage blocked */ }
    const nonSettlementCount = useTripStore
      .getState()
      .expenses.filter((e) => e.tripId === tripId && !isSettlementExpense(e)).length;
    if (nonSettlementCount === 1) setShowPwaNudge(true);
  };



  // Form states - Groups
  // Form states
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseTemplate, setExpenseTemplate] = useState<ExpenseFormTemplate | undefined>(undefined);
  const [showSplitwiseImport, setShowSplitwiseImport] = useState(false);
  const settleDateRef = useRef(new Date().toISOString().split('T')[0]);
  const settleNoteRef = useRef('');
  const [activeTransitionSourceId, setActiveTransitionSourceId] = useState<string | null>(null);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [selectedReviewExpense, setSelectedReviewExpense] = useState<Expense | null>(null);

  // Tapping a notification opens that specific expense, refund, settlement, or tab
  const handleNotificationNavigate = useCallback((notification: AppNotification) => {
    const type = notification.data?.type;
    switch (type) {
      case 'expense_added':
      case 'expense_refunded':
      case 'expense_updated': {
        setActiveTab('ledger');
        const targetId = notification.data?.targetId || notification.data?.expenseId;
        const targetTitle = notification.data?.expenseTitle;
        let exp = targetId ? expenses.find((e) => e.id === targetId) : null;
        if (!exp && targetTitle) {
          exp = expenses.find((e) => e.tripId === (notification.tripId || activeTripId) && e.title === targetTitle) || null;
        }
        if (exp) {
          setSelectedReviewExpense(exp);
        }
        break;
      }
      case 'expense_deleted':
      case 'expense_restored':
        setActiveTab('ledger');
        break;
      case 'member_added':
      case 'member_added_notice':
      case 'member_joined':
        setActiveTab('members');
        break;
      case 'settlement':
      case 'settle':
      case 'settlement_reminder':
      case 'settlement_confirmation_requested': {
        setActiveTab('expenses');
        const targetId = notification.data?.targetId || notification.data?.expenseId;
        const targetTitle = notification.data?.expenseTitle;
        let exp = targetId ? expenses.find((e) => e.id === targetId) : null;
        if (!exp && targetTitle) {
          exp = expenses.find((e) => e.tripId === (notification.tripId || activeTripId) && e.title === targetTitle) || null;
        }
        if (exp) {
          setSelectedReviewExpense(exp);
        }
        break;
      }
      case 'chat_message':
        if (isChatFirstNav || isDockUi) {
          setActiveTab('chat');
        } else {
          setActiveTab('notes');
          setPendingNotesView('chat');
        }
        break;
      default:
        break;
    }
  }, [setActiveTab, expenses, activeTripId, isChatFirstNav, isDockUi, setSelectedReviewExpense]);
  // Queue of expense ids still to review after "Review N affected expenses"
  // (a member was removed) — save/cancel on the open form advances to the
  // next id instead of just closing, so the whole batch can be worked
  // through in one pass instead of hunting each one down individually.
  const [reviewQueue, setReviewQueue] = useState<string[]>([]);

  // Expense list search & filters
  const [expenseSearch, setExpenseSearch] = useState('');
  const [expenseFilterCategory, setExpenseFilterCategory] = useState('');
  const [expenseFilterMember, setExpenseFilterMember] = useState('');
  const [expenseFilterDateFrom, setExpenseFilterDateFrom] = useState('');
  const [expenseFilterDateTo, setExpenseFilterDateTo] = useState('');
  const [expenseFilterAmountMin, setExpenseFilterAmountMin] = useState('');
  const [expenseFilterAmountMax, setExpenseFilterAmountMax] = useState('');
  const [expenseFilterRelation, setExpenseFilterRelation] = useState<'' | 'paidByMe' | 'involvesMe'>('');
  const [expenseFilterLocation, setExpenseFilterLocation] = useState('');
  // Mirrors Flutter's EntryKind filter (domain/logic/expense_list_logic.dart) added this session.
  const [expenseFilterEntryKind, setExpenseFilterEntryKind] = useState<'' | 'expense' | 'refund'>('');
  const [expenseFilterExcludedOnly, setExpenseFilterExcludedOnly] = useState(false);
  // Rendered at the top level (see ExpenseFilterDrawer near the other
  // full-screen overlays below) rather than inside ExpenseList/TripContentSheet
  // -- .trip-sheet has overflow:hidden, which clips position:fixed
  // descendants in-tree, so a full-screen modal nested that deep was
  // silently cropped to the sheet's own bounds (header/close button gone,
  // trip hero bleeding through above it). Lifting the state here also means
  // cross-linking into the ledger can force it closed instead of it
  // surviving (tab panes stay mounted, just display:none) into a stale
  // "drawer still open" state on the tab you just navigated to.
  const [showExpenseFilterDrawer, setShowExpenseFilterDrawer] = useState(false);



  // Undo delete toast state
  const [pendingDeleteExpense, setPendingDeleteExpense] = useState<Expense | null>(null);
  const [pendingAddedExpense, setPendingAddedExpense] = useState<Expense | null>(null);
  const [justSavedExpenseId, setJustSavedExpenseId] = useState<string | null>(null);
  const [undoTimer, setUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [addedUndoTimer, setAddedUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [justSavedTimer, setJustSavedTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [pendingDeleteTrip, setPendingDeleteTrip] = useState<Trip | null>(null);
  const [tripUndoTimer, setTripUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [pendingArchiveTrip, setPendingArchiveTrip] = useState<Trip | null>(null);
  const [archiveUndoTimer, setArchiveUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [pendingDeleteGroup, setPendingDeleteGroup] = useState<Group | null>(null);
  const [groupUndoTimer, setGroupUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  // enableExtendedUndo: one generic slot for member delete/archive and
  // recorded-settlement undo. A deferred action (member delete) commits via
  // onExpire; staging a new toast, or unmounting, commits the pending one
  // first so a quick second action never silently drops the first.
  type ExtendedUndo = { key: string; message: string; undoLabel: string; onUndo: () => void; onExpire?: () => void };
  const [extendedUndo, setExtendedUndo] = useState<ExtendedUndo | null>(null);
  const extendedUndoRef = useRef<ExtendedUndo | null>(null);
  const extendedUndoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingDeleteMemberId, setPendingDeleteMemberId] = useState<string | null>(null);
  // Undo-edit: unlike delete, the edit is already applied (the form is
  // closed) -- this snapshot is what undo re-applies via updateExpense to
  // revert it, going through the same optimistic/offline-queue path as any
  // other edit.
  const [pendingEditExpense, setPendingEditExpense] = useState<Expense | null>(null);
  const [editUndoTimer, setEditUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  // JSON Import state
  const [importJson, setImportJson] = useState('');
  const [showImportArea, setShowImportArea] = useState(false);
  const [importStatus, setImportStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);

  // Confirm dialog (replaces window.confirm)
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

  // Share trip modal
  const [showShareTrip, setShowShareTrip] = useState(false);
  const [showMembersRequiredNotice, setShowMembersRequiredNotice] = useState(false);
  const [showGlobalSettings, setShowGlobalSettings] = useState(false);
  const globalSettingsCloseRef = useRef<(() => void) | null>(null);
  const [bypassEnvWarning, setBypassEnvWarning] = useState(false);
  const isSuperadmin = useTripStore((s) => s.isSuperadmin);
  const setTripMuted = useTripStore((s) => s.setTripMuted);
  const freezeTrip = useTripStore((s) => s.freezeTrip);
  const isActiveTripMuted = useTripStore((s) =>
    activeTripId ? s.isTripMuted(activeTripId) : false
  );
  const isTravelerPreview = useTripStore((s) => s.isTravelerPreview);
  const setIsTravelerPreview = useTripStore((s) => s.setIsTravelerPreview);
  const [adminActiveTab, setAdminActiveTab] = useState<AdminTab>('command');

  // Command Palette & Trip Wrapped States
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showCmdKHint, setShowCmdKHint] = useState(() => { try { return !localStorage.getItem('tt-cmdk-hint-seen'); } catch { return false; } });
  const [showTripWrapped, setShowTripWrapped] = useState(false);
  const [showCloseout, setShowCloseout] = useState(false);
  const [showTripActionSheet, setShowTripActionSheet] = useState(false);
  const [showTripSettings, setShowTripSettings] = useState(false);
  const [settingsSubScreen, setSettingsSubScreen] = useState<'categories' | 'recycle-bin' | null>(null);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showSmartQuickAdd, setShowSmartQuickAdd] = useState(false);
  const [smartQuickAddAutoListen, setSmartQuickAddAutoListen] = useState(false);
  const [showOfflineSnapshot, setShowOfflineSnapshot] = useState(false);
  const [showDocumentVault, setShowDocumentVault] = useState(false);
  const [showLiveLocationShare, setShowLiveLocationShare] = useState(false);
  const [showMediaGallery, setShowMediaGallery] = useState(false);
  const [showFxRates, setShowFxRates] = useState(false);
  const { peers: activePeers, lastSeenByUserId } = usePeerPresence(activeTripId);

  // Global Traveler Keyboard Shortcuts (Cmd+K, N for expense, 1-4 tabs, / search, ? help)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Universal Cmd+K / Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
        return;
      }

      // If user is inside an input, textarea, or contentEditable, don't hijack alphanumeric keys
      const target = e.target as HTMLElement | null;
      const isInputActive =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isInputActive) return;

      // Without modifiers (no Alt, Ctrl, Cmd):
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        // '?' shows Keyboard Shortcuts cheatsheet
        if (e.key === '?') {
          e.preventDefault();
          setShowShortcutsModal((prev) => !prev);
          return;
        }

        // '/' focuses search bar or opens command palette
        if (e.key === '/') {
          e.preventDefault();
          const searchEl = document.querySelector<HTMLInputElement>('input[type="search"], input[placeholder*="Search"]');
          if (searchEl) {
            searchEl.focus();
            searchEl.select();
          } else {
            setShowCommandPalette(true);
          }
          return;
        }

        // Inside an active trip:
        if (activeTripId && !showAddExpense && !showCommandPalette) {
          // 'N' or 'n' opens new expense form
          if (e.key.toLowerCase() === 'n') {
            e.preventDefault();
            setShowAddExpense(true);
            return;
          }

          // 'S' or 's' jumps directly to settlements / balances
          if (e.key.toLowerCase() === 's') {
            e.preventDefault();
            setActiveTab('expenses');
            return;
          }

          // 1-4 switch tabs
          if (e.key === '1') {
            e.preventDefault();
            setActiveTab('expenses');
            return;
          }
          if (e.key === '2') {
            e.preventDefault();
            setActiveTab('ledger');
            return;
          }
          if (e.key === '3') {
            e.preventDefault();
            setActiveTab('members');
            return;
          }
          if (e.key === '4' && showNotesTab) {
            e.preventDefault();
            setActiveTab('notes');
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTripId, showAddExpense, showCommandPalette, setActiveTab, showNotesTab]);

  // Superadmin-set kill-switch (Ops Deck > Flags > Fleet Controls). Checked
  // once per load, not polled -- a superadmin flipping it mid-session
  // affects other users' next load, not their currently-open tab.
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  useEffect(() => {
    if (isSuperadmin) return;
    fetchAppFlag('maintenance_mode')
      .then((v) => setMaintenanceMode(v === true))
      .catch(() => {});
    fetchAppFlag('maintenance_window')
      .then((v) => {
        const w = v as { start?: string; end?: string } | null;
        if (!w?.start || !w?.end) return;
        const now = Date.now();
        if (now >= new Date(w.start).getTime() && now <= new Date(w.end).getTime()) {
          setMaintenanceMode(true);
        }
      })
      .catch(() => {});
  }, [isSuperadmin]);

  // Lock background scroll when any modal is active
  useScrollLock(Boolean(showTripActionSheet || showShareTrip || showTripWrapped || showCloseout || (!isDesktopInspector && selectedReviewExpense) || confirmRequest || showGlobalSettings || showAddExpense || showExpenseFilterDrawer || showSmartQuickAdd || showOfflineSnapshot || showMediaGallery || showSplitwiseImport || showDocumentVault));

  const syncQueue = useTripStore((s) => s.syncQueue);
  const dirtyExpenseIds = useMemo(() => collectDirtyExpenseIds(syncQueue), [syncQueue]);
  const pendingConflicts = useTripStore((s) => s.pendingConflicts);
  const [snoozedConflictId, setSnoozedConflictId] = useState<string | null>(null);
  const conflictExpenseIds = useMemo(
    () => new Set(pendingConflicts.map((c) => c.expenseId)),
    [pendingConflicts]
  );
  const resolveConflictKeepLocal = useTripStore((s) => s.resolveConflictKeepLocal);
  const resolveConflictAcceptServer = useTripStore((s) => s.resolveConflictAcceptServer);
  const sessionExpired = useTripStore((s) => s.sessionExpired);
  const processQueue = useTripStore((s) => s.processQueue);
  const refreshActiveTripExpenses = useTripStore((s) => s.refreshActiveTripExpenses);

  // Load state on mount
  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    void import('./utils/passReminders').then((m) => m.bindWebPassReminderFlush());
  }, []);

  // Track browser connectivity and live syncing state for the backend sync status pill
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);

  // enableMotionPolish: a short "Back online" note after a real reconnect
  // (the 'online' event), telling the traveler their offline edits went up.
  const [reconnectNote, setReconnectNote] = useState<string | null>(null);
  useEffect(() => {
    if (!reconnectNote) return;
    const t = window.setTimeout(() => setReconnectNote(null), 2800);
    return () => window.clearTimeout(t);
  }, [reconnectNote]);

  const handleOnlineSync = useCallback(async (fromReconnect = false) => {
    setIsOnline(true);
    setIsSyncing(true);
    const queuedCount = useTripStore.getState().syncQueue.length;
    try {
      await processQueue();
      await refreshActiveTripExpenses();
      useTripStore.getState().updateLastBackendSyncedAt(Date.now());
      if (queuedCount > 0) {
        triggerHaptic('success');
      }
      if (fromReconnect && isMotionPolish) {
        setReconnectNote(
          queuedCount > 0
            ? `Back online · ${queuedCount} ${queuedCount === 1 ? 'change' : 'changes'} synced`
            : 'Back online',
        );
      }
    } catch (err) {
      console.error('Online auto-sync error:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [processQueue, refreshActiveTripExpenses, isMotionPolish]);

  useEffect(() => {
    const handleOnline = () => {
      void handleOnlineSync(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setIsSyncing(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [handleOnlineSync]);

  // Only flush queued changes on mount if items are actually pending offline
  useEffect(() => {
    if (navigator.onLine && syncQueue.length > 0) {
      void handleOnlineSync();
    }
  }, [handleOnlineSync, syncQueue.length]);

  const visibleTrips = useMemo(
    () =>
      trips
        .filter((t) => t.id !== pendingDeleteTrip?.id && !t.archived)
        .sort((a, b) => {
          const dateA = a.startDate || '';
          const dateB = b.startDate || '';
          if (dateA && dateB && dateA !== dateB) return dateB.localeCompare(dateA);
          return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
        }),
    [trips, pendingDeleteTrip]
  );
  const archivedTrips = useMemo(() => trips.filter((t) => t.archived), [trips]);
  const activeTrip = useMemo(() => trips.find((t) => t.id === activeTripId), [trips, activeTripId]);
  const editingExpense = useMemo(() => expenses.find((e) => e.id === editingExpenseId) || null, [expenses, editingExpenseId]);

  // Auto-resolve tourism cover photo for the active trip. A typed destination
  // is the only query — a previously saved cover may be a stop or the trip name.
  useEffect(() => {
    if (!activeTrip) return;
    const destination = activeTrip.destination?.trim() || '';
    const candidates = destination
      ? [destination]
      : [
          ...(activeTrip.stops?.map((s) => s.name) || []),
          activeTrip.name || '',
        ].filter(Boolean);

    if (candidates.length === 0) return;
    if (!destination && activeTrip.coverImageUrl) return;

    const key = `${activeTrip.id}::${candidates.join('|')}`;
    if (resolvedCoverKeys.has(key)) return;
    resolvedCoverKeys.add(key);

    fetchPlaceCoverImage(candidates)
      .then((url) => {
        if (url) {
          useTripStore.setState((state) => ({
            trips: state.trips.map((t) => (t.id === activeTrip.id ? { ...t, coverImageUrl: url } : t)),
          }));
        }
      })
      .catch(() => {});
  }, [activeTrip?.id, activeTrip?.coverImageUrl, activeTrip?.destination, activeTrip?.name, activeTrip?.stops]);

  // Reset expense filters when switching trips
  useEffect(() => {
    setExpenseSearch('');
    setExpenseFilterCategory('');
    setExpenseFilterMember('');
    setExpenseFilterDateFrom('');
    setExpenseFilterDateTo('');
  }, [activeTripId]);

  // Track scroll on active tab-pane with directional hysteresis for smooth fluid header morphing
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);
  // Static dark tone so header chrome stays legible on the pastel map
  // without WebGL pixel sampling.
  const [headerTone, setHeaderTone] = useState<'light' | 'dark'>('light');
  const [sheetFull, setSheetFull] = useState(false);

  // Map peek then auto-expand (flag enableMapPeekThenExpand): a trip opens with the sheet at half over the live
  // map, holds 1.2s once the map has drawn, then slides the sheet to full. Expands anyway after 4s when the map is
  // slow. Any touch, click or wheel during the peek cancels it. Data saver keeps the map off, so no peek there.
  // Trip Home opens full screen like the app; the trip menu's Map entry brings the map back.
  const [mapRequest, setMapRequest] = useState(0);
  const mapPeekOn = Boolean(activeTrip) && !dataSaverActive && !tripHomeOn &&
    isFeatureEnabled('enableMapPeekThenExpand', { tripId: activeTrip?.id, userId: userId || undefined });
  const sheetStartFull =
    (true || dataSaverActive) && !mapPeekOn;
  const [mapPeekExpand, setMapPeekExpand] = useState(false);
  const mapPeekPendingRef = useRef(false);
  const mapPeekTimerRef = useRef<number | null>(null);
  const finishMapPeek = useCallback(() => {
    if (!mapPeekPendingRef.current) return;
    mapPeekPendingRef.current = false;
    setMapPeekExpand(true);
  }, []);
  const onPeekMapShown = useCallback(() => {
    if (!mapPeekPendingRef.current) return;
    if (mapPeekTimerRef.current !== null) window.clearTimeout(mapPeekTimerRef.current);
    mapPeekTimerRef.current = window.setTimeout(finishMapPeek, 1200);
  }, [finishMapPeek]);
  useEffect(() => {
    if (!mapPeekOn || !activeTrip?.id) return;
    mapPeekPendingRef.current = true;
    mapPeekTimerRef.current = window.setTimeout(finishMapPeek, 4000);
    const cancel = () => {
      mapPeekPendingRef.current = false;
      if (mapPeekTimerRef.current !== null) window.clearTimeout(mapPeekTimerRef.current);
    };
    window.addEventListener('pointerdown', cancel, true);
    window.addEventListener('wheel', cancel, { capture: true, passive: true });
    return () => {
      cancel();
      window.removeEventListener('pointerdown', cancel, true);
      window.removeEventListener('wheel', cancel, true);
    };
    // Once per trip open: flag flips after that do not restart the peek.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrip?.id]);
  // forceFull acts on its rising edge only: drop the signal right after so chat focus can raise it again later.
  useEffect(() => {
    if (mapPeekExpand) setMapPeekExpand(false);
  }, [mapPeekExpand]);
  // Status bar icons need to flip with whatever's actually behind them:
  // the map's static dark tone while the header's showing, the app surface's
  // own theme once the sheet goes full-screen over everything.
  useEffect(() => {
    const backgroundIsBright = sheetFull ? resolveTheme() === 'light' : headerTone === 'dark';
    syncStatusBarTone(backgroundIsBright);
  }, [sheetFull, headerTone]);
  // Route-stops chip row starts collapsed -- it's the least essential
  // header row (the map already shows the route), so keeping it closed by
  // default gives the eyebrow date row more breathing room instead of
  // competing with it for the header's fixed height budget.
  const [stopsExpanded, setStopsExpanded] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let ticking = false;

    const handleScroll = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLElement) || !target.classList.contains('tab-pane')) {
        return;
      }

      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollTop = target.scrollTop;

          // Compact while scrolled; expand only at the true top. Early expand on
          // scroll-up (near ~120px) grew the absolute header over Spend filters
          // / page chrome before padding caught up — keep compact until ≤15px.
          if (currentScrollTop <= 15 && isHeaderScrolled) {
            setIsHeaderScrolled(false);
          } else if (currentScrollTop > 45 && !isHeaderScrolled) {
            setIsHeaderScrolled(true);
          }

          ticking = false;
        });
        ticking = true;
      }
    };

    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', handleScroll, true);
  }, [isHeaderScrolled]);

  useEffect(() => {
    setIsHeaderScrolled(false);
  }, [activeTripId, activeTab]);

  // .tab-pane padding-top follows the floating header's live height. Measure
  // in useLayoutEffect so expand/collapse at the top updates padding before
  // paint (avoids one frame of Spend filters under the taller header).
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) {
      document.documentElement.style.removeProperty('--trip-header-height');
      return;
    }

    // Skip the write when the height hasn't actually changed -- the padding
    // this var drives (index.css) shifts scroll position when it moves,
    // which the scroll listener above can read as a scroll event, which can
    // toggle isHeaderScrolled and resize the header again. Only writing on
    // a real change breaks that feedback cycle instead of letting it thrash.
    let lastHeight = -1;
    const updateHeight = () => {
      const next = header.offsetHeight;
      if (next === lastHeight) return;
      lastHeight = next;
      document.documentElement.style.setProperty('--trip-header-height', `${next}px`);
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    return () => observer.disconnect();
  }, [activeTripId, activeTab, isHeaderScrolled]);

  const activeTripExpenses = useMemo(() => {
    return expenses
      .filter((e) => e.tripId === activeTripId)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [expenses, activeTripId]);

  // Device <-> backend sync status for the header pill.
  //
  // Live states:
  // 1. 'offline': Browser is offline.
  // 2. 'syncing': Currently executing queue draining or server refresh.
  // 3. 'session-expired': Auth token expired.
  // 4. 'out-of-sync': Local changes in queue that couldn't be sent.
  // 5. 'synced': Connected and up-to-date.
  type SyncStatus = 'offline' | 'syncing' | 'session-expired' | 'out-of-sync' | 'synced';
  const failedSyncCount = syncQueue.filter((item) => item.lastError || item.needsAttention).length;
  const syncStatus: SyncStatus = useMemo(() => {
    if (failedSyncCount > 0) return 'out-of-sync';
    if (!isOnline) return 'offline';
    if (isSyncing) return 'syncing';
    if (sessionExpired) return 'session-expired';
    if (syncQueue.length > 0) return 'out-of-sync';
    return 'synced';
  }, [isOnline, isSyncing, sessionExpired, syncQueue.length, failedSyncCount]);

  const syncStatusLabel = useMemo(() => {
    if (failedSyncCount > 0) return `Failed ${failedSyncCount}`;
    if (syncStatus === 'offline') return syncQueue.length > 0 ? 'Waiting' : 'Saved';
    if (syncStatus === 'syncing' || syncStatus === 'out-of-sync') return 'Waiting';
    if (syncStatus === 'session-expired') return 'Session expired';
    return 'Saved';
  }, [syncStatus, syncQueue.length, failedSyncCount]);

  const handleSyncClick = async () => {
    if (syncStatus === 'session-expired') {
      signOut();
      return;
    }
    if (failedSyncCount > 0) {
      triggerHaptic('light');
      window.dispatchEvent(new Event('tt-open-sync-drawer'));
      return;
    }
    if (!isOnline || isSyncing) return;
    triggerHaptic('light');
    setIsSyncing(true);
    try {
      await processQueue();
      await refreshActiveTripExpenses();
      useTripStore.getState().updateLastBackendSyncedAt(Date.now());
    } finally {
      setIsSyncing(false);
    }
  };


  // Search + category/member filters, applied only to the visible expense list
  // Get active trip members and groups
  const activeTripMembers = useMemo(() => {
    return activeTrip
      ? activeTrip.memberIds.map((id) => members[id]).filter(Boolean)
      : [];
  }, [activeTrip, members]);

  const visibleMembers = useMemo(() => activeTripMembers.filter((m) => !m.archived), [activeTripMembers]);
  const archivedMembers = useMemo(() => activeTripMembers.filter((m) => m.archived), [activeTripMembers]);

  const activeTripGroups = useMemo(() => {
    return activeTrip
      ? (activeTrip.groupIds || []).map((id) => groups[id]).filter(Boolean)
      : [];
  }, [activeTrip, groups]);

  const visibleTripGroups = useMemo(() => {
    return activeTripGroups.filter((g) => g.id !== pendingDeleteGroup?.id);
  }, [activeTripGroups, pendingDeleteGroup]);

  // Permission model: admin = trip creator or any member with admin role.
  // Participant = the member they've claimed via /join (own-expenses only,
  // can only settle transfers they're the payer or payee of).
  const isAdmin = useMemo(() => {
    if (!activeTrip) return false;
    if (userId && activeTrip.ownerId === userId) return true;
    if (userId) {
      const myMember = activeTripMembers.find((m) => m.linkedUserId === userId);
      if (myMember && activeTrip.adminMemberIds && activeTrip.adminMemberIds.includes(myMember.id)) {
        return true;
      }
    }
    // In guest/offline mode or when no admin list is defined yet
    if (!userId && (!activeTrip.adminMemberIds || activeTrip.adminMemberIds.length === 0)) {
      return true;
    }
    return false;
  }, [activeTrip, userId, activeTripMembers]);
  const myMemberId = useMemo(() => activeTripMembers.find((m) => m.linkedUserId === userId)?.id ?? null, [activeTripMembers, userId]);
  const chatHasUnread = useTripChatUnread({
    tripId: activeTripId || undefined,
    memberId: myMemberId,
    enabled: Boolean(
      isTripChatEnabled &&
      isFeatureEnabled('enableChatUnreadOnNotes', {
        tripId: activeTripId || undefined,
        userId: userId || undefined,
      })
    ),
    isViewingChat: isChatFirstNav ? activeTab === 'chat' : activeTab === 'notes' && chatViewActive,
  });
  const chatUnreadCount = useTripChatUnreadCount({
    tripId: activeTripId || undefined,
    memberId: myMemberId,
    hasUnread: chatHasUnread,
    enabled: isNavPolish,
  });

  // Keep live-location heartbeats alive after the share sheet closes, as long
  // as the app is open and this trip still has is_sharing = true.
  useEffect(() => {
    if (!activeTripId || !userId || !myMemberId) {
      stopLiveLocationHeartbeat();
      return;
    }
    if (!isFeatureEnabled('enableLiveLocationShare', { tripId: activeTripId, userId })) {
      stopLiveLocationHeartbeat();
      return;
    }
    let cancelled = false;
    getMyLocationShare(activeTripId)
      .then((share) => {
        if (cancelled) return;
        if (share?.isSharing) startLiveLocationHeartbeat(activeTripId);
        else stopLiveLocationHeartbeat(activeTripId);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      stopLiveLocationHeartbeat();
    };
  }, [activeTripId, userId, myMemberId, isFeatureEnabled]);

  const filteredExpenses = useMemo(() => {
    const min = expenseFilterAmountMin.trim() ? Number(expenseFilterAmountMin) : null;
    const max = expenseFilterAmountMax.trim() ? Number(expenseFilterAmountMax) : null;
    return activeTripExpenses.filter((e) => {
      if (expenseSearch.trim() && !e.title.toLowerCase().includes(expenseSearch.trim().toLowerCase())) return false;
      if (expenseFilterCategory && e.category !== expenseFilterCategory) return false;
      if (expenseFilterMember && e.paidBy !== expenseFilterMember && !e.splitMemberIds.includes(expenseFilterMember)) return false;
      if (expenseFilterDateFrom && e.date < expenseFilterDateFrom) return false;
      if (expenseFilterDateTo && e.date > expenseFilterDateTo) return false;
      if (min !== null && !Number.isNaN(min) && e.amount < min) return false;
      if (max !== null && !Number.isNaN(max) && e.amount > max) return false;
      if (myMemberId) {
        if (expenseFilterRelation === 'paidByMe' && e.paidBy !== myMemberId) return false;
        if (expenseFilterRelation === 'involvesMe' && e.paidBy !== myMemberId && !e.splitMemberIds.includes(myMemberId)) return false;
      }
      if (expenseFilterLocation && e.location?.placeName !== expenseFilterLocation) return false;
      if (expenseFilterEntryKind && (expenseFilterEntryKind === 'refund') !== isRefund(e)) return false;
      if (expenseFilterExcludedOnly && !e.excludeFromTotals) return false;
      return true;
    });
  }, [
    activeTripExpenses,
    expenseSearch,
    expenseFilterCategory,
    expenseFilterMember,
    expenseFilterDateFrom,
    expenseFilterDateTo,
    expenseFilterAmountMin,
    expenseFilterAmountMax,
    expenseFilterRelation,
    expenseFilterLocation,
    expenseFilterEntryKind,
    expenseFilterExcludedOnly,
    myMemberId,
  ]);

  const hasActiveExpenseFilters = useMemo(() => {
    return !!(
      expenseSearch ||
      expenseFilterCategory ||
      expenseFilterMember ||
      expenseFilterDateFrom ||
      expenseFilterDateTo ||
      expenseFilterAmountMin ||
      expenseFilterAmountMax ||
      expenseFilterRelation ||
      expenseFilterLocation ||
      expenseFilterEntryKind ||
      expenseFilterExcludedOnly
    );
  }, [
    expenseSearch,
    expenseFilterCategory,
    expenseFilterMember,
    expenseFilterDateFrom,
    expenseFilterDateTo,
    expenseFilterAmountMin,
    expenseFilterAmountMax,
    expenseFilterRelation,
    expenseFilterLocation,
    expenseFilterEntryKind,
    expenseFilterExcludedOnly,
  ]);

  const clearExpenseFilters = () => {
    setExpenseSearch('');
    setExpenseFilterCategory('');
    setExpenseFilterMember('');
    setExpenseFilterDateFrom('');
    setExpenseFilterDateTo('');
    setExpenseFilterAmountMin('');
    setExpenseFilterAmountMax('');
    setExpenseFilterRelation('');
    setExpenseFilterLocation('');
    setExpenseFilterEntryKind('');
    setExpenseFilterExcludedOnly(false);
  };

  const expenseLocations = useMemo(() => {
    return [...new Set(
      activeTripExpenses.map((e) => e.location?.placeName).filter((p): p is string => !!p)
    )];
  }, [activeTripExpenses]);

  // Settlements and Net balances calculation
  const { balances, transfers } = useMemo(() => {
    return activeTrip
      ? calculateSettlements(activeTrip, members, expenses, visibleTripGroups)
      : { balances: [], transfers: [] };
  }, [activeTrip, members, expenses, visibleTripGroups]);

  const settlementCloseout = useMemo(
    () => summarizeSettlement(balances, transfers),
    [balances, transfers],
  );

  // Filters out settlements to keep expense analytics clean
  // enableCompactSummary: charts collapse into a "Spending breakdown" row and
  // an expense-less trip gets a start card. Open/closed is a per-device pref.
  const compactSummaryOn = !!activeTripId && isFeatureEnabled('enableCompactSummary', { tripId: activeTripId, userId: userId || undefined });
  const [breakdownOpen, setBreakdownOpen] = useState(() => {
    // Calm desk: start collapsed; traveler can expand this session without being forced shut.
    if (isCalmDesk) return false;
    try { return localStorage.getItem('tt-summary-breakdown-open') === '1'; } catch { return false; }
  });
  const toggleBreakdown = (open: boolean) => {
    setBreakdownOpen(open);
    try { localStorage.setItem('tt-summary-breakdown-open', open ? '1' : '0'); } catch { /* storage blocked */ }
  };
  const expensesLoadingTripId = useTripStore((s) => s.expensesLoadingTripId);
  const nonSettlementExpenses = useMemo(() => {
    // approvalStatus === 'pending_approval' (enableExpenseApprovalThreshold)
    // stays out of every money total here -- it's still visible in the
    // expense list itself (activeTripExpenses, unfiltered) so it can be
    // reviewed and approved, it just doesn't move any balance yet.
    // excludeFromTotals (enableExpenseExclusion) is the traveler's own "count in totals" toggle.
    return activeTripExpenses.filter((e) => !isSettlementExpense(e) && e.approvalStatus !== 'pending_approval' && !e.excludeFromTotals);
  }, [activeTripExpenses]);

  const totalSpent = useMemo(() => {
    return nonSettlementExpenses.reduce((sum, e) => sum + netAmount(e), 0);
  }, [nonSettlementExpenses]);

  // Category breakdown calculations
  const categoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    categories.forEach((cat) => {
      totals[cat.id] = 0;
    });
    nonSettlementExpenses.forEach((exp) => {
      totals[exp.category] = (totals[exp.category] || 0) + netAmount(exp);
    });
    return totals;
  }, [categories, nonSettlementExpenses]);

  const categoryData = useMemo(() => {
    return Object.entries(categoryTotals)
      .map(([catId, amount]) => {
        const cat = categories.find((c) => c.id === catId);
        return {
          id: catId,
          name: cat ? cat.name : 'Other',
          icon: cat?.icon || '🏷️',
          amount,
          percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
        };
      })
      .filter((d) => d.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [categoryTotals, categories, totalSpent]);

  // Member spend calculations
  const memberSpentMap = useMemo(() => {
    const spentMap: Record<string, number> = {};
    visibleMembers.forEach((m) => {
      spentMap[m.id] = 0;
    });
    nonSettlementExpenses.forEach((exp) => {
      if (exp.paidByShares && Object.keys(exp.paidByShares).length > 0) {
        Object.entries(exp.paidByShares).forEach(([payerId, paidAmount]) => {
          if (spentMap[payerId] !== undefined) {
            spentMap[payerId] += paidAmount;
          }
        });
      } else if (spentMap[exp.paidBy] !== undefined) {
        spentMap[exp.paidBy] += exp.amount;
      }
    });
    return spentMap;
  }, [visibleMembers, nonSettlementExpenses]);

  const memberSpentList = useMemo(() => {
    return visibleMembers.map((m) => ({
      id: m.id,
      name: m.name,
      amount: memberSpentMap[m.id] || 0,
      percentage: totalSpent > 0 ? ((memberSpentMap[m.id] || 0) / totalSpent) * 100 : 0,
    })).sort((a, b) => b.amount - a.amount);
  }, [visibleMembers, memberSpentMap, totalSpent]);

  const biggestSpender = useMemo(() => {
    return memberSpentList[0] && memberSpentList[0].amount > 0 ? memberSpentList[0].name : 'N/A';
  }, [memberSpentList]);

  const averageCost = useMemo(() => {
    return visibleMembers.length > 0 ? totalSpent / visibleMembers.length : 0;
  }, [visibleMembers.length, totalSpent]);

  // Daily spend timeline calculations
  const dailySpendData = useMemo(() => {
    const dailyTotals: Record<string, number> = {};
    nonSettlementExpenses.forEach((exp) => {
      const dateStr = exp.date;
      dailyTotals[dateStr] = (dailyTotals[dateStr] || 0) + exp.amount;
    });

    const sortedDates = Object.keys(dailyTotals).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    return sortedDates.map((dateStr) => {
      const dateObj = new Date(dateStr);
      const formattedDate = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
      return {
        rawDate: dateStr,
        dateLabel: formattedDate,
        amount: dailyTotals[dateStr] || 0,
      };
    });
  }, [nonSettlementExpenses]);





  // Form submissions
  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTripName || !newTripStart || !newTripEnd) return;
    const cleanStops = newTripStops.filter((s) => s.name.trim().length > 0);
    if (editingTripId) {
      await updateTrip(editingTripId, newTripName, newTripStart, newTripEnd, newTripDestination.trim() || undefined, cleanStops);
    } else {
      await createTrip(newTripName, newTripStart, newTripEnd, newTripCurrency, newTripDestination.trim() || undefined, cleanStops);
    }
    setNewTripName('');
    setNewTripDestination('');
    setNewTripStops([]);
    setNewTripStart('');
    setNewTripEnd('');
    setNewTripCurrency('INR');
    setEditingTripId(null);
    setShowAddTrip(false);
  };

  const handleStartEditTrip = (trip: Trip) => {
    setEditingTripId(trip.id);
    setNewTripName(trip.name);
    setNewTripDestination(trip.destination || '');
    setNewTripStops(trip.stops ? [...trip.stops] : []);
    setNewTripStart(trip.startDate);
    setNewTripEnd(trip.endDate);
    setNewTripDestination(trip.destination || '');
    setShowAddTrip(true);
  };

  const handleCancelTripForm = () => {
    setEditingTripId(null);
    setNewTripName('');
    setNewTripDestination('');
    setNewTripStops([]);
    setNewTripStart('');
    setNewTripEnd('');
    setNewTripCurrency('INR');
    setNewTripDestination('');
    setShowAddTrip(false);
  };

  const handleSaveMember = async (
    name: string,
    id: string | null,
    linkedUserId?: string | null,
    dates?: { joinDate?: string | null; leaveDate?: string | null },
    email?: string | null
  ): Promise<{ success: boolean; error?: string }> => {
    const nameTrimmed = name.trim();
    if (!nameTrimmed) return { success: false, error: 'Member name cannot be empty.' };

    const nameLower = nameTrimmed.toLowerCase();
    const isDuplicateMember = activeTripMembers.some(
      (m) => (m.name.toLowerCase() === nameLower || (linkedUserId && m.linkedUserId === linkedUserId)) && m.id !== id
    );
    const isDuplicateGroup = activeTripGroups.some(
      (g) => g.name.toLowerCase() === nameLower
    );

    if (isDuplicateMember) {
      return { success: false, error: `A member named "${nameTrimmed}" is already added to this trip.` };
    }
    if (isDuplicateGroup) {
      return { success: false, error: `A group named "${nameTrimmed}" already exists on this trip.` };
    }

    if (id) {
      await updateMember(id, nameTrimmed, dates, email);
    } else {
      // If linkedUserId wasn't explicitly passed, look up if an existing member with this name has a linkedUserId
      let finalLinkedUserId = linkedUserId || null;
      if (!finalLinkedUserId && !isFeatureEnabled('enableNameOnlyMembers', { tripId: activeTripId || undefined, userId: userId || undefined })) {
        const existingPerson = Object.values(members).find(
          (m) => m.name.trim().toLowerCase() === nameLower && m.linkedUserId
        );
        if (existingPerson && existingPerson.linkedUserId) {
          finalLinkedUserId = existingPerson.linkedUserId;
        }
      }
      await addMember(nameTrimmed, finalLinkedUserId ?? undefined, email);
      // Only fires for members added directly with a known account (e.g.
      // picked from a "people you've traveled with before" suggestion) —
      // a bare placeholder member has no linked user to notify yet, and
      // gets covered separately once they actually join via the trip code
      // (JoinTripScreen's own member_joined notification already covers
      // telling the existing members about *that* case).
      if (finalLinkedUserId && activeTripId) {
        sendPushNotification(
          [finalLinkedUserId],
          activeTrip?.name || 'Trip Tracker',
          'member_added',
          undefined,
          activeTripId
        );

        // Everyone else already on the trip should hear about the new
        // member too, not just the person who added them.
        const existingRecipients = getTripNotificationRecipients(trips, members, activeTripId, userId || '').filter(
          (recipientId) => recipientId !== finalLinkedUserId
        );
        sendPushNotification(
          existingRecipients,
          activeTrip?.name || 'Trip Tracker',
          'member_added_notice',
          { memberName: nameTrimmed },
          activeTripId
        );
      }
    }
    setShowMembersRequiredNotice(false);
    return { success: true };
  };

  // enableCoverOnRemove: ask who takes over an open balance, record that, then archive. False when there is nothing
  // to ask, so the caller carries on as before.
  const offerCover = (member: Member): boolean => {
    if (!activeTrip || activeTrip.frozen || activeTrip.closed || member.archived) return false;
    if (!isFeatureEnabled('enableCoverOnRemove', { tripId: activeTrip.id, userId: userId || undefined })) return false;
    const balance =
      calculateSettlements(activeTrip, members, expenses, activeTripGroups).balances.find((b) => b.memberId === member.id)?.balance ?? 0;
    const takers = activeTripMembers.filter((m) => m.id !== member.id && !m.archived);
    if (Math.abs(balance) < 0.01 || takers.length === 0) return false;

    const amountText = formatAmount(Math.abs(balance), getCurrencySymbol(activeTrip.baseCurrency));
    coverChoiceRef.current = 'keep';
    setConfirmRequest({
      title: balance < 0 ? `Who covers ${member.name}'s share?` : `Who receives what ${member.name} is owed?`,
      message: `${member.name} ${balance < 0 ? 'still owes' : 'is still owed'} ${amountText}. Old bills stay as they are.`,
      confirmLabel: 'Archive',
      body: <CoverShareChoice takers={takers} onChange={(choice) => { coverChoiceRef.current = choice; }} />,
      onConfirm: () => {
        const choice = coverChoiceRef.current;
        void (async () => {
          const takerIds = choice === 'split' ? takers.map((m) => m.id) : [choice];
          if (choice !== 'keep' && !(await recordCover(member, balance, takerIds))) return;
          await toggleArchiveMember(member.id);
        })();
      },
    });
    return true;
  };

  // Records the cover entries for [leaver]; false (with a dialog) when one could not be saved.
  const recordCover = async (leaver: { id: string; name: string }, balance: number, takerIds: string[]): Promise<boolean> => {
    if (!activeTrip) return false;
    const date = new Date().toISOString().split('T')[0];
    const nameOf = (id: string) => useTripStore.getState().members[id]?.name ?? leaver.name;
    for (const move of planCover(leaver.id, balance, takerIds)) {
      const taker = nameOf(move.fromId === leaver.id ? move.toId : move.fromId);
      const added = await addExpense({
        title: `Settlement: ${nameOf(move.fromId)} ➔ ${nameOf(move.toId)} — ${coverNote(balance, taker, leaver.name)}`,
        amount: move.amount,
        currency: activeTrip.baseCurrency,
        category: 'cat-misc',
        date,
        paidBy: move.fromId,
        splitMode: 'exact',
        splitMemberIds: [move.toId],
        splitConfig: { [move.toId]: move.amount },
      });
      if (!added) {
        setConfirmRequest({
          title: 'Could not record it',
          message: 'Try again in a moment.',
          confirmLabel: 'OK',
          onConfirm: () => {},
        });
        return false;
      }
    }
    return true;
  };

  // A payment with someone who was deleted: mark it paid, or choose who covers it. Either way they are first put
  // back as an archived "Former member", because an entry has to belong to a person on the trip.
  const offerRemovedSettle = (fromId: string, toId: string, amount: number): boolean => {
    if (!activeTrip || activeTrip.frozen || activeTrip.closed) return false;
    if (!isFeatureEnabled('enableCoverOnRemove', { tripId: activeTrip.id, userId: userId || undefined })) return false;
    if (Boolean(members[fromId]) === Boolean(members[toId])) return false;
    const goneId = members[fromId] ? toId : fromId;
    // Only the person on the other side of the payment, or an organizer.
    if (!isAdmin && myMemberId !== (goneId === fromId ? toId : fromId)) return false;
    const balance =
      calculateSettlements(activeTrip, members, expenses, activeTripGroups).balances.find((b) => b.memberId === goneId)?.balance ?? 0;
    if (Math.abs(balance) < 0.01) return false;
    const takers = activeTripMembers.filter((m) => !m.archived);
    const symbol = getCurrencySymbol(activeTrip.baseCurrency);
    coverChoiceRef.current = 'keep';
    setConfirmRequest({
      title: `${REMOVED_MEMBER} ${balance < 0 ? 'owes' : 'is owed'} ${formatAmount(Math.abs(balance), symbol)}`,
      message: 'This person was removed from the trip. Your bills stay as they are.',
      confirmLabel: 'Confirm',
      body: (
        <CoverShareChoice
          takers={takers}
          keepLabel={`Mark ${formatAmount(amount, symbol)} as paid`}
          onChange={(choice) => { coverChoiceRef.current = choice; }}
        />
      ),
      onConfirm: () => {
        const choice = coverChoiceRef.current;
        const nameOf = (id: string) => members[id]?.name ?? FORMER_MEMBER;
        const title = (from: string, to: string) => `Settlement: ${nameOf(from)} ➔ ${nameOf(to)}`;
        const entries =
          choice === 'keep'
            ? [{ from: fromId, to: toId, amount, title: title(fromId, toId) }]
            : planCover(goneId, balance, choice === 'split' ? takers.map((m) => m.id) : [choice]).map((move) => ({
                from: move.fromId,
                to: move.toId,
                amount: move.amount,
                title: `${title(move.fromId, move.toId)} — ${coverNote(balance, nameOf(move.fromId === goneId ? move.toId : move.fromId), FORMER_MEMBER)}`,
              }));
        void settleRemovedMember(goneId, new Date().toISOString().split('T')[0], entries).then((ok) => {
          if (ok) return;
          setConfirmRequest({
            title: 'Could not record it',
            message: 'Check your connection and try again.',
            confirmLabel: 'OK',
            onConfirm: () => {},
          });
        });
      },
    });
    return true;
  };

  const handleDeleteMember = (member: Member) => {
    // Removing someone who is on a bill would leave their share owed by nobody.
    const onBills = expenses.some((e) => e.tripId === activeTrip?.id && !e.deletedAt && isMemberOnExpense(member.id, e));
    if (onBills) {
      if (offerCover(member)) return;
      setConfirmRequest({
        title: `Can't delete ${member.name}`,
        message: `${member.name} is on expenses in this trip. Deleting them would change everyone's balances. Archive them instead: it hides them from new expenses and keeps the history.`,
        confirmLabel: 'Understood',
        danger: false,
        onConfirm: () => {},
      });
      return;
    }

    // Check if target is the original trip owner and current user is not the owner
    const isOwner = (activeTrip?.ownerId && member.linkedUserId === activeTrip.ownerId) || (!activeTrip?.ownerId && activeTripMembers[0]?.id === member.id);
    if (isOwner && userId && activeTrip?.ownerId && userId !== activeTrip.ownerId) {
      setConfirmRequest({
        title: 'Cannot delete Trip Owner',
        message: `"${member.name}" is the creator and owner of this trip. Secondary admins cannot delete the trip owner.`,
        confirmLabel: 'Understood',
        danger: false,
        onConfirm: () => {},
      });
      return;
    }

    // Check if this member is an admin on the active trip
    const isTargetAdmin =
      activeTrip?.adminMemberIds && activeTrip.adminMemberIds.length > 0
        ? activeTrip.adminMemberIds.includes(member.id)
        : member.linkedUserId === activeTrip?.ownerId || activeTripMembers[0]?.id === member.id;

    if (isTargetAdmin) {
      const remainingAdmins = activeTripMembers.filter((m) => {
        if (m.id === member.id) return false;
        return activeTrip?.adminMemberIds && activeTrip.adminMemberIds.length > 0
          ? activeTrip.adminMemberIds.includes(m.id)
          : m.linkedUserId === activeTrip?.ownerId || activeTripMembers[0]?.id === m.id;
      });

      const remainingGoogleAdmins = remainingAdmins.filter((m) => Boolean(m.linkedUserId));

      if (remainingGoogleAdmins.length === 0) {
        let msg = `"${member.name}" cannot be deleted because a trip must retain at least one Admin linked to a Google account.`;
        if (remainingAdmins.length > 0) {
          msg += ` The other admin ("${remainingAdmins[0].name}") is not linked to a Google account. Please link their Google account or promote a Google-linked member to Admin before removing this admin.`;
        } else {
          msg += ` Please promote a Google-linked member to Admin before removing this admin.`;
        }

        setConfirmRequest({
          title: 'Google-linked Admin required',
          message: msg,
          confirmLabel: 'Understood',
          danger: false,
          onConfirm: () => {},
        });
        return;
      }
    }

    const hasTransactions = activeTripExpenses.some(
      (e) => 
        e.paidBy === member.id || 
        e.paidBy === member.name || 
        e.splitMemberIds.includes(member.id) ||
        e.splitMemberIds.includes(member.name)
    );

    let message = `Are you sure you want to permanently delete member "${member.name}"?`;
    if (hasTransactions) {
      message = `This member has recorded transaction entries. Deleting them will redistribute their expenses and split shares equally among the other remaining members of this trip. Are you sure you want to proceed?`;
    }

    setConfirmRequest({
      title: 'Delete member',
      message,
      confirmLabel: 'Delete',
      danger: true,
      undoable: extendedUndoOn,
      onConfirm: () => (extendedUndoOn ? stageMemberDelete(member) : deleteMember(member.id)),
    });
  };

  const handleAddCategory = async (name: string, icon: string) => {
    await addCategory(name, icon);
  };

  const handleDeleteCategory = async (categoryId: string, replacementCategoryId: string | null) => {
    if (replacementCategoryId) {
      // Find all expenses in the active trip using the deleted category and update them to replacement category
      const affectedExpenses = expenses.filter((e) => e.tripId === activeTripId && e.category === categoryId);
      for (const exp of affectedExpenses) {
        await updateExpense(exp.id, {
          title: exp.title,
          amount: exp.amount,
          currency: exp.currency,
          category: replacementCategoryId,
          date: exp.date,
          paidBy: exp.paidBy,
          splitMode: exp.splitMode,
          splitMemberIds: exp.splitMemberIds,
          splitConfig: exp.splitConfig,
        });
      }
    }
    await deleteCategory(categoryId);
  };

  const handleSaveGroup = async (name: string, memberIds: string[], id: string | null): Promise<{ success: boolean; error?: string }> => {
    // Editing an existing group down to a single member (or none) doesn't
    // count as an error -- it just means the group no longer makes sense,
    // so it dissolves instead of blocking the edit that got it there.
    if (id && memberIds.length < 2) {
      await deleteGroup(id);
      return { success: true };
    }

    const nameTrimmed = name.trim();
    if (!nameTrimmed) return { success: false, error: 'Group name cannot be empty.' };
    if (memberIds.length < 2) return { success: false, error: 'A group needs at least 2 members.' };

    const nameLower = nameTrimmed.toLowerCase();
    const isDuplicateMember = activeTripMembers.some(
      (m) => m.name.toLowerCase() === nameLower
    );
    const isDuplicateGroup = activeTripGroups.some(
      (g) => g.name.toLowerCase() === nameLower && g.id !== id
    );

    if (isDuplicateMember || isDuplicateGroup) {
      return { success: false, error: 'A member or group with this name already exists on this trip.' };
    }

    if (id) {
      await updateGroup(id, nameTrimmed, memberIds);
    } else {
      await createGroup(nameTrimmed, memberIds);
    }
    return { success: true };
  };

  const handleSaveExpense = async (expenseData: {
    title: string;
    amount: number;
    currency: string;
    category: string;
    date: string;
    paidBy: string;
    paidByShares?: Record<string, number>;
    splitMode: import('./types').SplitMode;
    splitMemberIds: string[];
    splitConfig?: Record<string, number>;
    itemizedConfig?: import('./types').ItemizedReceiptConfig;
    receiptImage?: string;
    location?: import('./types').ExpenseLocation | null;
    excludeFromTotals?: boolean;
  }): Promise<{ success: boolean; error?: string }> => {
    if (!activeTripId) return { success: false, error: 'No active trip' };
    try {
      const expensePayload = {
        title: expenseData.title,
        amount: expenseData.amount,
        // Amount arrives already converted to base currency (ExpenseForm's
        // job); currency here records what the user actually picked so the
        // Trip Summary page can note "logged in ₹/$/€" instead of every
        // expense silently claiming the trip's base currency.
        currency: expenseData.currency || activeTrip?.baseCurrency || 'INR',
        category: expenseData.category,
        date: expenseData.date,
        paidBy: expenseData.paidBy,
        paidByShares: expenseData.paidByShares,
        splitMode: expenseData.splitMode,
        splitMemberIds: expenseData.splitMemberIds,
        splitConfig: expenseData.splitConfig,
        itemizedConfig: expenseData.itemizedConfig,
        receiptImage: expenseData.receiptImage,
        location: expenseData.location,
        excludeFromTotals: expenseData.excludeFromTotals,
      };

      if (editingExpenseId) {
        const previousExpense = editingExpense;
        await updateExpense(editingExpenseId, expensePayload);
        if (previousExpense) {
          if (editUndoTimer) clearTimeout(editUndoTimer);
          setPendingEditExpense(previousExpense);
          setEditUndoTimer(setTimeout(() => setPendingEditExpense(null), UNDO_DURATION_MS));
        }
      } else {
        const newId = await addExpense(expensePayload);
        const saveConfirmOn = isFeatureEnabled('enableSaveConfirmation', {
          tripId: activeTripId ?? undefined,
          userId: userId || undefined,
        });
        if (newId && saveConfirmOn) {
          const created = useTripStore.getState().expenses.find((e) => e.id === newId);
          if (created) {
            if (addedUndoTimer) clearTimeout(addedUndoTimer);
            setPendingAddedExpense(created);
            setAddedUndoTimer(setTimeout(() => setPendingAddedExpense(null), UNDO_DURATION_MS));
          }
          const motionOn = isFeatureEnabled('enableMotionPolish', {
            tripId: activeTripId ?? undefined,
            userId: userId || undefined,
          });
          const reduceMotion =
            typeof window !== 'undefined' &&
            (getReduceMotionPref() ||
              window.matchMedia('(prefers-reduced-motion: reduce)').matches);
          if (motionOn && !reduceMotion) {
            if (justSavedTimer) clearTimeout(justSavedTimer);
            setJustSavedExpenseId(newId);
            setJustSavedTimer(setTimeout(() => setJustSavedExpenseId(null), UNDO_DURATION_MS));
          }
        }
        if (newId && activeTripId) maybeShowPwaNudge(activeTripId);
      }
      advanceReviewQueueOrClose();
      return { success: true };
    } catch {
      return { success: false, error: 'Failed to save expense.' };
    }
  };

  const handleCancelExpenseForm = () => {
    advanceReviewQueueOrClose();
  };

  // Moves to the next expense in the affected-by-a-removed-member review
  // queue (if one is running), or just closes the form like before.
  const advanceReviewQueueOrClose = () => {
    if (reviewQueue.length === 0) {
      setEditingExpenseId(null);
      setActiveTransitionSourceId(null);
      setExpenseTemplate(undefined);
      setShowAddExpense(false);
      return;
    }
    const [nextId, ...rest] = reviewQueue;
    setReviewQueue(rest);
    setEditingExpenseId(nextId);
    setActiveTransitionSourceId(nextId);
    setExpenseTemplate(undefined);
    setShowAddExpense(true);
  };

  const handleOpenAddExpense = (template?: ExpenseFormTemplate) => {
    if (visibleMembers.length === 0) {
      setShowMembersRequiredNotice(true);
      setActiveTab('members');
      return;
    }
    setReviewQueue([]);
    setEditingExpenseId(null);
    setActiveTransitionSourceId(null);
    setExpenseTemplate(template);
    setShowAddExpense(true);
  };

  const handleCloneLastExpense = () => {
    const last = getLatestNonSettlementExpense(activeTripExpenses, activeTripId);
    if (!last) {
      handleOpenAddExpense();
      return;
    }
    handleOpenAddExpense({
      title: last.title,
      category: last.category,
      amount: last.amount,
      paidBy: last.paidBy,
      splitMode: last.splitMode,
      splitMemberIds: last.splitMemberIds,
      splitConfig: last.splitConfig,
    });
  };

  const handleOpenSmartQuickAdd = (autoListen = false) => {
    setSmartQuickAddAutoListen(autoListen);
    setShowSmartQuickAdd(true);
  };

  const handleStartEditExpense = (exp: Expense) => {
    setReviewQueue([]);
    setEditingExpenseId(exp.id);
    setActiveTransitionSourceId(exp.id);
    setExpenseTemplate(undefined);
    withViewTransition(() => {
      flushSync(() => setShowAddExpense(true));
    });
  };

  const handleDuplicateExpense = (exp: Expense) => {
    triggerHaptic('success');
    addExpense({
      title: exp.title,
      amount: exp.amount,
      currency: exp.currency,
      category: exp.category,
      date: new Date().toISOString().split('T')[0],
      paidBy: exp.paidBy,
      splitMode: exp.splitMode,
      splitMemberIds: exp.splitMemberIds,
      splitConfig: exp.splitConfig,
      location: exp.location,
    });
  };

  // Entry point for the "Review N affected expenses" banner — opens the
  // first expense a removed member touched and queues the rest so save/
  // cancel walks through them one after another.
  const handleReviewAffectedExpenses = (expenseIds: string[]) => {
    if (expenseIds.length === 0) return;
    const [firstId, ...rest] = expenseIds;
    setReviewQueue(rest);
    setEditingExpenseId(firstId);
    setShowAddExpense(true);
  };

  const UNDO_DURATION_MS = 2000;

  // Undo-delete: stage the expense, start a 2-second timer
  const handleDeleteExpense = (exp: Expense) => {
    // Cancel any prior pending deletion first
    if (undoTimer) clearTimeout(undoTimer);
    setPendingDeleteExpense(exp);
    const timer = setTimeout(() => {
      deleteExpense(exp.id);
      setPendingDeleteExpense(null);
    }, UNDO_DURATION_MS);
    setUndoTimer(timer);
  };

  const handleUndoDelete = () => {
    if (undoTimer) clearTimeout(undoTimer);
    setUndoTimer(null);
    setPendingDeleteExpense(null);
  };

  const handleUndoAddedExpense = () => {
    if (addedUndoTimer) clearTimeout(addedUndoTimer);
    setAddedUndoTimer(null);
    const exp = pendingAddedExpense;
    setPendingAddedExpense(null);
    if (justSavedTimer) clearTimeout(justSavedTimer);
    setJustSavedTimer(null);
    setJustSavedExpenseId(null);
    if (exp) void deleteExpense(exp.id);
  };

  const handleUndoEditExpense = () => {
    if (editUndoTimer) clearTimeout(editUndoTimer);
    setEditUndoTimer(null);
    if (pendingEditExpense) {
      const exp = pendingEditExpense;
      updateExpense(exp.id, {
        title: exp.title,
        amount: exp.amount,
        currency: exp.currency,
        category: exp.category,
        date: exp.date,
        paidBy: exp.paidBy,
        splitMode: exp.splitMode,
        splitMemberIds: exp.splitMemberIds,
        splitConfig: exp.splitConfig,
        receiptPath: exp.receiptPath,
        location: exp.location,
      });
    }
    setPendingEditExpense(null);
  };

  // Deleting a trip takes everyone's members and expenses with it, so it
  // gets a deliberate confirm step in front of the undo-toast staging below
  // — the toast is a grace period for a slip, not the only safety net.
  const handleDeleteTrip = (trip: Trip) => {
    setConfirmRequest({
      title: 'Delete trip',
      message: `Delete "${trip.name}" and all of its members and expenses? You'll have a few seconds to undo right after.`,
      confirmLabel: 'Delete',
      danger: true,
      undoable: true,
      onConfirm: () => {
        if (tripUndoTimer) clearTimeout(tripUndoTimer);
        setPendingDeleteTrip(trip);
        const timer = setTimeout(() => {
          deleteTrip(trip.id);
          setPendingDeleteTrip(null);
        }, UNDO_DURATION_MS);
        setTripUndoTimer(timer);
      },
    });
  };

  const handleUndoDeleteTrip = () => {
    if (tripUndoTimer) clearTimeout(tripUndoTimer);
    setTripUndoTimer(null);
    setPendingDeleteTrip(null);
  };

  const handleArchiveTrip = (trip: Trip) => {
    archiveTrip(trip.id, true);
    if (archiveUndoTimer) clearTimeout(archiveUndoTimer);
    setPendingArchiveTrip(trip);
    const timer = setTimeout(() => {
      setPendingArchiveTrip(null);
    }, UNDO_DURATION_MS);
    setArchiveUndoTimer(timer);
  };

  const handleUndoArchiveTrip = () => {
    if (archiveUndoTimer) clearTimeout(archiveUndoTimer);
    setArchiveUndoTimer(null);
    if (pendingArchiveTrip) {
      archiveTrip(pendingArchiveTrip.id, false);
      setPendingArchiveTrip(null);
    }
  };

  const handleRestoreTrip = (trip: Trip) => {
    archiveTrip(trip.id, false);
  };

  const handleDuplicateTrip = (trip: Trip) => {
    useTripStore.getState().duplicateTrip(trip.id);
  };

  // Undo-delete: stage the group, start a 2-second timer
  const handleDeleteGroup = (group: Group) => {
    if (groupUndoTimer) clearTimeout(groupUndoTimer);
    setPendingDeleteGroup(group);
    const timer = setTimeout(() => {
      deleteGroup(group.id);
      setPendingDeleteGroup(null);
    }, UNDO_DURATION_MS);
    setGroupUndoTimer(timer);
  };

  const handleUndoDeleteGroup = () => {
    if (groupUndoTimer) clearTimeout(groupUndoTimer);
    setGroupUndoTimer(null);
    setPendingDeleteGroup(null);
  };

  const settleExtendedUndo = (commit: boolean) => {
    if (extendedUndoTimerRef.current) clearTimeout(extendedUndoTimerRef.current);
    extendedUndoTimerRef.current = null;
    const current = extendedUndoRef.current;
    extendedUndoRef.current = null;
    setExtendedUndo(null);
    setPendingDeleteMemberId(null);
    if (commit) current?.onExpire?.();
  };

  const stageExtendedUndo = (toast: Omit<ExtendedUndo, 'key'>) => {
    settleExtendedUndo(true);
    const staged = { ...toast, key: `ext-${Date.now()}` };
    extendedUndoRef.current = staged;
    setExtendedUndo(staged);
    extendedUndoTimerRef.current = setTimeout(() => settleExtendedUndo(true), UNDO_DURATION_MS);
  };

  const handleUndoExtended = () => {
    const current = extendedUndoRef.current;
    settleExtendedUndo(false);
    current?.onUndo();
  };

  // Commit a still-pending deferred action if the app unmounts mid-window.
  useEffect(() => () => settleExtendedUndo(true), []);

  const truncateName = (name: string) => (name.length > 40 ? `${name.slice(0, 39).trimEnd()}…` : name);

  const stageMemberDelete = (member: Member) => {
    stageExtendedUndo({
      message: `Member '${truncateName(member.name)}' deleted`,
      undoLabel: 'Undo member deletion',
      onUndo: () => {},
      onExpire: () => void deleteMember(member.id),
    });
    // After staging: staging first commits (and clears) any earlier pending toast.
    setPendingDeleteMemberId(member.id);
  };

  const handleToggleArchiveMember = (id: string) => {
    const member = members[id];
    void toggleArchiveMember(id);
    if (!member) return;
    stageExtendedUndo({
      message: `Member '${truncateName(member.name)}' ${member.archived ? 'restored' : 'archived'}`,
      undoLabel: member.archived ? 'Undo restore' : 'Undo archive',
      onUndo: () => void toggleArchiveMember(id),
    });
  };



  // Record a settlement transfer. fromId/toId are the real member ids that
  // record the ledger entry; fromLabel/toLabel are what the user picked the
  // transfer between (a member name, or a group name for merged settlements).
  const handleSettle = (
    fromId: string,
    toId: string,
    amount: number,
    fromLabel: string,
    toLabel: string,
    totalDebt?: number
  ) => {
    const fromMember = members[fromId];
    const toMember = members[toId];
    if (activeTrip && (!fromMember || !toMember)) {
      if (offerRemovedSettle(fromId, toId, amount)) return;
      setConfirmRequest({
        title: 'Cannot record this payment',
        message: 'This person was removed from the trip. Edit the bills they are on, then settle.',
        confirmLabel: 'Understood',
        danger: false,
        onConfirm: () => {},
      });
      return;
    }
    if (!fromMember || !toMember || !activeTrip || !(amount > 0)) return;

    const currencySymbol = getCurrencySymbol(activeTrip.baseCurrency);
    const payerNote = fromLabel !== fromMember.name ? ` (paid by ${fromMember.name})` : '';
    const receiverNote = toLabel !== toMember.name ? ` (received by ${toMember.name})` : '';

    const isPartial = totalDebt !== undefined && amount < totalDebt - 0.01;
    const remaining = totalDebt !== undefined ? Math.max(0, totalDebt - amount) : 0;

    const title = isPartial ? 'Confirm partial settlement' : 'Confirm settlement';
    const message = isPartial
      ? 'Record part of this payment? The rest stays pending.'
      : 'Record this payment as settled?';
    const roleCaption = [
      payerNote ? payerNote.trim().replace(/^\(|\)$/g, '') : '',
      receiverNote ? receiverNote.trim().replace(/^\(|\)$/g, '') : '',
    ].filter(Boolean).join(' · ');
    const confirmLabel = isPartial ? 'Mark Partial Settlement' : 'Mark Settled';
    const today = new Date().toISOString().split('T')[0];
    settleDateRef.current = today;
    settleNoteRef.current = '';
    const dateNoteEnabled = isFeatureEnabled('enableSettlementDateNote', {
      tripId: activeTrip.id,
      userId: userId || undefined,
    });

    setConfirmRequest({
      title,
      message,
      confirmLabel,
      body: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <SettlementSummaryRow
            fromLabel={fromLabel}
            toLabel={toLabel}
            amountText={`${formatAmount(amount, currencySymbol)}`}
            remainingText={isPartial ? `${formatAmount(remaining, currencySymbol)}` : undefined}
            caption={roleCaption || undefined}
          />
          {dateNoteEnabled ? (
            <SettlementDateNoteFields
              dateRef={settleDateRef}
              noteRef={settleNoteRef}
              defaultDate={today}
            />
          ) : null}
        </div>
      ),
      onConfirm: () => {
        const note = dateNoteEnabled ? settleNoteRef.current.trim() : '';
        const date = dateNoteEnabled && settleDateRef.current ? settleDateRef.current : today;
        const titleText = note
          ? `Settlement: ${fromLabel} ➔ ${toLabel} — ${note}`
          : `Settlement: ${fromLabel} ➔ ${toLabel}`;
        const settlement = {
          title: titleText,
          amount: amount,
          currency: activeTrip.baseCurrency,
          category: 'cat-misc',
          date,
          paidBy: fromId, // paid by debtor
          splitMode: 'exact' as const,
          splitMemberIds: [toId], // split 100% to creditor
          splitConfig: { [toId]: amount }
        };
        if (!extendedUndoOn) {
          addExpense(settlement);
          return;
        }
        // addExpense doesn't return the new id, so find the just-created
        // settlement by its (unique enough) title/date/amount, newest first.
        void addExpense(settlement).then(() => {
          const created = useTripStore.getState().expenses
            .filter((e) => e.tripId === activeTrip.id && !e.deletedAt && e.title === titleText && e.date === date && e.amount === amount)
            .sort((a, b) => b.createdAt - a.createdAt)[0];
          if (!created) return;
          stageExtendedUndo({
            message: 'Settlement recorded',
            undoLabel: 'Undo settlement',
            onUndo: () => void deleteExpense(created.id),
          });
        });
      },
    });
  };

  const handleImport = async (jsonOverride?: string) => {
    // Reentrancy guard: without this, double-tapping (or an upload firing
    // while a paste-triggered restore is still in flight) ran importDatabase
    // twice concurrently, each blindly re-inserting the same trips as fresh
    // duplicates -- there was no dedup on tripId once the JSON had already
    // been parsed and handed to insertTripGraph.
    if (importStatus === 'pending') return;
    const json = jsonOverride ?? importJson;
    if (!json) return;
    setImportStatus('pending');
    setImportErrorMessage(null);
    const result = await importDatabase(json);
    if (result.success) {
      setImportStatus('success');
      setImportJson('');
      setTimeout(() => {
        setImportStatus('idle');
        setShowImportArea(false);
      }, 2000);
    } else {
      setImportStatus('error');
      setImportErrorMessage(result.error || 'Invalid database snapshot format.');
      setTimeout(() => {
        setImportStatus('idle');
        setImportErrorMessage(null);
      }, 4000);
    }
  };

  const triggerExport = () => {
    const json = exportDatabase();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trip-tracker-backup-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const triggerCsvExport = () => {
    if (!activeTrip) return;
    const csv = exportTripToCSV(activeTrip, members, expenses, visibleTripGroups);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trip-tracker-export-${activeTrip.name.replace(/\s+/g, '-')}-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClearDatabase = () => {
    setConfirmRequest({
      title: 'Clear All Data',
      message: 'This will permanently delete all trips, members, groups, and expenses. This action cannot be undone. Are you sure you want to proceed?',
      confirmLabel: 'Clear All',
      danger: true,
      onConfirm: async () => {
        await clearDatabase();
        setConfirmRequest(null);
      },
    });
  };

  const handleDeleteAccount = () => {
    setConfirmRequest({
      title: 'Delete Account',
      message:
        'This permanently deletes your account and every trip you own -- including trips shared with other members, who will lose them too. Trips you belong to but don\'t own are unaffected. This cannot be undone.',
      confirmLabel: 'Delete My Account',
      danger: true,
      onConfirm: async () => {
        const result = await deleteOwnAccount();
        setConfirmRequest(null);
        if (!result.success) {
          setConfirmRequest({
            title: 'Couldn\'t Delete Account',
            message: result.message,
            confirmLabel: 'OK',
            onConfirm: () => setConfirmRequest(null),
          });
        }
      },
    });
  };

  const handleLoadDemoTrip = async () => {
    await loadDemoTrip();
    setActiveTab('expenses');
  };

  // Wire swipe-back gesture, hardware/OS back button, and the browser Back
  // button to close whichever screen/modal is open, deepest first (WhatsApp LIFO navigation stack).
  useHistoryBack(isSuperadmin && isTravelerPreview, () => {
    setIsTravelerPreview(false);
    void selectTrip(null);
  });
  // Declared before the trip-level entry below so a UI-driven trip exit
  // unwinds the tab trail first (see useHistoryStack).
  useHistoryStack(tabBackHistoryOn ? tabTrail.length : 0, () => {
    const { tab, trail } = popTab(tabTrailRef.current);
    if (!tab) return;
    setTabTrail(trail);
    setActiveTabRaw(tab);
  });
  useHistoryBack(!!activeTripId && !isTravelerPreview, () => selectTrip(null));
  useHistoryBack(!!activeTripId && !tabBackHistoryOn && activeTab !== 'expenses', () => setActiveTab('expenses'));
  useHistoryBack(showAddTrip, handleCancelTripForm);
  useHistoryBack(showAddExpense, handleCancelExpenseForm);
  useHistoryBack(showExpenseFilterDrawer, () => setShowExpenseFilterDrawer(false));
  useHistoryBack(!!selectedReviewExpense, () => setSelectedReviewExpense(null));
  useHistoryBack(showShareTrip, () => setShowShareTrip(false));
  useHistoryBack(showCloseout, () => setShowCloseout(false));
  // ActionSheet / ConfirmDialog / FX / QuickAdd / Snapshot / Gallery / BugTracker
  // own their own history entries — do not double-register here.
  useHistoryBack(showRouteModal, () => setShowRouteModal(false));
  useHistoryBack(showAchievements, () => setShowAchievements(false));
  useHistoryBack(showGlobalSettings, () => {
    (globalSettingsCloseRef.current ?? (() => setShowGlobalSettings(false)))();
  });
  useHistoryBack(showCommandPalette, () => setShowCommandPalette(false));
  useHistoryBack(showTripWrapped, () => setShowTripWrapped(false));
  useHistoryBack(showShortcutsModal, () => setShowShortcutsModal(false));
  useHistoryBack(showBioEnrollPrompt, () => setShowBioEnrollPrompt(false));

  // Escape key — the desktop equivalent of the back-gesture wiring above,
  // for the same set of overlay modals (excludes tab/trip navigation).
  useEscapeKey(showAddTrip, handleCancelTripForm);
  useEscapeKey(showAddExpense, handleCancelExpenseForm);
  useEscapeKey(showExpenseFilterDrawer, () => setShowExpenseFilterDrawer(false));
  useEscapeKey(!!selectedReviewExpense, () => setSelectedReviewExpense(null));
  useEscapeKey(showShareTrip, () => setShowShareTrip(false));
  useEscapeKey(showRouteModal, () => setShowRouteModal(false));
  useEscapeKey(showAchievements, () => setShowAchievements(false));
  useEscapeKey(showGlobalSettings, () => {
    (globalSettingsCloseRef.current ?? (() => setShowGlobalSettings(false)))();
  });
  useEscapeKey(showCommandPalette, () => setShowCommandPalette(false));
  useEscapeKey(showTripWrapped, () => setShowTripWrapped(false));
  useEscapeKey(showShortcutsModal, () => setShowShortcutsModal(false));
  useEscapeKey(showBioEnrollPrompt, () => setShowBioEnrollPrompt(false));

  // Loading view — centered in the viewport (not pinned to the top).
  if (!initialized) {
    return (
      <div className="app-container" style={{ minHeight: '100dvh', padding: 0 }}>
        <PulseLoader title="Trip Tracker 2026" label="Loading your trips…" />
      </div>
    );
  }

  if (isMissingSupabaseEnv && !bypassEnvWarning && !isSuperadmin) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center', padding: '24px' }}>
        <div className="glass-card" style={{ maxWidth: '460px', width: '100%', textAlign: 'center', padding: '32px 24px' }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: 'var(--color-danger-soft, rgba(239, 68, 68, 0.12))',
            color: 'var(--color-danger)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
            fontSize: '24px'
          }}>
            <IconAlertCircle size={28} />
          </div>
          <h2 style={{ fontFamily: 'var(--font-family-title)', fontSize: '20px', marginBottom: '12px' }}>
            Missing API Credentials
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6', marginBottom: '20px' }}>
            To connect to remote cloud sync, copy <code>.env.example</code> to <code>.env</code> in the project root and fill in your Supabase credentials:
          </p>
          <pre style={{
            background: 'rgba(0,0,0,0.03)',
            padding: '12px 14px',
            borderRadius: '8px',
            textAlign: 'left',
            fontSize: '12px',
            fontFamily: 'monospace',
            overflowX: 'auto',
            marginBottom: '20px',
            border: '1.5px solid var(--border-color)',
            color: 'var(--text-primary)'
          }}>
            VITE_SUPABASE_URL=https://your-project.supabase.co
            {"\n"}VITE_SUPABASE_ANON_KEY=your-anon-key
          </pre>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              className="primary-btn"
              onClick={() => setBypassEnvWarning(true)}
              style={{ width: '100%', padding: '10px 16px' }}
            >
              Continue in Offline / Local Mode
            </button>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
              You can still use all local features, demo trips, and Superadmin tools offline.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (maintenanceMode && !isSuperadmin) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center', padding: '24px' }}>
        <div className="glass-card fade-in" style={{ maxWidth: '380px', textAlign: 'center', padding: '32px 24px' }}>
          <div style={{ fontSize: '32px', marginBottom: '12px' }}>&#128295;</div>
          <h2 style={{ fontFamily: 'var(--font-family-title)', fontSize: '20px', marginBottom: '10px' }}>Under Maintenance</h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
            Trip Tracker is briefly offline for scheduled maintenance. Your data is safe — please check back shortly.
          </p>
        </div>
      </div>
    );
  }

  if (isSuperadmin && !isTravelerPreview) {
    return (
      <Suspense fallback={<AdminLoadingFallback />}>
        <AdminPortalLayout
          trips={trips}
          members={members}
          categories={categories}
          activeTab={adminActiveTab}
          onActiveTabChange={setAdminActiveTab}
          onExitToTravelerApp={() => setIsTravelerPreview(true)}
          onInspectTrip={(tripId) => {
            void selectTrip(tripId);
            setAdminActiveTab('trips');
            setIsTravelerPreview(true);
          }}
        />
      </Suspense>
    );
  }

  // Summary charts, rendered inline or inside the enableCompactSummary
  // "Spending breakdown" disclosure.
  const analyticsNode = (
    <AnalyticsTab
      trip={activeTrip}
      totalSpent={totalSpent}
      averageCost={averageCost}
      biggestSpender={biggestSpender}
      hasExpenses={nonSettlementExpenses.length > 0}
      categoryData={categoryData}
      getCatColor={getCatColor}
      memberSpentList={memberSpentList}
      dailySpendData={dailySpendData}
      expenses={activeTripExpenses}
      onCategoryClick={(catId) => {
        setExpenseFilterCategory(catId);
        setShowExpenseFilterDrawer(false);
        setActiveTab('ledger');
      }}
      onMemberClick={(memberId) => {
        setExpenseFilterMember(memberId);
        setShowExpenseFilterDrawer(false);
        setActiveTab('ledger');
      }}
    />
  );

  return (
    <div className={`app-container${isDesktopCommandCenter && activeTripId ? ' desktop-command-center' : ''}${isCalmDesk && !activeTripId ? ' calm-desk-home' : ''}`}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <OfflineTravelBanner />
      {showDataSaverSuggestion && isFeatureEnabled('enableDataSaverMode') && (
        <div className="data-saver-suggestion-banner" role="status">
          <span>Slow connection detected. Turn on Data Saver to cut map data &amp; battery use?</span>
          <div className="data-saver-suggestion-actions">
            <button
              type="button"
              className="data-saver-suggestion-enable"
              onClick={() => { triggerHaptic('light'); setDataSaverEnabled(true); dismissDataSaverSuggestion(); }}
            >
              Enable
            </button>
            <button type="button" className="data-saver-suggestion-dismiss" onClick={dismissDataSaverSuggestion} aria-label="Dismiss">
              <IconClose size={14} />
            </button>
          </div>
        </div>
      )}
      {/* Superadmin Traveler Preview Top Floating Banner */}
      {isSuperadmin && isTravelerPreview && (
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 100,
            background: 'var(--primary-accent)',
            color: '#FFFFFF',
            padding: '10px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
            <IconShield size={16} /> Previewing as Normal Traveler
          </div>
          <button
            type="button"
            className="primary-btn"
            style={{ padding: '4px 12px', fontSize: '12px', background: '#10B981' }}
            onClick={() => setIsTravelerPreview(false)}
          >
            <IconZap size={14} className="text-icon" />Return to Superadmin Portal
          </button>
        </div>
      )}

      {/* Storage Toast Alert */}
      {storageError && isOnline && (
        <div className="toast-alert" role="alert" aria-live="assertive">
          <div>
            <strong style={{ display: 'block', fontSize: '14px', marginBottom: '2px' }}>Storage Error</strong>
            <span style={{ fontSize: '13px', opacity: 0.9 }}>{storageError}</span>
          </div>
          <button
            type="button"
            className="toast-close dismiss-glyph-btn"
            onClick={() => {
              triggerHaptic('light');
              clearStorageError();
            }}
            aria-label="Dismiss storage error"
          >
            &times;
          </button>
        </div>
      )}

      {!activeTripId ? (
        /* Screen 1: Trips List */
        <TripsListScreen
          trips={visibleTrips}
          archivedTrips={archivedTrips}
          onRestoreTrip={handleRestoreTrip}
          members={members}
          settledTripIds={settledTripIds}
          tripSpending={tripSpending}
          netByTripId={netByTripId}
          showAddTrip={showAddTrip}
          setShowAddTrip={setShowAddTrip}
          newTripName={newTripName}
          setNewTripName={setNewTripName}
          newTripDestination={newTripDestination}
          setNewTripDestination={setNewTripDestination}
          newTripStops={newTripStops}
          setNewTripStops={setNewTripStops}
          newTripStart={newTripStart}
          setNewTripStart={setNewTripStart}
          newTripEnd={newTripEnd}
          setNewTripEnd={setNewTripEnd}
          newTripCurrency={newTripCurrency}
          setNewTripCurrency={setNewTripCurrency}
          editingTripId={editingTripId}
          onCreateTrip={handleCreateTrip}
          onCancelTripForm={handleCancelTripForm}
          onStartEditTrip={handleStartEditTrip}
          onSelectTrip={openTripAnimated}
          onQuickAddExpense={(trip) => {
            selectTrip(trip.id);
            setShowAddExpense(true);
          }}
          onDeleteTrip={handleDeleteTrip}
          onArchiveTrip={handleArchiveTrip}
          onDuplicateTrip={handleDuplicateTrip}
          onOpenSettings={() => setShowGlobalSettings(true)}
          onOpenBugTracker={isSuperadmin ? openOpsBugs : undefined}
          onOpenCommandPalette={() => {
            void import('./components/GlobalSettingsModal');
            setShowCommandPalette(true);
          }}
          onLoadDemoTrip={handleLoadDemoTrip}
          userAvatarUrl={userAvatarUrl}
          userDisplayName={userDisplayName}
          crossTripByCurrency={crossTripBalances}
          crossTripGetByCurrency={crossTripGetByCurrency}
          crossTripPayByCurrency={crossTripPayByCurrency}
          onOpenAllBalances={() => {
            void import('./components/GlobalSettingsModal');
            setShowGlobalSettings(true);
          }}
        />
      ) : (
        /* Screen 2: Active Trip Dashboard */
        <div id="main-content" tabIndex={-1} className={`trip-dashboard-container fade-in${flatTrip ? ' is-flat-home' : ''}`} style={{ position: 'relative' }}>
          {dataSaverActive && !mapRevealedThisSession ? (
            <div className="trip-map-hero trip-map-hero-data-saver">
              <button
                type="button"
                className="trip-map-hero-reveal-btn"
                onClick={() => { triggerHaptic('light'); setMapRevealedThisSession(true); }}
              >
                <IconMapPin size={14} className="text-icon" />Map hidden to save data · Tap to load
              </button>
            </div>
          ) : (
            <DeferredTripMapHero trip={activeTrip ?? null} onToneChange={setHeaderTone} onShown={mapPeekOn ? onPeekMapShown : undefined} />
          )}
          <header
            ref={headerRef}
            className={`app-header trip-dashboard-header ${isHeaderScrolled || sheetFull ? 'is-scrolled' : ''} ${headerTone === 'dark' ? 'tone-dark' : ''} ${sheetFull ? 'sheet-full' : ''}${isHorizonUi ? ' horizon-trip-header' : ''}`}
          >
            <div className="app-header-top" style={{ position: 'relative', zIndex: 1 }}>
              <button
                type="button"
                className="app-title-group app-title-btn"
                onPointerDown={() => {
                  import('./components/ShareTripModal');
                  import('./components/TripRouteModal');
                  import('./components/TripWrappedModal');
                  import('./components/SettingsTab');
                }}
                onMouseEnter={() => {
                  import('./components/ShareTripModal');
                  import('./components/TripRouteModal');
                  import('./components/SettingsTab');
                }}
                onClick={() => setShowTripActionSheet(true)}
                aria-label={`${activeTrip?.name || 'Trip'} options and details`}
                title="Tap for trip options & actions"
              >
                <span className="app-eyebrow">
                  {/* Destination used to prefix this row too ("📍 Lachung ·"),
                      but the route-stops chips below already show every
                      stop -- that made this line too wide to fit the full
                      date range and status badge on one line, so both got
                      clipped by the row's fixed height. Dropped it here;
                      the date range is the only thing this row needs to say. */}
                  <IconCalendar size={12} className="icon-sm" />
                  {formatDateRange(activeTrip?.startDate || '', activeTrip?.endDate || '')}
                  {(() => {
                    const todayStr = new Date().toISOString().split('T')[0];
                    if (!activeTrip?.startDate) return null;
                    if (activeTrip.startDate > todayStr) {
                      return (
                        <span className="header-status-badge">
                          <span className="header-status-dot" style={{ background: '#F0AE5C' }} />
                          Upcoming
                        </span>
                      );
                    }
                    if (activeTrip.endDate < todayStr) {
                      return (
                        <span className="header-status-badge">
                          <span className="header-status-dot" style={{ background: 'var(--header-fg-muted)' }} />
                          Completed
                        </span>
                      );
                    }
                    return (
                      <span className="header-status-badge">
                        <span className="header-status-dot" style={{ background: '#4FAE72' }} />
                        Active
                      </span>
                    );
                  })()}
                </span>
                <div className="app-title-row">
                  <FitHeading
                    text={activeTrip?.name || ''}
                    className="app-logo"
                    style={{ color: 'var(--header-fg)' }}
                    maxFontSize={isHeaderScrolled || sheetFull ? 18 : 22}
                    minFontSize={11}
                  />
                  <span className="app-title-chevron-badge" aria-hidden="true">
                    <IconChevronDown size={13} />
                  </span>
                </div>
              </button>
              <div className="header-action-group">
                {isSuperadmin && (
                  <button
                    type="button"
                    className="header-action-circle-btn superadmin-action-btn"
                    onClick={openOpsBugs}
                    title="Open Superadmin Bug Tracker"
                    aria-label="Superadmin Bug Tracker"
                  >
                    <IconShield size={18} />
                  </button>
                )}
                <button
                  type="button"
                  className="header-action-circle-btn"
                  onPointerDown={() => {
                    import('./components/CommandPalette');
                    import('./components/GlobalSettingsModal');
                  }}
                  onMouseEnter={() => {
                    import('./components/CommandPalette');
                    import('./components/GlobalSettingsModal');
                  }}
                  onClick={() => {
                    setShowCommandPalette(true);
                    if (showCmdKHint) {
                      try { localStorage.setItem('tt-cmdk-hint-seen', '1'); } catch { /* storage blocked or full */ }
                      setShowCmdKHint(false);
                    }
                  }}
                  title="Search & Quick Actions (Cmd+K)"
                  aria-label="Command palette"
                >
                  <IconSearch size={15} />
                  {showCmdKHint && <span className="header-badge-dot" aria-hidden="true" />}
                </button>
                <NotificationsBellButton />
                {isHorizonUi && (
                  <button
                    type="button"
                    className="header-action-circle-btn"
                    onClick={() => setActiveTab('activity')}
                    title="Trip activity"
                    aria-label={tripActivityUnreadCount > 0 ? `Trip activity, ${tripActivityUnreadCount} unread` : 'Trip activity'}
                  >
                    <IconActivity size={15} />
                    {tripActivityUnreadCount > 0 && (
                      <span className="header-action-badge" aria-hidden="true">
                        {tripActivityUnreadCount > 99 ? '99+' : tripActivityUnreadCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  data-action="trips-back"
                  className="header-action-circle-btn header-back-btn"
                  onClick={() => {
                    if (activeTab !== 'expenses') {
                      setActiveTab('expenses');
                    } else {
                      closeTripAnimated();
                    }
                  }}
                  aria-label={activeTab !== 'expenses' ? 'Back to Trip Summary' : 'Back to All Trips'}
                  title={activeTab !== 'expenses' ? 'Back to Trip Summary' : 'Back to All Trips'}
                >
                  <IconChevronLeft size={16} />
                </button>
              </div>
            </div>
            <div className="app-header-stats" style={{ position: 'relative', zIndex: 1 }}>
              <div className="header-meta-capsule">
                <span className="header-meta-item">
                  <span className="header-meta-icon" aria-hidden="true"><IconMembers size={13} /></span>
                  <span>{visibleMembers.length} {visibleMembers.length === 1 ? 'member' : 'members'}</span>
                </span>
                <span className="header-meta-sep" aria-hidden="true">·</span>
                <span className="header-meta-item">
                  <span className="header-meta-icon" aria-hidden="true"><IconReceipt size={13} /></span>
                  <span>{activeTripExpenses.length} {activeTripExpenses.length === 1 ? 'expense' : 'expenses'}</span>
                </span>
                {activePeers.length > 0 && (
                  <>
                    <span className="header-meta-sep" aria-hidden="true">·</span>
                    <span className="header-meta-item header-meta-online" title={`${activePeers.length} other traveler(s) online`}>
                      <span className="online-dot" aria-hidden="true" />
                      <span>{activePeers.length} online</span>
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                data-action="sync"
                className="sync-header-pill"
                onClick={handleSyncClick}
                disabled={syncStatus === 'offline'}
                title={
                  failedSyncCount > 0
                    ? 'Some changes did not sync. Tap to review and retry.'
                    : syncStatus === 'offline'
                    ? 'No connection. Changes stay on this device until you are back online.'
                    : syncStatus === 'syncing' || syncStatus === 'out-of-sync'
                    ? 'Changes are waiting to sync.'
                    : syncStatus === 'session-expired'
                    ? 'Your session expired. Tap to sign in again.'
                    : 'Saved'
                }
                aria-label={`Backend Sync Status: ${syncStatusLabel}`}
                aria-live="polite"
              >
                <span className={`sync-badge-dot ${syncStatus}`} />
                <span>{syncStatusLabel}</span>
              </button>
            </div>

            {/* Route Stops Chips Bar inside Header -- collapsed by default
                (see stopsExpanded above), tap to reveal the full list. */}
            {activeTrip?.stops && activeTrip.stops.length > 0 && (
              <div className={`app-header-stops ${stopsExpanded ? 'is-expanded' : ''}`} style={{ position: 'relative', zIndex: 1 }}>
                {stopsExpanded ? (
                  <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {activeTrip.stops.map((stop, sIdx) => (
                      <span
                        key={stop.id || sIdx}
                        className="compositor-blur"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: '12px',
                          background: 'var(--header-fg-soft-bg)',
                          backdropFilter: 'blur(6px)',
                          color: 'var(--header-fg)',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        <strong style={{ opacity: 0.85 }}>{sIdx + 1}.</strong> {stop.name}
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => setStopsExpanded(false)}
                      style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '24px', height: '24px', borderRadius: '50%', flexShrink: 0,
                        background: 'var(--header-fg-soft-bg)', border: 'none', color: 'var(--header-fg)', cursor: 'pointer',
                      }}
                      aria-label="Collapse route stops"
                    >
                      <IconChevronUp size={12} className="icon-sm" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStopsExpanded(true)}
                    className="compositor-blur"
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '5px',
                      fontSize: '11px', fontWeight: 600, padding: '3px 10px', borderRadius: '12px',
                      background: 'var(--header-fg-soft-bg)', backdropFilter: 'blur(6px)',
                      color: 'var(--header-fg)', border: 'none', cursor: 'pointer',
                    }}
                  >
                    {activeTrip.stops.length} stops
                    <IconChevronDown size={12} className="icon-sm" />
                  </button>
                )}
              </div>
            )}
          </header>

          <TripContentSheet
            key={sheetStartFull ? 'map-full' : 'map-half'}
            startFull={sheetStartFull}
            peekRequest={mapShown ? mapRequest : 0}
            onFullChange={(full: boolean) => {
              setSheetFull(full);
              if (full) setMapShown(false);
            }}
            forceFull={chatViewActive || activeTab === 'chat' || mapPeekExpand}
          >
          {flatTrip && activeTrip && (
            <TripHomeHeader
              title={activeTrip.name}
              dates={activeTrip.startDate ? formatDateRange(activeTrip.startDate, activeTrip.endDate || activeTrip.startDate) : ''}
              syncLabel={isMissingSupabaseEnv ? 'On this device' : syncStatusLabel === 'Saved' ? (isOnline ? 'All synced' : 'Offline') : syncStatusLabel}
              syncOk={syncStatus === 'synced'}
              onSync={handleSyncClick}
              people={activeTab === 'expenses' ? undefined : visibleMembers.map((m) => m.name)}
              onPeople={() => setActiveTab('members')}
              onBack={() => void selectTrip(null)}
              onInvite={() => setShowShareTrip(true)}
              bell={<NotificationsBellButton />}
              onMore={() => setShowTripActionSheet(true)}
            />
          )}
          <main className="app-main" ref={setSwipeHost}>
            {/* View Switching Tab Content */}
            {(isChatFirstNav || (isDockUi && isTripChatEnabled)) && (
              <div
                className={`tab-pane ${activeTab === 'chat' ? 'chat-tab-pane' : ''}`}
                style={
                  activeTab === 'chat'
                    ? { display: 'flex', flexDirection: 'column', ...tabSwipe.activePaneStyle }
                    : tabSwipe.previewTab === 'chat'
                    ? { display: 'block', ...tabSwipe.previewPaneStyle }
                    : { display: 'none' }
                }
              >
                <TabErrorBoundary label="Chat">
                  <div className={`fade-in ${activeTab === 'chat' ? 'chat-fade-fill' : ''}`}>
                    {activeTrip && (hasVisitedChat || tabSwipe.previewTab === 'chat') && (
                      <Suspense fallback={<PulseLoader compact label="Loading chat…" />}>
                        <TripChatPanel
                          tripId={activeTrip.id}
                          members={visibleMembers}
                          isAdmin={isAdmin}
                          onComposerFocusChange={setChatComposerFocused}
                          onRequestConfirm={setConfirmRequest}
                          onOpenLiveLocationShare={
                            myMemberId && isFeatureEnabled('enableLiveLocationShare', { tripId: activeTrip.id, userId: userId || undefined })
                              ? () => setShowLiveLocationShare(true)
                              : undefined
                          }
                          onOpenExpenseFromChat={(expenseId) => {
                            const exp = expenses.find((e) => e.id === expenseId);
                            if (exp) setSelectedReviewExpense(exp);
                          }}
                          onOpenBalances={() => setActiveTab('expenses')}
                          onOpenSettle={() => {
                            setPendingOpenSettle(true);
                            setActiveTab('expenses');
                          }}
                        />
                      </Suspense>
                    )}
                  </div>
                </TabErrorBoundary>
              </div>
            )}

            <div
              className="tab-pane"
              style={
                activeTab === 'expenses' ? { display: 'block', ...tabSwipe.activePaneStyle }
                : tabSwipe.previewTab === 'expenses' ? { display: 'block', ...tabSwipe.previewPaneStyle }
                : { display: 'none' }
              }
            >
              <TabErrorBoundary label="Summary">
              <div className="fade-in">
                {tripHomeOn && showTripNumbers ? (
                  <div data-testid="trip-numbers">
                    <button type="button" className="secondary-btn trip-numbers-back" onClick={() => setShowTripNumbers(false)}>
                      ← Back to Home
                    </button>
                    <h2 className="trip-numbers-title">Trip numbers</h2>
                    {analyticsNode}
                  </div>
                ) : (<>
                {activeTrip && !flatHome && (
                  <SummaryAttentionStrip
                    trip={activeTrip}
                    myMemberId={myMemberId}
                    balances={balances}
                    expenses={activeTripExpenses}
                    members={visibleMembers}
                    onOpenCloseout={
                      isFeatureEnabled('enableTripCloseout', { tripId: activeTrip.id, userId: userId || undefined })
                        ? () => setShowCloseout(true)
                        : undefined
                    }
                    onGoToLedger={() => setActiveTab('ledger')}
                    onGoToMembers={() => setActiveTab('members')}
                    onGoToBalances={() => {
                      const el = document.getElementById('balances-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  />
                )}
                {!tripHomeOn && activeTrip && !activeTrip.closed && activeTrip.endDate && isFeatureEnabled('enableTripCloseout', { tripId: activeTrip.id, userId: userId || undefined }) && activeTrip.endDate < new Date().toISOString().slice(0, 10) && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setShowCloseout(true)}
                    style={{ width: '100%', marginBottom: '12px', textAlign: 'left', padding: '10px 14px' }}
                  >
                    Trip dates ended — close out remaining balances
                  </button>
                )}
                {compactSummaryOn && activeTrip && nonSettlementExpenses.length === 0 && expensesLoadingTripId !== activeTrip.id ? (
                  <TripStartCard
                    joinedCount={visibleMembers.filter((m) => m.linkedUserId && m.linkedUserId !== userId).length}
                    onInvite={() => setShowShareTrip(true)}
                    onAddExpense={() => handleOpenAddExpense()}
                    calm={isCalmDesk && isFeatureEnabled('enableHorizonUi', { tripId: activeTrip.id, userId: userId || undefined })}
                    currencySymbol={getCurrencySymbol(activeTrip.baseCurrency)}
                  />
                ) : activeTrip && nonSettlementExpenses.length === 0 && expensesLoadingTripId === activeTrip.id ? (
                  // Balances computed from a not-yet-loaded expense list read as
                  // a real "₹0.00 outstanding" for a moment on every trip open.
                  <PulseLoader compact label="Loading balances…" />
                ) : (<>
                {activeTrip && visibleMembers.length > 0 && (
                  <BalancesSettlements
                    trip={activeTrip}
                    balances={balances}
                    groups={visibleTripGroups}
                    transfers={transfers}
                    activeTripExpenses={activeTripExpenses}
                    onSettle={handleSettle}
                    isAdmin={isAdmin}
                    myMemberId={myMemberId}
                    members={members}
                    onOpenSquadBadges={isFeatureEnabled('enableAchievements') ? () => setShowAchievements(true) : undefined}
                    onMemberClick={(memberId) => {
                      setExpenseFilterMember(memberId);
                      setShowExpenseFilterDrawer(false);
                      setActiveTab('ledger');
                    }}
                    openSettleRequest={pendingOpenSettle}
                    onOpenSettleRequestConsumed={() => setPendingOpenSettle(false)}
                    homeSlot={
                      tripHomeOn ? (
                        <TripHomeCards
                          expenses={nonSettlementExpenses}
                          settlements={activeTripExpenses.filter((e) => isSettlementExpense(e))}
                          members={members}
                          categories={categories}
                          currencySymbol={getCurrencySymbol(activeTrip.baseCurrency)}
                          myMemberId={myMemberId}
                          totalSpent={totalSpent}
                          openCount={transfers.length}
                          onOpenNumbers={() => setShowTripNumbers(true)}
                          onReview={setSelectedReviewExpense}
                          onOpenFilters={() => {
                            setActiveTab('ledger');
                            setShowExpenseFilterDrawer(true);
                          }}
                        />
                      ) : undefined
                    }
                  />
                )}
                {tripHomeOn ? null : compactSummaryOn ? (
                  <details
                    className="summary-breakdown"
                    open={breakdownOpen}
                    onToggle={(e) => toggleBreakdown((e.currentTarget as HTMLDetailsElement).open)}
                  >
                    <summary className="summary-breakdown-head">
                      <span className="summary-breakdown-icon" aria-hidden="true"><IconPieChart size={18} /></span>
                      <span className="summary-breakdown-text">
                        <strong>Spending breakdown</strong>
                        <span>By category, day and traveler</span>
                      </span>
                      <IconChevronDown size={18} className="summary-breakdown-chevron" />
                    </summary>
                    {breakdownOpen && analyticsNode}
                  </details>
                ) : analyticsNode}
                </>)}
                </>)}
              </div>
              </TabErrorBoundary>
            </div>

            <div
              className="tab-pane"
              style={
                activeTab === 'members' ? { display: 'block', ...tabSwipe.activePaneStyle }
                : tabSwipe.previewTab === 'members' ? { display: 'block', ...tabSwipe.previewPaneStyle }
                : { display: 'none' }
              }
            >
              <TabErrorBoundary label="Members">
              <div className="fade-in">
              {(hasVisitedMembers || tabSwipe.previewTab === 'members') && (
              <Suspense fallback={<PulseLoader compact label="Loading people…" />}>
              <MembersGroupsTab
                showMembersRequiredNotice={showMembersRequiredNotice}
                dismissMembersRequiredNotice={() => setShowMembersRequiredNotice(false)}
                activeTripMembers={activeTripMembers.filter((m) => m.id !== pendingDeleteMemberId)}
                visibleMembers={visibleMembers.filter((m) => m.id !== pendingDeleteMemberId)}
                archivedMembers={archivedMembers.filter((m) => m.id !== pendingDeleteMemberId)}
                balances={memberBalancesForDisplay(balances, visibleTripGroups)}
                currencySymbol={activeTrip ? getCurrencySymbol(activeTrip.baseCurrency) : ''}
                onToggleArchiveMember={(id) => {
                  if (members[id] && offerCover(members[id])) return;
                  if (extendedUndoOn) handleToggleArchiveMember(id);
                  else void toggleArchiveMember(id);
                }}
                onSaveMember={handleSaveMember}
                onDeleteMember={handleDeleteMember}
                visibleTripGroups={visibleTripGroups}
                onSaveGroup={handleSaveGroup}
                onDeleteGroup={handleDeleteGroup}
                members={members}
                isAdmin={isAdmin}
                tripOwnerId={activeTrip?.ownerId ?? ''}
                adminMemberIds={activeTrip?.adminMemberIds}
                memberRoles={activeTrip?.memberRoles}
                onSetMemberAdminRole={setMemberAdminRole}
                onSetMemberRole={setMemberRole}
                currentUserId={userId}
                addMemberSignal={addMemberSignal}
                onlineUserIds={activePeers.map((p) => p.userId)}
                lastSeenByUserId={lastSeenByUserId}
                tripClosed={activeTrip?.closed}
                tripArchived={activeTrip?.archived}
                onInvite={() => setShowShareTrip(true)}
              />
              </Suspense>
              )}
              </div>
              </TabErrorBoundary>
            </div>

            <div
                className="tab-pane"
                style={
                  activeTab === 'ledger' ? { display: 'block', ...tabSwipe.activePaneStyle }
                  : tabSwipe.previewTab === 'ledger' ? { display: 'block', ...tabSwipe.previewPaneStyle }
                  : { display: 'none' }
                }
              >
                <TabErrorBoundary label="Ledger">
                <div className="fade-in" style={{ paddingBottom: '140px' }}>
                <ExpenseList
                  trip={activeTrip}
                  members={members}
                  categories={categories}
                  activeTripMembers={activeTripMembers}
                  activeTripExpenseCount={activeTripExpenses.length}
                  activeTripExpenses={activeTripExpenses}
                  onReviewAffected={handleReviewAffectedExpenses}
                  filteredExpenses={filteredExpenses}
                  pendingDeleteId={pendingDeleteExpense?.id}
                  justSavedId={justSavedExpenseId ?? undefined}
                  hasActiveFilters={hasActiveExpenseFilters}
                  totalSpent={totalSpent}
                  averageCost={averageCost}
                  topCategoryName={categoryData[0]?.name}
                  topCategoryPercentage={categoryData[0]?.percentage}
                  getCatColor={getCatColor}
                  search={expenseSearch}
                  setSearch={setExpenseSearch}
                  filterCategory={expenseFilterCategory}
                  setFilterCategory={setExpenseFilterCategory}
                  filterMember={expenseFilterMember}
                  setFilterMember={setExpenseFilterMember}
                  filterDateFrom={expenseFilterDateFrom}
                  setFilterDateFrom={setExpenseFilterDateFrom}
                  filterDateTo={expenseFilterDateTo}
                  setFilterDateTo={setExpenseFilterDateTo}
                  filterAmountMin={expenseFilterAmountMin}
                  setFilterAmountMin={setExpenseFilterAmountMin}
                  filterAmountMax={expenseFilterAmountMax}
                  filterRelation={expenseFilterRelation}
                  setFilterRelation={setExpenseFilterRelation}
                  filterLocation={expenseFilterLocation}
                  filterExcludedOnly={expenseFilterExcludedOnly}
                  setFilterExcludedOnly={setExpenseFilterExcludedOnly}
                  myMemberId={myMemberId}
                  onClearFilters={clearExpenseFilters}
                  onOpenFilters={() => setShowExpenseFilterDrawer(true)}
                  onReview={setSelectedReviewExpense}
                  onEdit={handleStartEditExpense}
                  onDelete={handleDeleteExpense}
                  isAdmin={isAdmin}
                  userId={userId}
                  activeTransitionSourceId={activeTransitionSourceId}
                  onAddExpense={handleOpenAddExpense}
                  onCloneLastExpense={isFeatureEnabled('enableCloneLastExpense', { tripId: activeTrip?.id, userId: userId || undefined }) ? handleCloneLastExpense : undefined}
                  onOpenSmartQuickAdd={isFeatureEnabled('enableVoiceInput') ? handleOpenSmartQuickAdd : undefined}
                  dirtyExpenseIds={dirtyExpenseIds}
                  conflictExpenseIds={conflictExpenseIds}
                  onReviewConflict={() => setSnoozedConflictId(null)}
                />
                </div>
                </TabErrorBoundary>
              </div>

            <div
              className={`tab-pane ${activeTab === 'notes' && chatViewActive ? 'chat-tab-pane' : ''}`}
              style={
                activeTab === 'notes' && showNotesTab ? { display: chatViewActive ? 'flex' : 'block', flexDirection: 'column', ...tabSwipe.activePaneStyle }
                : tabSwipe.previewTab === 'notes' && showNotesTab ? { display: 'block', ...tabSwipe.previewPaneStyle }
                : { display: 'none' }
              }
            >
              <TabErrorBoundary label="Notes & Checklist">
              <div className={`fade-in ${chatViewActive ? 'chat-fade-fill' : ''}`}>
                {activeTrip && showNotesTab && (hasVisitedNotes || tabSwipe.previewTab === 'notes') && (
                  <Suspense fallback={<PulseLoader compact label="Loading notes…" />}>
                  <ChecklistNotesTab
                    trip={activeTrip}
                    members={visibleMembers}
                    categories={categories}
                    expenses={activeTripExpenses}
                    myMemberId={myMemberId}
                    userId={userId}
                    isAdmin={isAdmin}
                    initialViewMode={pendingNotesView}
                    onInitialViewModeConsumed={() => setPendingNotesView(null)}
                    onViewModeChange={setNotesView}
                    separateItinerary={tripHomeOn}
                    onChatViewActiveChange={setChatViewActive}
                    onChatComposerFocusChange={setChatComposerFocused}
                    onRequestConfirm={setConfirmRequest}
                    onOpenLiveLocationShare={
                      myMemberId && isFeatureEnabled('enableLiveLocationShare', { tripId: activeTrip.id, userId: userId || undefined })
                        ? () => setShowLiveLocationShare(true)
                        : undefined
                    }
                    onOpenExpenseFromChat={(expenseId) => {
                      const exp = expenses.find((e) => e.id === expenseId);
                      if (exp) setSelectedReviewExpense(exp);
                    }}
                    onOpenBalances={() => setActiveTab('expenses')}
                    onOpenSettle={() => {
                      setPendingOpenSettle(true);
                      setActiveTab('expenses');
                    }}
                    onReviewExpense={setSelectedReviewExpense}
                    onEditExpense={handleStartEditExpense}
                    onDeleteExpense={handleDeleteExpense}
                    onAddExpenseForDate={(date, tpl) => handleOpenAddExpense({ date, ...tpl })}
                    chatHasUnread={chatHasUnread}
                  />
                  </Suspense>
                )}
              </div>
              </TabErrorBoundary>
            </div>

            {isDockUi && (
                        <div
              className="tab-pane"
              style={
                activeTab === 'hub' ? { display: 'block', ...tabSwipe.activePaneStyle }
                : tabSwipe.previewTab === 'hub' ? { display: 'block', ...tabSwipe.previewPaneStyle }
                : { display: 'none' }
              }
            >
              <TabErrorBoundary label="Hub">
              {activeTrip && (
              <TripHubTab
                tripName={activeTrip.name}
                tripDestination={activeTrip.destination}
                coverImageUrl={activeTrip.coverImageUrl}
                stops={activeTrip.stops?.map((s) => s.name).filter(Boolean)}
                isOnline={isOnline}
                currencySymbol={getCurrencySymbol(activeTrip.baseCurrency)}
                myMemberId={myMemberId}
                onOpenBalances={() => setActiveTab('expenses')}
                onOpenNextUp={() => {
                  if (showNotesTab) setActiveTab('notes');
                  else setActiveTab('ledger');
                }}
                items={[
                  {
                    id: 'hub-people',
                    icon: <IconMembers size={18} />,
                    iconGlow: 'purple',
                    title: 'People',
                    subtitle: `${visibleMembers.length} traveler${visibleMembers.length === 1 ? '' : 's'}`,
                    onClick: () => setActiveTab('members'),
                  },
                  ...(showNotesTab && !tripHomeOn
                    ? [{
                        id: 'hub-plans',
                        icon: <IconClipboardList size={18} />,
                        iconGlow: 'blue' as const,
                        title: 'Plans',
                        subtitle: 'Checklist, notes, passes',
                        onClick: () => setActiveTab('notes'),
                      }]
                    : []),
                  {
                    id: 'hub-invite',
                    icon: <IconShare size={18} />,
                    iconGlow: 'teal',
                    title: 'Invite',
                    subtitle: activeTrip.joinCode ? `Code ${activeTrip.joinCode}` : 'Code, link, QR',
                    onClick: () => setShowShareTrip(true),
                  },
                  {
                    id: 'hub-receipts',
                    icon: <IconReceipt size={18} />,
                    iconGlow: 'amber',
                    title: 'Receipts',
                    subtitle: 'Photos on expenses',
                    onClick: () => setShowMediaGallery(true),
                  },
                  {
                    id: 'hub-insights',
                    icon: <IconAnalytics size={18} />,
                    iconGlow: 'teal',
                    title: 'Insights',
                    subtitle: 'Spending breakdown',
                    onClick: () => setActiveTab('expenses'),
                  },
                  {
                    id: 'hub-activity',
                    icon: <IconActivity size={18} />,
                    iconGlow: 'blue',
                    title: 'Activity',
                    subtitle: 'What changed on this trip',
                    onClick: () => setActiveTab('activity'),
                  },
                  {
                    id: 'hub-map',
                    icon: <IconMapPin size={18} />,
                    iconGlow: 'emerald',
                    title: 'Map',
                    subtitle: 'Route and stops',
                    onClick: () => {
                      setMapShown(true);
                      setMapRequest((n) => n + 1);
                    },
                  },
                  {
                    id: 'hub-tools',
                    icon: <IconLayers size={18} />,
                    iconGlow: 'indigo',
                    title: 'Tools',
                    subtitle: 'Export, import, trip data',
                    onClick: () => {
                      setHasVisitedSettings(true);
                      setActiveTab('settings');
                    },
                  },
                  {
                    id: 'hub-edit',
                    icon: <IconEdit size={18} />,
                    iconGlow: 'amber',
                    title: 'Edit details',
                    subtitle: 'Name, dates, destination',
                    onClick: () => handleStartEditTrip(activeTrip),
                  },
                  ...(myMemberId && isFeatureEnabled('enableLiveLocationShare', { tripId: activeTrip.id, userId: userId || undefined })
                    ? [{
                        id: 'hub-live',
                        icon: <IconMapPin size={18} />,
                        iconGlow: 'emerald' as const,
                        title: 'Live location',
                        subtitle: 'Share where you are',
                        onClick: () => setShowLiveLocationShare(true),
                      }]
                    : []),
                  ...(isFeatureEnabled('enableTripWrapped', { tripId: activeTrip.id, userId: userId || undefined })
                    ? [{
                        id: 'hub-wrapped',
                        icon: <IconSparkles size={18} />,
                        iconGlow: 'purple' as const,
                        title: 'Trip Wrapped',
                        subtitle: 'Highlights from this trip',
                        onClick: () => setShowTripWrapped(true),
                      }]
                    : []),
                  {
                    id: 'hub-mute',
                    icon: <IconBell size={18} />,
                    iconGlow: 'slate',
                    title: isActiveTripMuted ? 'Unmute alerts' : 'Mute alerts',
                    subtitle: isActiveTripMuted ? 'Silenced on this device' : 'Silence this trip',
                    onClick: () => { void setTripMuted(activeTrip.id, !isActiveTripMuted); },
                  },
                  {
                    id: 'hub-settings',
                    icon: <IconSettings size={18} />,
                    iconGlow: 'indigo',
                    title: 'Money rules',
                    subtitle: 'Currency, split, freeze',
                    onClick: () => setShowTripSettings(true),
                  },
                  {
                    id: 'hub-manage',
                    icon: <IconArchive size={18} />,
                    iconGlow: 'slate',
                    title: 'Close, archive, delete',
                    subtitle: 'Owner actions for this trip',
                    onClick: () => setShowTripSettings(true),
                  },
                  {
                    id: 'hub-switch-trip',
                    icon: <IconChevronLeft size={18} />,
                    iconGlow: 'slate',
                    title: 'Switch trip',
                    subtitle: 'Back to your trips list',
                    onClick: () => {
                      setActiveTab('expenses');
                      withViewTransition(() => { void selectTrip(null); });
                    },
                  },
                ]}
              />
              )}
              </TabErrorBoundary>
            </div>
            )}

            {isDockUi && (
                        <div
              className="tab-pane activity-tab-pane"
              style={
                activeTab === 'activity' ? { display: 'block', ...tabSwipe.activePaneStyle }
                : tabSwipe.previewTab === 'activity' ? { display: 'block', ...tabSwipe.previewPaneStyle }
                : { display: 'none' }
              }
            >
              <TabErrorBoundary label="Activity">
              <TripActivityTab
                notifications={tripActivityNotifications}
                onOpen={(n) => { if (!n.id.startsWith('log-')) notifMarkAsRead(n.id); handleNotificationNavigate(n); }}
                onToggleRead={(n) => { if (!n.id.startsWith('log-')) notifToggleRead(n.id); }}
                onDelete={(n) => handleActivityDeleteOne(n.id)}
                onDeleteBatch={handleActivityDeleteBatch}
                onMarkAllRead={handleActivityMarkAllRead}
                onDeleteAll={handleActivityDeleteAll}
              />
              </TabErrorBoundary>
            </div>
            )}

            <div
              className="tab-pane"
              style={
                activeTab === 'settings' ? { display: 'block', ...tabSwipe.activePaneStyle }
                : tabSwipe.previewTab === 'settings' ? { display: 'block', ...tabSwipe.previewPaneStyle }
                : { display: 'none' }
              }
            >
              <TabErrorBoundary label="Settings">
              {hasVisitedSettings && (
              <Suspense fallback={<PulseLoader compact label="Loading settings…" />}>
              <SettingsTab
                categories={categories}
                activeTripExpenses={activeTripExpenses}
                settlementCloseout={settlementCloseout}
                onDeleteCategory={handleDeleteCategory}
                onAddCategory={handleAddCategory}
                onExportCsv={triggerCsvExport}
                onOpenSplitwiseImport={isFeatureEnabled('enableSplitwiseImport', { tripId: activeTrip?.id, userId: userId || undefined }) ? () => setShowSplitwiseImport(true) : undefined}
                isAdmin={isAdmin}
                themePref={themePref}
                setThemePref={setThemePrefAnimated}
                onExportJson={triggerExport}
                showImportArea={showImportArea}
                setShowImportArea={setShowImportArea}
                importJson={importJson}
                setImportJson={setImportJson}
                importStatus={importStatus}
                importErrorMessage={importErrorMessage}
                onImport={handleImport}
                onClearDatabase={handleClearDatabase}
                onLoadDemoTrip={handleLoadDemoTrip}
                archivedTrips={archivedTrips}
                onRestoreTrip={handleRestoreTrip}
                onDeleteTrip={handleDeleteTrip}
                userEmail={userEmail}
                onSignOut={signOut}
                onDeleteAccount={handleDeleteAccount}
                pwaInstallable={!!deferredPrompt}
                onInstallApp={handleInstallApp}
                onOpenSuperadminPortal={() => setIsTravelerPreview(false)}
                onOpenOpsBugs={openOpsBugs}
                onRequestConfirm={setConfirmRequest}
                onOpenShareTrip={() => setShowShareTrip(true)}
                onNavigateToBalances={() => setActiveTab('expenses')}
                onOpenCloseout={() => setShowCloseout(true)}
                baseCurrency={activeTrip?.baseCurrency || ''}
                onOpenFxRates={isFeatureEnabled('enableCurrencyFx', { tripId: activeTrip?.id, userId: userId || undefined }) ? () => setShowFxRates(true) : undefined}
                onOpenMediaGallery={() => setShowMediaGallery(true)}
                onOpenOfflineSnapshot={isFeatureEnabled('enableOfflineSnapshot') ? () => setShowOfflineSnapshot(true) : undefined}
                onOpenDocumentVault={isFeatureEnabled('enableDocumentVault') ? () => setShowDocumentVault(true) : undefined}
                onOpenLiveLocationShare={
                  myMemberId && isFeatureEnabled('enableLiveLocationShare', { tripId: activeTrip?.id, userId: userId || undefined })
                    ? () => setShowLiveLocationShare(true)
                    : undefined
                }
                onOpenTripWrapped={isFeatureEnabled('enableTripWrapped', { tripId: activeTrip?.id, userId: userId || undefined }) ? () => setShowTripWrapped(true) : undefined}
                isSurfaceVisible={activeTab === 'settings'}
                initialSubScreen={settingsSubScreen}
                onReturnToTripSettings={
                  tripSettingsReturn
                    ? () => {
                        setSettingsSubScreen(null);
                        setActiveTab(tripSettingsReturn);
                        setTripSettingsReturn(null);
                      }
                    : undefined
                }
                onOpenTripSettings={tripHomeOn ? () => setShowTripSettings(true) : undefined}
              />
              </Suspense>
              )}
              </TabErrorBoundary>
            </div>

          </main>
          </TripContentSheet>

          {/* Bottom dock scrim for smooth fadeout */}
          <div className="nav-dock-scrim" aria-hidden="true" />

          <NavTabs
            isSubpageOrModalOpen={Boolean(
              showAddExpense ||
              showExpenseFilterDrawer ||
              showShareTrip ||
              showTripActionSheet ||
              showRouteModal ||
              showSplitwiseImport ||
              showMediaGallery ||
              showDocumentVault ||
              showTripWrapped ||
              showLiveLocationShare ||
              showCloseout ||
              showOfflineSnapshot ||
              showFxRates ||
              showGlobalSettings ||
              showCommandPalette ||
              showAchievements ||
              showShortcutsModal ||
              showSmartQuickAdd ||
              confirmRequest ||
              pendingDeleteExpense ||
              editingExpenseId
            )}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onAddExpense={handleOpenAddExpense}
            onCloneLastExpense={isFeatureEnabled('enableCloneLastExpense', { tripId: activeTrip?.id, userId: userId || undefined }) ? handleCloneLastExpense : undefined}
            onAddMember={isAdmin ? () => setAddMemberSignal((n) => n + 1) : undefined}
            expenseCount={activeTripExpenses.length}
            tripDestination={activeTrip?.destination}
            isNotesEnabled={isNotesEnabled}
            isPassesEnabled={isPassesEnabled}
            showNotesTab={showNotesTab}
            passesCount={activeTrip?.passes?.length || 0}
            isChatFirstNav={isChatFirstNav}
            chatHasUnread={chatHasUnread}
            chatUnreadCount={chatUnreadCount}
            isHidden={chatComposerFocused && (activeTab === 'notes' || activeTab === 'chat')}
            calmMode={isCalmPassportUi && !isHorizonUi}
            horizonMode={isHorizonUi}
            tripHome={
              tripHomeOn
                ? {
                    notesView,
                    onOpenNotes: (view) => {
                      setNotesView(view);
                      setPendingNotesView(view);
                      setActiveTab('notes');
                    },
                    itinerary: showNotesTab && isFeatureEnabled('enableItineraryPlanner', { tripId: activeTrip?.id, userId: userId || undefined }),
                    checklist: showNotesTab,
                  }
                : undefined
            }
            chatEnabled={isTripChatEnabled}
            activityUnreadCount={tripActivityUnreadCount}
            polish={isNavPolish}
            rail={isDesktopRail}
          />
        </div>
      )}

      {showExpenseFilterDrawer && (
        <ExpenseFilterDrawer
          categories={categories}
          members={activeTripMembers}
          resultCount={filteredExpenses.length}
          filterCategory={expenseFilterCategory}
          setFilterCategory={setExpenseFilterCategory}
          filterMember={expenseFilterMember}
          setFilterMember={setExpenseFilterMember}
          filterDateFrom={expenseFilterDateFrom}
          setFilterDateFrom={setExpenseFilterDateFrom}
          filterDateTo={expenseFilterDateTo}
          setFilterDateTo={setExpenseFilterDateTo}
          filterAmountMin={expenseFilterAmountMin}
          setFilterAmountMin={setExpenseFilterAmountMin}
          filterAmountMax={expenseFilterAmountMax}
          setFilterAmountMax={setExpenseFilterAmountMax}
          filterRelation={expenseFilterRelation}
          setFilterRelation={setExpenseFilterRelation}
          filterLocation={expenseFilterLocation}
          setFilterLocation={setExpenseFilterLocation}
          filterEntryKind={expenseFilterEntryKind}
          setFilterEntryKind={setExpenseFilterEntryKind}
          locations={expenseLocations}
          showRelationFilters={!!myMemberId}
          showEntryKindFilter={true}
          onClearFilters={clearExpenseFilters}
          onClose={() => setShowExpenseFilterDrawer(false)}
        />
      )}

      {showAddExpense && (
        <Suspense fallback={
          <div className="modal-backdrop" style={{ background: 'var(--bg-app)' }}>
            <div className="modal-sheet expense-form-sheet" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', border: '3px solid var(--border-color)', borderTopColor: 'var(--primary-accent)', animation: 'spin 0.8s linear infinite' }} />
            </div>
          </div>
        }>
          <ExpenseForm
            key={editingExpenseId || (expenseTemplate ? `tmpl-${expenseTemplate.title}-${expenseTemplate.amount}-${expenseTemplate.paidBy}` : 'new')}
            trip={activeTrip}
            visibleMembers={visibleMembers}
            currentMemberId={myMemberId}
            visibleTripGroups={visibleTripGroups}
            categories={categories}
            editingExpense={editingExpense}
            initialTemplate={expenseTemplate}
            onCloneLast={
              !editingExpense && !expenseTemplate
                && isFeatureEnabled('enableCloneLastExpense', { tripId: activeTrip?.id, userId: userId || undefined })
                && getLatestNonSettlementExpense(activeTripExpenses, activeTripId)
                ? handleCloneLastExpense
                : undefined
            }
            onSave={handleSaveExpense}
            onCancel={handleCancelExpenseForm}
            onOpenFxRates={
              activeTrip && isFeatureEnabled('enableCurrencyFx', { tripId: activeTrip.id, userId: userId || undefined })
                ? () => setShowFxRates(true)
                : undefined
            }
          />
        </Suspense>
      )}

      {showShareTrip && activeTrip && (
        <Suspense fallback={<SheetSkeleton />}>
          <ShareTripModal
            trip={activeTrip}
            onClose={() => setShowShareTrip(false)}
            onOpenOfflineSnapshot={isFeatureEnabled('enableOfflineSnapshot') ? () => setShowOfflineSnapshot(true) : undefined}
          />
        </Suspense>
      )}

      {showTripActionSheet && activeTrip && (
        <ActionSheet
          isOpen={showTripActionSheet}
          onClose={() => setShowTripActionSheet(false)}
          title={activeTrip.name}
          description={`${formatDateRange(activeTrip.startDate || '', activeTrip.endDate || '')} · ${visibleMembers.length} member${visibleMembers.length === 1 ? '' : 's'} · ${activeTripExpenses.length} expense${activeTripExpenses.length === 1 ? '' : 's'}`}
          items={
            tripHomeOn
              ? [
                  { id: 'home-hub', label: 'Trip', subtitle: 'People, receipts, rules, close', icon: <IconLayers size={18} />, onClick: () => setActiveTab('hub') },
                  { id: 'home-activity', label: 'Activity', subtitle: 'What changed on this trip', icon: <IconActivity size={18} />, onClick: () => setActiveTab('activity') },
                  { id: 'home-map', label: 'Map', subtitle: 'Route and stops', icon: <IconMapPin size={18} />, onClick: () => { setMapShown(true); setMapRequest((n) => n + 1); } },
                ]
              : [
                  {
                    id: 'share',
                    label: 'Share Trip & QR Code',
                    subtitle: 'Invite travelers with join code or scannable QR',
                    icon: <IconShare size={18} />,
                    onClick: () => setShowShareTrip(true),
                  },
                  ...(activeTrip.stops && activeTrip.stops.length > 0 && isFeatureEnabled('enableRouteStops', { tripId: activeTrip.id })
                    ? [
                        {
                          id: 'route-modal',
                          label: `View ${activeTrip.stops.length} Route Stops & Map`,
                          subtitle: 'Interactive map route, waypoints timeline & itinerary pins',
                          icon: <IconMapPin size={18} />,
                          onClick: () => {
                            setShowRouteModal(true);
                          },
                        },
                      ]
                    : []),
                  {
                    id: 'mute',
                    label: isActiveTripMuted ? 'Unmute Trip Alerts' : 'Mute Trip Alerts',
                    subtitle: isActiveTripMuted
                      ? 'Turn push notifications back on for this trip'
                      : 'Silence push notifications for this trip',
                    icon: <IconBell size={18} />,
                    onClick: () => {
                      void setTripMuted(activeTrip.id, !isActiveTripMuted);
                    },
                  },
                  {
                    id: 'edit-trip',
                    label: 'Edit Trip Details',
                    subtitle: 'Name, dates, destination, and route stops',
                    icon: <IconEdit size={18} />,
                    onClick: () => {
                      handleStartEditTrip(activeTrip);
                      withViewTransition(() => {
                        void selectTrip(null);
                      });
                    },
                  },
                  {
                    id: 'settings',
                    label: 'Settings',
                    subtitle: 'Preferences, data, help, and this trip tools',
                    icon: <IconSettings size={18} />,
                    onClick: () => {
                      setHasVisitedSettings(true);
                      setActiveTab('settings');
                    },
                  },
                  {
                    id: 'switch-trip',
                    label: 'Switch to Another Trip',
                    subtitle: 'Return to your passport trips list',
                    icon: <IconChevronLeft size={18} />,
                    onClick: () => {
                      setActiveTab('expenses');
                      withViewTransition(() => {
                        void selectTrip(null);
                      });
                    },
                  },
                ]
          }
        />
      )}

      {showTripSettings && activeTrip && tripHomeOn && (
        <TripSettingsScreen
          trip={activeTrip}
          userId={userId}
          memberCount={visibleMembers.length}
          categoryCount={categories.length}
          deletedCount={deletedExpenses.filter((e) => e.tripId === activeTrip.id).length}
          foreignCurrencies={[...new Set(activeTripExpenses.map((e) => e.currency).filter((c): c is string => Boolean(c) && c !== activeTrip.baseCurrency))]}
          muted={isActiveTripMuted}
          hidden={tripSettingsReturn !== null}
          canClose={isAdmin || isSuperadmin || !activeTrip.ownerId}
          unsettledLabel={transfers.length ? `${formatAmount(settlementCloseout.totalOutstanding, getCurrencySymbol(activeTrip.baseCurrency))} still unsettled` : undefined}
          onBack={() => setShowTripSettings(false)}
          onToggleFreeze={() => {
            const { id, frozen } = activeTrip;
            void freezeTrip(id, !frozen).then(() => {
              if (useTripStore.getState().trips.find((t) => t.id === id)?.frozen === !frozen) {
                stageExtendedUndo({
                  message: frozen ? 'Trip unfrozen' : 'Trip frozen',
                  undoLabel: frozen ? 'Undo unfreeze' : 'Undo freeze',
                  onUndo: () => void freezeTrip(id, Boolean(frozen)),
                });
              }
            });
          }}
          onOpenCategories={
            isFeatureEnabled('enableKeywordTagging')
              ? () => {
                  openFromTripSettings('categories');
                }
              : undefined
          }
          onOpenRecycleBin={
            isFeatureEnabled('enableRecycleBin')
              ? () => {
                  openFromTripSettings('recycle-bin');
                }
              : undefined
          }
          onOpenExchangeRates={
            isFeatureEnabled('enableCurrencyFx', { tripId: activeTrip.id, userId: userId || undefined })
              ? () => {
                  setShowTripSettings(false);
                  setShowFxRates(true);
                }
              : undefined
          }
          onCloseTrip={() => {
            setShowTripSettings(false);
            if (isFeatureEnabled('enableTripCloseout', { tripId: activeTrip.id, userId: userId || undefined })) {
              setShowCloseout(true);
              return;
            }
            const id = activeTrip.id;
            setConfirmRequest(
              closeTripConfirm(
                settlementCloseout,
                getCurrencySymbol(activeTrip.baseCurrency),
                () => void closeTrip(id, true),
                () => setActiveTab('expenses')
              )
            );
          }}
          onArchive={() => {
            setShowTripSettings(false);
            handleArchiveTrip(activeTrip);
          }}
          onDelete={() => {
            setShowTripSettings(false);
            handleDeleteTrip(activeTrip);
          }}
        />
      )}

      {selectedReviewExpense && (() => {
        // selectedReviewExpense is a snapshot taken when the row was tapped
        // -- re-derive from the live store array so Flag/Resolve (and any
        // other in-place update) reflects immediately without closing and
        // reopening the modal.
        const liveExpense = activeTripExpenses.find((e) => e.id === selectedReviewExpense.id) ?? selectedReviewExpense;
        return (
        <Suspense fallback={<SheetSkeleton />}>
          <ExpenseReviewModal
            isInspectorMode={isDesktopInspector}
            expense={liveExpense}
            members={members}
            categories={categories}
            trip={activeTrip}
            canManage={isAdmin || liveExpense.createdByUserId === userId}
            currentUserId={userId}
            isTripAdmin={isAdmin}
            onClose={() => setSelectedReviewExpense(null)}
            onEdit={() => {
              const exp = selectedReviewExpense;
              setSelectedReviewExpense(null);
              handleStartEditExpense(exp);
            }}
            onDelete={() => {
              const exp = selectedReviewExpense;
              setSelectedReviewExpense(null);
              handleDeleteExpense(exp);
            }}
            onDuplicate={() => {
              handleDuplicateExpense(selectedReviewExpense);
              setSelectedReviewExpense(null);
            }}
            onFlagDispute={
              isFeatureEnabled('enableExpenseDisputes', { tripId: activeTrip?.id, userId: userId || undefined })
                ? () => void flagExpenseDispute(selectedReviewExpense.id)
                : undefined
            }
            onToggleExcludeFromTotals={
              isFeatureEnabled('enableExpenseExclusion', { tripId: activeTrip?.id, userId: userId || undefined })
                ? (exclude) => void toggleExpenseExcludeFromTotals(liveExpense.id, exclude)
                : undefined
            }
            onRecordRefund={
              isFeatureEnabled('enableExpenseRefunds', { tripId: activeTrip?.id, userId: userId || undefined })
                ? (amount) => {
                    triggerHaptic('success');
                    addExpense({
                      title: `Refund: ${liveExpense.title}`,
                      amount,
                      currency: liveExpense.currency,
                      category: liveExpense.category,
                      date: new Date().toISOString().split('T')[0],
                      paidBy: liveExpense.paidBy,
                      splitMode: 'exact',
                      splitMemberIds: [liveExpense.paidBy],
                      splitConfig: { [liveExpense.paidBy]: amount },
                      refundOfExpenseId: liveExpense.id,
                    });
                  }
                : undefined
            }
            refunds={isFeatureEnabled('enableExpenseRefunds', { tripId: activeTrip?.id, userId: userId || undefined }) ? refundsFor(liveExpense.id, activeTripExpenses) : undefined}
            refundable={refundableRemaining(liveExpense, activeTripExpenses)}
            onResolveDispute={
              isFeatureEnabled('enableExpenseDisputes', { tripId: activeTrip?.id, userId: userId || undefined })
                ? () => void resolveExpenseDispute(selectedReviewExpense.id)
                : undefined
            }
            myMemberId={myMemberId}
            settlementConfirmationEnabled={isFeatureEnabled('enableSettlementConfirmation', { tripId: activeTrip?.id, userId: userId || undefined })}
            onConfirmSettlement={() => void confirmSettlement(selectedReviewExpense.id)}
            onApproveExpense={
              isFeatureEnabled('enableExpenseApprovalThreshold', { tripId: activeTrip?.id, userId: userId || undefined })
                ? () => void approveExpense(selectedReviewExpense.id)
                : undefined
            }
          />
        </Suspense>
        );
      })()}

      {showGlobalSettings && (
        <Suspense
          fallback={
            <div className="modal-backdrop drawer-right" onClick={() => setShowGlobalSettings(false)}>
              <div
                className="modal-sheet settings-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Loading settings"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}
              >
                <PulseLoader compact label="Loading settings…" />
              </div>
            </div>
          }
        >
          <GlobalSettingsModal
            onClose={() => setShowGlobalSettings(false)}
            closeRef={globalSettingsCloseRef}
            themePref={themePref}
            setThemePref={setThemePrefAnimated}
            onExportJson={triggerExport}
            showImportArea={showImportArea}
            setShowImportArea={setShowImportArea}
            importJson={importJson}
            setImportJson={setImportJson}
            importStatus={importStatus}
            importErrorMessage={importErrorMessage}
            onImport={handleImport}
            onClearDatabase={handleClearDatabase}
            onLoadDemoTrip={handleLoadDemoTrip}
            archivedTrips={archivedTrips}
            onRestoreTrip={handleRestoreTrip}
            onDeleteTrip={handleDeleteTrip}
            userEmail={userEmail}
            crossTripBalances={crossTripBalances}
            onSignOut={signOut}
            onDeleteAccount={handleDeleteAccount}
            pwaInstallable={!!deferredPrompt}
            onInstallApp={handleInstallApp}
            onRequestConfirm={setConfirmRequest}
            onOpenShareTrip={() => setShowShareTrip(true)}
            onNavigateToBalances={() => {
              setShowGlobalSettings(false);
              setActiveTab('expenses');
            }}
            onOpenCloseout={() => {
              setShowGlobalSettings(false);
              setShowCloseout(true);
            }}
            isAdmin={isAdmin}
            onExportCsv={triggerCsvExport}
            onOpenSplitwiseImport={isFeatureEnabled('enableSplitwiseImport', { tripId: activeTrip?.id, userId: userId || undefined }) ? () => setShowSplitwiseImport(true) : undefined}
            baseCurrency={activeTrip ? getCurrencySymbol(activeTrip.baseCurrency) : ''}
            categories={categories}
            activeTripExpenses={activeTripExpenses}
            settlementCloseout={settlementCloseout}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onOpenFxRates={isFeatureEnabled('enableCurrencyFx', { tripId: activeTrip?.id, userId: userId || undefined }) ? () => setShowFxRates(true) : undefined}
            onOpenMediaGallery={() => setShowMediaGallery(true)}
            onOpenOfflineSnapshot={isFeatureEnabled('enableOfflineSnapshot') ? () => setShowOfflineSnapshot(true) : undefined}
            onOpenDocumentVault={isFeatureEnabled('enableDocumentVault') ? () => setShowDocumentVault(true) : undefined}
            onOpenLiveLocationShare={
              myMemberId && isFeatureEnabled('enableLiveLocationShare', { tripId: activeTrip?.id, userId: userId || undefined })
                ? () => setShowLiveLocationShare(true)
                : undefined
            }
            onOpenSuperadminPortal={() => {
              setShowGlobalSettings(false);
              setIsTravelerPreview(false);
            }}
            onOpenOpsBugs={() => {
              setShowGlobalSettings(false);
              openOpsBugs();
            }}
          />
        </Suspense>
      )}

      {reconnectNote && (
        <div className="reconnect-toast" role="status" aria-live="polite">
          <span className="reconnect-toast-dot" aria-hidden="true" />
          {reconnectNote}
        </div>
      )}
      {showPwaNudge && deferredPrompt && (
        <div
          className="reconnect-toast"
          role="status"
          aria-live="polite"
          style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
        >
          <span style={{ flex: 1 }}>Install Trip Tracker for faster access</span>
          <button type="button" className="gradient-btn" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => void handleInstallApp()}>
            Install
          </button>
          <button type="button" className="btn-ghost" style={{ padding: '6px 8px', fontSize: '12px' }} onClick={dismissPwaNudge} aria-label="Dismiss install nudge">
            Not now
          </button>
        </div>
      )}
      <UndoToasts
        pendingDeleteExpense={pendingDeleteExpense}
        onUndoDeleteExpense={handleUndoDelete}
        pendingAddedExpense={pendingAddedExpense}
        onUndoAddedExpense={handleUndoAddedExpense}
        pendingDeleteTrip={pendingDeleteTrip}
        onUndoDeleteTrip={handleUndoDeleteTrip}
        pendingArchiveTrip={pendingArchiveTrip}
        onUndoArchiveTrip={handleUndoArchiveTrip}
        pendingDeleteGroup={pendingDeleteGroup}
        onUndoDeleteGroup={handleUndoDeleteGroup}
        pendingEditExpense={pendingEditExpense}
        onUndoEditExpense={handleUndoEditExpense}
        pendingExtended={extendedUndo}
        onUndoExtended={handleUndoExtended}
        durationMs={UNDO_DURATION_MS}
      />

      {confirmRequest && (
        <ConfirmDialog request={confirmRequest} onCancel={() => setConfirmRequest(null)} />
      )}

      {showCloseout && activeTrip && (
        <Suspense fallback={<SheetSkeleton />}>
          <TripCloseoutModal
            tripName={activeTrip.name}
            currencySymbol={getCurrencySymbol(activeTrip.baseCurrency)}
            transfers={transfers}
            isFullySettled={transfers.length === 0}
            onGoToBalances={() => {
              setShowGlobalSettings(false);
              setActiveTab('expenses');
            }}
            onLockTrip={() => {
              void closeTrip(activeTrip.id, true);
            }}
            showCloseoutPulse={isFeatureEnabled('enableCloseoutPulse', { tripId: activeTrip.id, userId: userId || undefined })}
            onPulse={(answer) => {
              void recordCloseoutPulse(activeTrip.id, answer);
            }}
            onOpenWrapped={isFeatureEnabled('enableTripWrapped', { tripId: activeTrip.id, userId: userId || undefined }) ? () => setShowTripWrapped(true) : undefined}
            onClose={() => setShowCloseout(false)}
          />
        </Suspense>
      )}

      {showSplitwiseImport && activeTrip && isFeatureEnabled('enableSplitwiseImport', { tripId: activeTrip.id, userId: userId || undefined }) && (
        <Suspense fallback={<SheetSkeleton />}>
          <SplitwiseImportModal
            tripId={activeTrip.id}
            members={visibleMembers}
            categories={categories}
            onClose={() => setShowSplitwiseImport(false)}
          />
        </Suspense>
      )}

      {pendingConflicts.length > 0 && activeTrip && snoozedConflictId !== pendingConflicts[0].expenseId && (
        <Suspense fallback={<SheetSkeleton />}>
          <ConflictResolverModal
            localExpense={pendingConflicts[0].local}
            serverExpense={pendingConflicts[0].server}
            currency={activeTrip.baseCurrency}
            onKeepLocal={() => void resolveConflictKeepLocal(pendingConflicts[0].expenseId)}
            onAcceptServer={() => resolveConflictAcceptServer(pendingConflicts[0].expenseId)}
            onClose={() => setSnoozedConflictId(pendingConflicts[0].expenseId)}
          />
        </Suspense>
      )}

      {/* Command Palette */}
      {(() => {
        const suggestions: Array<{
          id: string;
          title: string;
          subtitle?: string;
          icon: React.ReactNode;
          action: () => void;
        }> = [];
        if (activeTrip) {
          suggestions.push({
            id: 'smart-new-expense',
            title: 'Add expense',
            subtitle: 'Log a new receipt or payment',
            icon: <IconPlus size={16} />,
            action: handleOpenAddExpense,
          });
          if (reviewQueue.length > 0) {
            suggestions.push({
              id: 'smart-review',
              title: `Review ${reviewQueue.length} expense${reviewQueue.length > 1 ? 's' : ''}`,
              subtitle: 'Finish affected-by-removed-member review',
              icon: <IconCheck size={16} />,
              action: () => {
                const first = reviewQueue[0];
                const rest = reviewQueue.slice(1);
                setReviewQueue(rest);
                setEditingExpenseId(first);
                setShowAddExpense(true);
              },
            });
          }
          if (transfers.length > 0) {
            suggestions.push({
              id: 'smart-settle',
              title: 'Settle balances',
              subtitle: `${transfers.length} payment${transfers.length > 1 ? 's' : ''} suggested`,
              icon: <IconWallet size={16} />,
              action: () => {
                setActiveTab('expenses');
              },
            });
          }
          suggestions.push({
            id: 'smart-analytics',
            title: 'View analytics',
            subtitle: 'Spending breakdown & trends',
            icon: <IconMapPin size={16} />,
            action: () => {
              setActiveTab('settings');
            },
          });
          suggestions.push({
            id: 'smart-members',
            title: 'Manage members',
            subtitle: 'Add, remove, or edit members',
            icon: <IconMembers size={16} />,
            action: () => {
              setActiveTab('members');
            },
          });
          suggestions.push({
            id: 'smart-passes',
            title: 'Digital Travel Pass & Ticket Wallet',
            subtitle: 'Boarding passes, train tickets, hotel vouchers & QR codes',
            icon: <IconTag size={16} />,
            action: () => setActiveTab('notes'),
          });
          suggestions.push({
            id: 'smart-fx',
            title: 'Live Multi-Currency FX Rates & Converter',
            subtitle: 'View live forex rates, offline rate lock & markup',
            icon: <IconWallet size={16} />,
            action: () => setShowFxRates(true),
          });
        }
        return (
          <CommandPalette
            isOpen={showCommandPalette}
            onClose={() => setShowCommandPalette(false)}
            trip={activeTrip}
            trips={trips}
            expenses={isFeatureEnabled('enableCrossTripSearch', { tripId: activeTrip?.id, userId: userId || undefined }) ? expenses : activeTripExpenses}
            members={visibleMembers}
            categories={categories}
            onSelectTrip={(id) => withViewTransition(() => selectTrip(id))}
            onCreateTrip={() => {
              if (activeTripId) {
                selectTrip(null).then(() => setShowAddTrip(true));
              } else {
                setShowAddTrip(true);
              }
            }}
            onSelectExpense={(exp) => {
              if (
                isFeatureEnabled('enableCrossTripSearch', { tripId: activeTrip?.id, userId: userId || undefined })
                && exp.tripId !== activeTripId
              ) {
                void selectTrip(exp.tripId).then(() => handleStartEditExpense(exp));
              } else {
                handleStartEditExpense(exp);
              }
            }}
            onSelectMember={(mId) => {
              setExpenseFilterMember(mId);
              setActiveTab('expenses');
            }}
            onNewExpense={handleOpenAddExpense}
            onOpenVoiceQuickAdd={isFeatureEnabled('enableVoiceInput') ? () => handleOpenSmartQuickAdd(true) : undefined}
            onOpenWrapped={isFeatureEnabled('enableTripWrapped') ? () => setShowTripWrapped(true) : undefined}
            onOpenSettings={() => setShowGlobalSettings(true)}
            onSwitchTab={(t) => {
              if (t === 'balances') {
                setActiveTab('expenses');
              } else {
                setActiveTab(t);
              }
            }}
            smartSuggestions={suggestions}
          />
        );
      })()}

      {/* Trip Wrapped Story Card Modal */}
      {showTripWrapped && activeTrip && isFeatureEnabled('enableTripWrapped') && (
        <Suspense fallback={
          <div className="modal-backdrop" style={{ background: 'var(--bg-app)' }}>
            <div className="modal-sheet expense-form-sheet" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', border: '3px solid var(--border-color)', borderTopColor: 'var(--primary-accent)', animation: 'spin 0.8s linear infinite' }} />
            </div>
          </div>
        }>
          <TripWrappedModal
            trip={activeTrip}
            expenses={activeTripExpenses}
            members={visibleMembers}
            categories={categories}
            onClose={() => setShowTripWrapped(false)}
          />
        </Suspense>
      )}

      {/* Trip Squad Achievements & Milestones Modal */}
      {showAchievements && activeTrip && isFeatureEnabled('enableAchievements') && (
        <Suspense fallback={<SheetSkeleton />}>
          <AchievementBadgeModal
            trip={activeTrip}
            expenses={activeTripExpenses}
            members={visibleMembers}
            categories={categories}
            isFullySettled={transfers.length === 0}
            onClose={() => setShowAchievements(false)}
          />
        </Suspense>
      )}

      {/* Trip Route & Stops Modal */}
      {showRouteModal && activeTrip && isFeatureEnabled('enableRouteStops', { tripId: activeTrip.id }) && (
        <Suspense fallback={<SheetSkeleton />}>
          <TripRouteModal
            isOpen={showRouteModal}
            onClose={() => setShowRouteModal(false)}
            trip={activeTrip}
            stopsExpanded={stopsExpanded}
            onToggleHeaderStops={() => setStopsExpanded((prev) => !prev)}
          />
        </Suspense>
      )}

      {/* Smart Voice & Natural Language Quick-Add Modal */}
      {showSmartQuickAdd && activeTrip && isFeatureEnabled('enableVoiceInput') && (
        <Suspense fallback={<SheetSkeleton />}>
          <SmartExpenseQuickAddModal
            isOpen={showSmartQuickAdd}
            autoListen={smartQuickAddAutoListen}
            onClose={() => {
              setShowSmartQuickAdd(false);
              setSmartQuickAddAutoListen(false);
            }}
            categories={categories}
            historicalExpenses={activeTripExpenses}
            visibleMembers={visibleMembers}
            currentMemberId={myMemberId}
            baseCurrency={activeTrip.baseCurrency}
            tripName={activeTrip.name}
            tripId={activeTrip.id}
            onSaveQuickExpense={handleSaveExpense}
            onOpenFullFormWithTemplate={(tmpl) => {
              setExpenseTemplate({
                title: tmpl.title,
                category: tmpl.category,
                amount: tmpl.amount,
                paidBy: tmpl.paidBy,
                splitMemberIds: tmpl.splitMemberIds,
              });
              setShowAddExpense(true);
            }}
          />
        </Suspense>
      )}

      {/* Offline Snapshot Backup Modal */}
      {showOfflineSnapshot && isFeatureEnabled('enableOfflineSnapshot') && (
        <Suspense fallback={<SheetSkeleton />}>
          <OfflineSnapshotModal
            isOpen={showOfflineSnapshot}
            onClose={() => setShowOfflineSnapshot(false)}
            activeTrip={activeTrip}
            fullTripState={{
              trips,
              activeTripId,
              members,
              groups,
              expenses,
              categories,
            }}
            onImportState={async (sanitized) => {
              try {
                await importDatabase(JSON.stringify(sanitized));
                return { success: true };
              } catch (e: any) {
                return { success: false, error: e?.message || 'Failed to import snapshot' };
              }
            }}
          />
        </Suspense>
      )}

      {/* Document / ID Vault -- local-only, never uploaded */}
      {showDocumentVault && isFeatureEnabled('enableDocumentVault') && (
        <Suspense fallback={<SheetSkeleton />}>
          <DocumentVaultModal isOpen={showDocumentVault} onClose={() => setShowDocumentVault(false)} />
        </Suspense>
      )}

      {/* Live Location Share -- public link, bounded 12h window */}
      {showLiveLocationShare && activeTrip && myMemberId && userId && isFeatureEnabled('enableLiveLocationShare', { tripId: activeTrip.id, userId }) && (
        <Suspense fallback={<SheetSkeleton />}>
          <LiveLocationShareModal
            isOpen={showLiveLocationShare}
            onClose={() => setShowLiveLocationShare(false)}
            tripId={activeTrip.id}
            memberId={myMemberId}
            userId={userId}
          />
        </Suspense>
      )}

      {/* Receipts & Photo Memories Gallery Modal */}
      {showMediaGallery && activeTrip && (
        <Suspense fallback={<SheetSkeleton />}>
          <TripMediaGalleryModal
            isOpen={showMediaGallery}
            onClose={() => setShowMediaGallery(false)}
            expenses={activeTripExpenses}
            members={members}
            categories={categories}
            currencySymbol={getCurrencySymbol(activeTrip.baseCurrency)}
            tripName={activeTrip.name}
          />
        </Suspense>
      )}

      {/* Multi-Currency FX Rates & Calculator Modal */}
      {showFxRates && activeTrip && isFeatureEnabled('enableCurrencyFx', { tripId: activeTrip.id, userId: userId || undefined }) && (
        <Suspense fallback={<SheetSkeleton />}>
          <FxRatesModal
            isOpen={showFxRates}
            onClose={() => setShowFxRates(false)}
            trip={activeTrip}
            isAdmin={isAdmin}
            onSaveFxConfig={async (config) => {
              await setTripFxConfig(activeTrip.id, config);
            }}
          />
        </Suspense>
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcutsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard Shortcuts"
          className="modal-overlay"
          onClick={() => setShowShortcutsModal(false)}
          style={{ zIndex: 12000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <div
            className="glass-card fade-in"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '440px',
              width: '90%',
              padding: '20px',
              background: 'var(--bg-app)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              boxShadow: '0 12px 36px rgba(0,0,0,0.3)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div className="u-row-8">
                <span style={{ fontSize: '18px' }}>⌨️</span>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Keyboard Shortcuts
                </h3>
              </div>
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '4px 6px' }}
                onClick={() => setShowShortcutsModal(false)}
                aria-label="Close"
              >
                <IconClose size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Universal Search & Switcher</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>⌘K / Ctrl+K</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Log New Expense</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>N</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Jump to Balances & Settlements</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>S</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Focus Search Bar</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>/</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Switch to Expenses Tab</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>1</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Switch to Balances Tab</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>2</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Switch to Members Tab</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>3</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Switch to Notes & Checklist Tab</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>4</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Close Dialog / Modal</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>Esc</kbd>
              </div>
              <div className="u-between">
                <span style={{ color: 'var(--text-secondary)' }}>Show this help card</span>
                <kbd style={{ padding: '2px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '11px', fontWeight: 600 }}>?</kbd>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rendered unconditionally regardless of which screen is active
          (not nested in the web-only header) so it opens the same way on
          native too, reached via the Notifications row in Settings
          or the header bell on web. */}
      <NotificationsPanel onRequestConfirm={setConfirmRequest} onNavigate={handleNotificationNavigate} />
      <InAppNotificationBanner />

      {/* Biometric Fullscreen Lock Overlay */}
      {isBiometricFeatureEnabled && isScreenLocked && userId && (
        <BiometricLockOverlay
          userId={userId}
          userDisplayName={userDisplayName}
          onUnlocked={() => {
            setIsScreenLocked(false);
          }}
        />
      )}

      {/* Biometric Enrollment Suggestion Prompt */}
      {isBiometricFeatureEnabled && showBioEnrollPrompt && userId && (
        <div
          className="fade-in"
          style={{
            position: 'fixed',
            bottom: 'max(84px, calc(var(--safe-bottom, 0px) + 76px))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1000,
            maxWidth: '440px',
            width: 'calc(100% - 32px)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--primary-accent)',
            borderRadius: '16px',
            padding: '12px 16px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div className="u-row-10">
            <span style={{ display: 'inline-flex', color: 'var(--primary-accent)' }}><IconLock size={20} /></span>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Enable Fingerprint / Face ID
              </div>
              <div
                role={bioEnrollError ? 'alert' : undefined}
                style={{ fontSize: '11px', color: bioEnrollError ? 'var(--color-danger, #DC2626)' : 'var(--text-secondary)' }}
              >
                {bioEnrollError || 'Faster, secure 1-tap unlock on this device'}
              </div>
            </div>
          </div>
          <div className="u-row-6">
            <button
              type="button"
              className="primary-btn"
              style={{ padding: '6px 12px', fontSize: '12px' }}
              onClick={async () => {
                triggerHaptic('light');
                setBioEnrollError('');
                const res = await registerBiometricCredential(userId, userDisplayName);
                if (res.success) {
                  triggerHaptic('success');
                  setShowBioEnrollPrompt(false);
                } else if (res.error) {
                  triggerHaptic('heavy');
                  setBioEnrollError(res.error);
                }
              }}
            >
              Enable
            </button>
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '6px 8px', fontSize: '12px' }}
              onClick={() => {
                triggerHaptic('light');
                try { localStorage.setItem(`tt_bio_prompt_dismissed_${userId}`, '1'); } catch { /* storage blocked or full */ }
                setBioEnrollError('');
                setShowBioEnrollPrompt(false);
              }}
              aria-label="Dismiss"
            >
              <IconX size={16} />
            </button>
          </div>
        </div>
      )}
      {isDesktopCommandCenter && Boolean(activeTripId) && (
        <div className="desktop-command-center-hint" role="status" aria-label="Keyboard Shortcuts">
          <span className="dcc-key font-mono">/</span> Search &middot;{' '}
          <span className="dcc-key font-mono">N</span> Add Bill &middot;{' '}
          <span className="dcc-key font-mono">J / K</span> Navigate &middot;{' '}
          <span className="dcc-key font-mono">T</span> Timeline &middot;{' '}
          <span className="dcc-key font-mono">1-5</span> Tabs &middot;{' '}
          <span className="dcc-key font-mono">Esc</span> Close
        </div>
      )}
    </div>
  );
}
