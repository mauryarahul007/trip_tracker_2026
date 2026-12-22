import { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { IconExpenses, IconMembers, IconReceipt, IconClipboardList, IconPlus, IconWallet, IconChat } from './Icons';
import { triggerHaptic } from '../utils/haptics';
import { FlightAddExpenseTooltip, STORAGE_KEY, type TooltipTab } from './FlightAddExpenseTooltip';
import { useFeatureNudge } from '../hooks/useFeatureNudge';
import { IconBell, IconLayers } from './Icons';

type Tab = 'chat' | 'expenses' | 'ledger' | 'members' | 'notes' | 'settings' | 'hub' | 'activity';

// The Material outlined icons the Flutter dock uses.
const DOCK_PATHS = {
  home: 'M4 10.5 12 4l8 6.5V20h-5v-6h-6v6H4z',
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM15 7v2M15 11v2M15 15v2',
  checklist: 'M3 7l2 2 4-4M3 16l2 2 4-4M13 8h8M13 17h8',
  chat: 'M4 4h16v13H8l-4 4z',
} as const;

function DockIcon({ name }: { name: keyof typeof DOCK_PATHS }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={DOCK_PATHS[name]} />
    </svg>
  );
}

type Props = {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  onAddExpense: () => void;
  onCloneLastExpense?: () => void;
  onAddMember?: () => void;
  expenseCount?: number;
  tripDestination?: string;
  isNotesEnabled?: boolean;
  isPassesEnabled?: boolean;
  /** When set, this is the shared visible-tab decision (including chat's home). */
  showNotesTab?: boolean;
  passesCount?: number;
  isHidden?: boolean;
  isChatFirstNav?: boolean;
  chatHasUnread?: boolean;
  /** Flag `enableNavPolish`: replaces the Chat unread dot with a number (99+ cap). */
  chatUnreadCount?: number;
  /** Calm Passport dock (flag `enableCalmPassportUi`): Balances, Spend, Activity, Chat, Hub --
   * Members and Notes drop off the bar and move into the Hub tile list. */
  calmMode?: boolean;
  /** Horizon dock (flag `enableHorizonUi`): Balances, Spend, raised centre Add, Chat, Hub.
   * Activity moves to the header bell. Takes precedence over calmMode when both would apply. */
  horizonMode?: boolean;
  /** Flag `enableWebTripHome`: Home, Itinerary, Add, Checklist, Chat. */
  tripHome?: {
    notesView: string;
    onOpenNotes: (view: 'itinerary' | 'checklist') => void;
    itinerary: boolean;
    checklist: boolean;
  };
  activityUnreadCount?: number;
  /** Calm / Horizon dock: whether trip chat gets its own dock slot. */
  chatEnabled?: boolean;
  /** Whether any modal, popup, drawer, or subpage is active */
  isSubpageOrModalOpen?: boolean;
  /** Flag `enableNavPolish`: icon-sized sliding pill, filled active icon, re-tap scrolls to top. */
  polish?: boolean;
  /** Flag `enableDesktopRail`: on wide windows the bar becomes a vertical rail beside the page (CSS only). */
  rail?: boolean;
};

// Backdrop blur is costly on low-memory / few-core Android WebViews; those get a solid bar instead.
function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) || (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4);
}

const NAV_PILL_WIDTH = 56;
const NAV_PILL_HEIGHT = 32;

export function NavTabs({
  activeTab,
  setActiveTab,
  onAddExpense,
  onCloneLastExpense,
  onAddMember,
  expenseCount,
  tripDestination,
  isNotesEnabled = true,
  isPassesEnabled = true,
  showNotesTab,
  passesCount = 0,
  isHidden = false,
  isChatFirstNav = false,
  chatHasUnread = false,
  chatUnreadCount = 0,
  calmMode = false,
  horizonMode = false,
  tripHome,
  activityUnreadCount = 0,
  chatEnabled = false,
  isSubpageOrModalOpen = false,
  polish = false,
  rail = false,
}: Props) {
  const isMembersTab = activeTab === 'members';
  // Calm Passport: Add-expense FAB only makes sense on Balances/Spend -- Activity, Chat and Hub
  // each either have no "add" concept or (Hub) route to their own screen's own add action.
  // Horizon: centre Add stays visible on every dock tab.
  const calmFabVisible = activeTab === 'ledger' || activeTab === 'expenses';
  const hubSelected = horizonMode
    ? activeTab === 'hub' || activeTab === 'members' || activeTab === 'notes' || activeTab === 'activity'
    : activeTab === 'hub';
  const navRef = useRef<HTMLElement | null>(null);
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; top?: number; height?: number } | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);
  const [showDeniedHint, setShowDeniedHint] = useState(false);
  const deniedHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Notes tab now also hosts the Travel Pass Wallet & Smart Packing Assistant
  // (added v3.4-v3.10) -- returning users who never re-discover the tab after
  // those features shipped have no other cue they exist.
  const [showNotesNudge, dismissNotesNudge] = useFeatureNudge('notes-tab-pass-wallet-packing');

  // Measure and position the active sliding pill indicator
  const updatePill = useCallback(() => {
    if (!navRef.current) return;
    const activeBtn = navRef.current.querySelector<HTMLButtonElement>(`[data-tab="${activeTab}"]`);
    if (!activeBtn) return;
    const icon = polish ? activeBtn.querySelector<HTMLElement>('.nav-tab-icon') : null;
    if (icon) {
      // Soft pill hugging the icon (WhatsApp / Material 3 style); the label stays below it.
      const nav = navRef.current.getBoundingClientRect();
      const box = icon.getBoundingClientRect();
      setPillStyle({
        left: box.left - nav.left + box.width / 2 - NAV_PILL_WIDTH / 2,
        width: NAV_PILL_WIDTH,
        top: box.top - nav.top + box.height / 2 - NAV_PILL_HEIGHT / 2,
        height: NAV_PILL_HEIGHT,
      });
      return;
    }
    setPillStyle({ left: activeBtn.offsetLeft, width: activeBtn.offsetWidth });
  }, [activeTab, polish, tripHome?.notesView]);

  const hasNotesOrPassesTab = showNotesTab ?? (isNotesEnabled || isPassesEnabled);

  useLayoutEffect(() => {
    updatePill();
    const raf = requestAnimationFrame(updatePill);
    return () => cancelAnimationFrame(raf);
  }, [updatePill, hasNotesOrPassesTab]);

  useEffect(() => {
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [updatePill]);

  const goTo = (tab: Tab) => {
    if (tab === activeTab) {
      // Re-tapping the current tab scrolls it back to the top (Chat is skipped: it opens at the latest message).
      if (polish && tab !== 'chat') {
        const pane = Array.from(document.querySelectorAll<HTMLElement>('.app-main .tab-pane')).find(
          (el) => getComputedStyle(el).display !== 'none',
        );
        if (pane && pane.scrollTop > 0) {
          triggerHaptic('light');
          pane.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
      return;
    }
    if (tab === 'notes' && !hasNotesOrPassesTab) return;
    if (tab === 'notes' && showNotesNudge) dismissNotesNudge();
    triggerHaptic('light');
    // setActiveTab already starts its own view transition (see App.tsx) --
    // wrapping it in withViewTransition here nested a second
    // startViewTransition call inside the first, which the browser
    // immediately aborts/skips, throwing "Transition was aborted"/
    // "Transition was skipped" unhandled rejections on every tab tap.
    setActiveTab(tab);
  };

  // Warms the ExpenseForm lazy chunk on hover/press intent, so the click
  // that actually opens it doesn't pay the network+eval cost. Settings is
  // not a bottom-nav tab — SettingsTab is prefetched from the trip header
  // action sheet, and GlobalSettingsModal from the profile avatar.
  // The browser dedupes repeat import() calls to the same module, so
  // firing this more than once is harmless.
  const prefetchExpenseForm = () => {
    import('./ExpenseForm');
  };

  const handlePointerDown = () => {
    if (!isMembersTab) prefetchExpenseForm();
    longPressFired.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      triggerHaptic('medium');
      if (onCloneLastExpense && !isMembersTab) {
        onCloneLastExpense();
        return;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {}
      window.dispatchEvent(new CustomEvent('tt:reset-coachmarks'));
    }, 450);
  };

  const clearLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleFabClick = () => {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    // On the Members tab the FAB only ever adds a member (or explains why
    // it can't) -- it must never fall through to Add Expense just because
    // the viewer isn't an admin.
    if (isMembersTab) {
      if (onAddMember) {
        triggerHaptic('light');
        onAddMember();
      } else {
        triggerHaptic('warning');
        setShowDeniedHint(true);
        if (deniedHintTimer.current) clearTimeout(deniedHintTimer.current);
        deniedHintTimer.current = setTimeout(() => setShowDeniedHint(false), 2200);
      }
      return;
    }
    triggerHaptic('light');
    onAddExpense();
  };

  const prefetchChat = () => {
    import('./TripChatPanel');
  };
  const prefetchMembers = () => {
    import('./MembersGroupsTab');
  };
  const prefetchNotes = () => {
    import('./ChecklistNotesTab');
  };

  const renderFab = (isFloating: boolean) => (
    <div
      className={isFloating ? `nav-floating-fab-wrap ${isHidden ? 'is-hidden' : ''}` : `nav-tab-fab-wrap ${horizonMode ? 'horizon-dock-fab' : ''}`}
      role="presentation"
    >
      {(horizonMode || (calmMode ? calmFabVisible : activeTab !== 'settings' && activeTab !== 'notes' && activeTab !== 'chat')) && (
        <FlightAddExpenseTooltip
          // Only reachable when activeTab is 'ledger' or 'expenses' here (calmFabVisible, or the
          // legacy guard above) -- both valid TooltipTab members; the cast just narrows the wider Tab type.
          activeTab={activeTab as TooltipTab}
          onAddExpense={onAddExpense}
          onAddMember={onAddMember}
          expenseCount={expenseCount}
          tripDestination={tripDestination}
        />
      )}

      {showDeniedHint && (
        <div className="nav-tab-fab-denied-hint" role="status">
          Only trip admins can add members
        </div>
      )}
      {isMembersTab && !showDeniedHint && !horizonMode && (
        <div className="nav-tab-fab-mode-label" aria-hidden="true">
          Add member
        </div>
      )}
      <button
        type="button"
        className={
          isFloating
            ? `nav-floating-fab ${isMembersTab ? 'mode-member' : ''}`
            : `nav-tab-fab ${horizonMode ? 'horizon-raised-add' : ''} ${isMembersTab && !horizonMode ? 'mode-member' : ''}`
        }
        // Calm mode: stay mounted (keeps this slot's CSS Grid column reserved so the rest of the
        // bar doesn't reflow between tabs) but invisible/inert off Balances-Spend.
        // Horizon: always visible (raised centre Add).
        style={!horizonMode && calmMode && !calmFabVisible ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
        tabIndex={!horizonMode && calmMode && !calmFabVisible ? -1 : undefined}
        aria-hidden={!horizonMode && calmMode && !calmFabVisible ? true : undefined}
        onPointerDown={handlePointerDown}
        onPointerUp={clearLongPress}
        onPointerCancel={clearLongPress}
        onMouseEnter={isMembersTab && !horizonMode ? undefined : prefetchExpenseForm}
        onClick={handleFabClick}
        aria-label={isMembersTab && !horizonMode ? (onAddMember ? 'Add Member' : 'Add Member (admins only)') : 'Add expense'}
        title={isMembersTab && !horizonMode ? (onAddMember ? 'Add Member' : 'Add Member (admins only)') : (onCloneLastExpense ? 'Add expense · long-press to copy last' : 'Add expense')}
      >
        <IconPlus size={isFloating || horizonMode ? 26 : 24} />
      </button>
    </div>
  );

  return (
    <>
      <nav
        ref={navRef}
        className={`nav-tabs ${polish ? 'nav-polish' : ''} ${rail ? 'nav-rail' : ''} ${polish && isLowEndDevice() ? 'nav-solid' : ''} ${horizonMode ? `horizon-nav ${tripHome ? 'flutter-dock' : ''} ${chatEnabled ? 'has-chat' : ''}` : calmMode ? `calm-nav ${chatEnabled ? 'has-chat' : ''}` : isChatFirstNav ? 'has-chat-nav' : ''} ${hasNotesOrPassesTab ? 'has-notes' : 'no-notes'} ${isHidden ? 'is-hidden' : ''}`}
        role="tablist"
        aria-label="Trip navigation tabs"
      >
        {pillStyle && (
          <div
            className="nav-tabs-pill"
            style={{
              left: `${pillStyle.left}px`,
              width: `${pillStyle.width}px`,
              ...(pillStyle.top !== undefined && {
                top: `${pillStyle.top}px`,
                height: `${pillStyle.height}px`,
                bottom: 'auto',
              }),
            }}
            aria-hidden="true"
          />
        )}

        {tripHome ? (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'expenses'}
              data-tab="expenses"
              className={`nav-tab-item ${activeTab === 'expenses' ? 'active' : ''}`}
              onClick={() => goTo('expenses')}
              aria-label="Home"
            >
              <span className="nav-tab-icon"><DockIcon name="home" /></span>
              <span>Home</span>
            </button>

            {tripHome.itinerary && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'notes' && (tripHome.notesView === 'itinerary' || tripHome.notesView === 'passes')}
                data-tab={tripHome.notesView === 'itinerary' ? 'notes' : 'itinerary'}
                className={`nav-tab-item ${activeTab === 'notes' && (tripHome.notesView === 'itinerary' || tripHome.notesView === 'passes') ? 'active' : ''}`}
                onPointerDown={prefetchNotes}
                onClick={() => tripHome.onOpenNotes('itinerary')}
                aria-label="Itinerary"
              >
                <span className="nav-tab-icon"><DockIcon name="ticket" /></span>
                <span>Itinerary</span>
              </button>
            )}

            {!isSubpageOrModalOpen && renderFab(false)}

            {tripHome.checklist && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'notes' && tripHome.notesView !== 'itinerary' && tripHome.notesView !== 'passes'}
                data-tab={tripHome.notesView !== 'itinerary' ? 'notes' : 'checklist'}
                className={`nav-tab-item ${activeTab === 'notes' && tripHome.notesView !== 'itinerary' && tripHome.notesView !== 'passes' ? 'active' : ''}`}
                onPointerDown={prefetchNotes}
                onClick={() => tripHome.onOpenNotes('checklist')}
                aria-label="Checklist"
              >
                <span className="nav-tab-icon"><DockIcon name="checklist" /></span>
                <span>Checklist</span>
              </button>
            )}

            {chatEnabled && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'chat'}
                data-tab="chat"
                className={`nav-tab-item ${activeTab === 'chat' ? 'active' : ''}`}
                onClick={() => goTo('chat')}
                onMouseEnter={prefetchChat}
                aria-label={chatHasUnread ? 'Chat, unread' : 'Chat'}
              >
                <span className="nav-tab-icon"><DockIcon name="chat" /></span>
                <span>Chat</span>
                {chatHasUnread &&
                  (polish && chatUnreadCount > 0 ? (
                    <span className="nav-tab-badge" aria-label={`${chatUnreadCount} unread`}>{chatUnreadCount > 99 ? '99+' : chatUnreadCount}</span>
                  ) : (
                    <span className="nav-tab-badge nav-tab-badge-dot" aria-hidden="true" />
                  ))}
              </button>
            )}
          </>
        ) : horizonMode || calmMode ? (
          <>
            {/* Balances tab -- the 'expenses' tab key renders BalancesSettlements/SummaryAttentionStrip
                (see App.tsx's "Summary" pane); legacy naming is inverted from what it sounds like. */}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'expenses'}
              data-tab="expenses"
              className={`nav-tab-item ${activeTab === 'expenses' ? 'active' : ''}`}
              onClick={() => goTo('expenses')}
              aria-label="Balances"
            >
              <span className="nav-tab-icon"><IconWallet size={24} /></span>
              <span>Balances</span>
            </button>

            {/* Spend tab -- the 'ledger' tab key renders ExpenseList (day-grouped expenses). */}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ledger'}
              data-tab="ledger"
              className={`nav-tab-item ${activeTab === 'ledger' ? 'active' : ''}`}
              onClick={() => goTo('ledger')}
              aria-label="Spend"
            >
              <span className="nav-tab-icon"><IconReceipt size={24} /></span>
              <span>Spend</span>
              {expenseCount !== undefined && expenseCount > 0 && (
                <span className="nav-tab-badge" aria-label={`${expenseCount} expenses`}>{expenseCount > 99 ? '99+' : expenseCount}</span>
              )}
            </button>

            {/* Horizon: raised centre Add in the dock. Calm: slot reserved; floating FAB used instead. */}
            {horizonMode && !isSubpageOrModalOpen && renderFab(false)}

            {/* Activity tab -- Calm dock only; Horizon moves Activity to the header bell. */}
            {calmMode && !horizonMode && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'activity'}
                data-tab="activity"
                className={`nav-tab-item ${activeTab === 'activity' ? 'active' : ''}`}
                onClick={() => goTo('activity')}
                aria-label={activityUnreadCount > 0 ? `Activity, ${activityUnreadCount} unread` : 'Activity'}
              >
                <span className="nav-tab-icon"><IconBell size={24} /></span>
                <span>Activity</span>
                {activityUnreadCount > 0 && (
                  <span className="nav-tab-badge" aria-label={`${activityUnreadCount} unread`}>{activityUnreadCount > 99 ? '99+' : activityUnreadCount}</span>
                )}
              </button>
            )}

            {/* Chat tab (drops out when trip chat is off) */}
            {chatEnabled && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'chat'}
                data-tab="chat"
                className={`nav-tab-item ${activeTab === 'chat' ? 'active' : ''}`}
                onClick={() => goTo('chat')}
                onMouseEnter={prefetchChat}
                aria-label={chatHasUnread ? 'Chat, unread' : 'Chat'}
              >
                <span className="nav-tab-icon"><IconChat size={24} /></span>
                <span>Chat</span>
                {chatHasUnread &&
              (polish && chatUnreadCount > 0 ? (
                <span className="nav-tab-badge" aria-label={`${chatUnreadCount} unread`}>{chatUnreadCount > 99 ? '99+' : chatUnreadCount}</span>
              ) : (
                <span className="nav-tab-badge nav-tab-badge-dot" aria-hidden="true" />
              ))}
              </button>
            )}

            {/* Hub tab: People, Plans, Invite and the rest of the trip menu */}
            <button
              type="button"
              role="tab"
              aria-selected={hubSelected}
              data-tab="hub"
              className={`nav-tab-item ${hubSelected ? 'active' : ''}`}
              onClick={() => goTo('hub')}
              aria-label="Trip"
            >
              <span className="nav-tab-icon"><IconLayers size={24} /></span>
              <span>Hub</span>
            </button>
          </>
        ) : (
          <>
        {/* Tab 1: Chat (if isChatFirstNav) */}
        {isChatFirstNav && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chat'}
            data-tab="chat"
            className={`nav-tab-item ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => goTo('chat')}
            onMouseEnter={prefetchChat}
            aria-label={chatHasUnread ? 'Chat, unread' : 'Chat'}
          >
            <span className="nav-tab-icon"><IconChat size={24} /></span>
            <span>Chat</span>
            {chatHasUnread &&
              (polish && chatUnreadCount > 0 ? (
                <span className="nav-tab-badge" aria-label={`${chatUnreadCount} unread`}>{chatUnreadCount > 99 ? '99+' : chatUnreadCount}</span>
              ) : (
                <span className="nav-tab-badge nav-tab-badge-dot" aria-hidden="true" />
              ))}
          </button>
        )}

        {/* Summary tab: Tab 2 (if isChatFirstNav) OR Tab 1 (classic) */}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'expenses'}
          data-tab="expenses"
          className={`nav-tab-item ${activeTab === 'expenses' ? 'active' : ''}`}
          onClick={() => goTo('expenses')}
          aria-label="Summary"
        >
          <span className="nav-tab-icon"><IconExpenses size={24} /></span>
          <span>Summary</span>
        </button>

        {/* Expenses tab */}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ledger'}
          data-tab="ledger"
          className={`nav-tab-item ${activeTab === 'ledger' ? 'active' : ''}`}
          onClick={() => goTo('ledger')}
          aria-label="Expenses"
        >
          <span className="nav-tab-icon"><IconReceipt size={24} /></span>
          <span>Expenses</span>
          {expenseCount !== undefined && expenseCount > 0 && (
            <span className="nav-tab-badge" aria-label={`${expenseCount} expenses`}>{expenseCount > 99 ? '99+' : expenseCount}</span>
          )}
        </button>

        {/* Center Action (+) FAB: only placed inside nav bar when isChatFirstNav is OFF */}
        {!isChatFirstNav && renderFab(false)}

        {/* Members tab */}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'members'}
          data-tab="members"
          className={`nav-tab-item ${activeTab === 'members' ? 'active' : ''}`}
          onPointerDown={prefetchMembers}
          onMouseEnter={prefetchMembers}
          onClick={() => goTo('members')}
          aria-label="Members & Groups"
        >
          <span className="nav-tab-icon"><IconMembers size={24} /></span>
          <span>Members</span>
        </button>

        {/* Notes / Prep tab */}
        {hasNotesOrPassesTab && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            data-tab="notes"
            className={`nav-tab-item ${activeTab === 'notes' ? 'active' : ''}`}
            onPointerDown={prefetchNotes}
            onMouseEnter={prefetchNotes}
            onClick={() => goTo('notes')}
            aria-label={
              isNotesEnabled
                ? (showNotesNudge ? 'Passes, Notes & Checklist (new: Travel Pass Wallet & Smart Packing)' : chatHasUnread && !isChatFirstNav ? 'Passes, Notes & Checklist, unread chat' : 'Passes, Notes & Checklist')
                : 'Travel Pass Wallet'
            }
          >
            <span className="nav-tab-icon">
              {isNotesEnabled ? <IconClipboardList size={24} /> : <IconWallet size={24} />}
            </span>
            <span>{isNotesEnabled ? (isChatFirstNav ? 'Prep' : 'Notes') : isPassesEnabled ? 'Passes' : 'Notes'}</span>
            {(isNotesEnabled && showNotesNudge) || (chatHasUnread && !isChatFirstNav) ? <span className="nav-tab-badge nav-tab-badge-dot" aria-hidden="true" /> : null}
            {!isNotesEnabled && passesCount > 0 && (
              <span className="nav-tab-badge" aria-label={`${passesCount} passes`}>{passesCount}</span>
            )}
          </button>
        )}
          </>
        )}
      </nav>

      {/* Floating + for chat-first nav — hidden on Chat so it does not cover the composer */}
      {/* Floating + for calm mode (only active on Balances and Spend home pages, never in popups/subpages) */}
      {/* Horizon keeps Add in the dock centre — no floating FAB. */}
      {!horizonMode && calmMode && calmFabVisible && !isSubpageOrModalOpen && renderFab(true)}
      {!horizonMode && !calmMode && isChatFirstNav && activeTab !== 'chat' && renderFab(true)}
    </>
  );
}
