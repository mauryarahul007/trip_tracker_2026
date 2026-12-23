import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'widgets/horizon_trip_missing.dart';

import '../../../app/auth_state.dart';
import '../../../core/env/app_env.dart';
import '../../../core/clock.dart';
import '../../../core/errors/tab_error_boundary.dart';
import '../../../core/platform/haptics.dart';
import '../../../core/flags/compass_flags.dart';
import '../../../data/providers.dart';
import '../../expenses/presentation/widgets/add_expense_fab.dart' show startAddExpense;
import '../../../data/realtime/realtime_manager.dart';
import '../../../domain/logic/tab_trail.dart';
import '../../../domain/logic/trip_status.dart';
import '../../../domain/logic/trip_utilities.dart' show formatDateRange;
import '../../../domain/models/trip.dart';
import '../../../l10n/l10n_ext.dart';
import '../../../shared/theme/app_icons.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_bottom_nav.dart';
import '../../../shared/widgets/app_scaffold.dart';
import '../../../shared/widgets/offline_banner.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../chat/application/chat_providers.dart';
import '../../expenses/application/expenses_providers.dart';
import '../../expenses/presentation/widgets/settle_nudge_banner.dart';
import '../../travel/maps/deferred_trip_map_hero.dart';
import '../../travel/maps/trip_route_modal.dart';
import '../../travel/maps/trip_route_panel.dart';
import 'widgets/trip_content_sheet.dart';
import 'widgets/trip_dashboard_header.dart';
import '../../travel/presentation/live_location_share_modal.dart';
import '../../trips/presentation/widgets/share_trip_sheet.dart';
import 'widgets/edit_trip_sheet.dart';
import 'widgets/trip_header_actions.dart';
import 'widgets/trip_actions_sheet.dart';
import '../../../core/network/connectivity_provider.dart';
import '../../../shared/widgets/cached_photo.dart';
import '../../trips/application/sync_wording.dart';
import '../../trips/application/trip_accent.dart';
import '../../trips/presentation/widgets/sync_chip.dart' show showSyncReviewSheet;
import '../../trips/presentation/widgets/trip_card.dart' show TripStatusPill, tripHeadline;
import '../../expenses/application/money_providers.dart' show allTripsProvider;
import '../../trips/application/trips_providers.dart';
import '../application/scroll_to_top.dart';
import '../application/trip_nav.dart';
import '../../notifications/application/notification_providers.dart' show tripActivityUnreadProvider;
import 'widgets/compass_balances_rail.dart';
import '../domain/trip_tabs.dart';
import '../../../core/platform/motion.dart';

/// Branch order == [TripNavTab] order (chat, expenses, ledger, members, notes).
String tripTabLabel(BuildContext context, TripNavTab tab) {
  final l10n = context.l10n;
  return switch (tab) {
    TripNavTab.chat => l10n.navChat,
    TripNavTab.expenses => l10n.navExpenses,
    TripNavTab.ledger => l10n.navSummary,
    TripNavTab.members => l10n.navMembers,
    TripNavTab.notes => l10n.navNotes,
    TripNavTab.hub => 'Trip',
    TripNavTab.activity => 'Activity',
    TripNavTab.itinerary => 'Itinerary',
  };
}

/// Compass dock wording (flag `enableCompassNav`): the money tabs are named for what you do there.
String compassTabLabel(BuildContext context, TripNavTab tab) => switch (tab) {
  TripNavTab.expenses => 'Spend',
  TripNavTab.ledger => 'Balances',
  _ => tripTabLabel(context, tab),
};

/// Calm Passport dock wording (flag `enableCalmPassportUi`).
String calmTabLabel(BuildContext context, TripNavTab tab) => switch (tab) {
  TripNavTab.expenses => 'Spend',
  TripNavTab.ledger => 'Balances',
  TripNavTab.activity => 'Activity',
  TripNavTab.notes => 'Plans',
  TripNavTab.hub => 'Hub',
  TripNavTab.itinerary => 'Itinerary',
  _ => tripTabLabel(context, tab),
};

String horizonTabLabel(BuildContext context, TripNavTab tab) => switch (tab) {
  TripNavTab.ledger => 'Home',
  TripNavTab.itinerary => 'Itinerary',
  TripNavTab.notes => 'Checklist',
  _ => calmTabLabel(context, tab),
};

IconData calmTabIcon(TripNavTab tab) => switch (tab) {
  TripNavTab.expenses => Icons.receipt_long_outlined,
  TripNavTab.ledger => Icons.swap_horiz_rounded,
  TripNavTab.activity => Icons.notifications_none_rounded,
  TripNavTab.chat => Icons.chat_bubble_outline_rounded,
  TripNavTab.notes => Icons.confirmation_number_outlined,
  TripNavTab.hub => Icons.grid_view_rounded,
  _ => tripTabIcon(tab),
};

/// Horizon dock icons (flag `enableHorizonUi`): scale for Balances, list for Spend, as in the mockups.
IconData horizonTabIcon(TripNavTab tab) => switch (tab) {
  TripNavTab.expenses => Icons.format_list_bulleted_rounded,
  TripNavTab.ledger => Icons.home_outlined,
  TripNavTab.itinerary => Icons.confirmation_number_outlined,
  TripNavTab.notes => Icons.checklist_outlined,
  TripNavTab.hub => Icons.grid_view_outlined,
  _ => calmTabIcon(tab),
};

/// Filled twin of [calmTabIcon], shown while the tab is selected (flag `enableNavPolish`).
IconData calmTabIconFilled(TripNavTab tab) => switch (tab) {
  TripNavTab.expenses => Icons.receipt_long_rounded,
  TripNavTab.activity => Icons.notifications_rounded,
  TripNavTab.chat => Icons.chat_bubble_rounded,
  TripNavTab.notes => Icons.confirmation_number_rounded,
  TripNavTab.itinerary => Icons.confirmation_number_rounded,
  _ => calmTabIcon(tab),
};

IconData tripTabIcon(TripNavTab tab) => switch (tab) {
  TripNavTab.chat => AppIcons.chat,
  TripNavTab.expenses => AppIcons.expenses,
  TripNavTab.ledger => Icons.space_dashboard_rounded,
  TripNavTab.members => AppIcons.members,
  TripNavTab.notes => AppIcons.notes,
  TripNavTab.hub => Icons.explore_outlined,
  TripNavTab.activity => Icons.notifications_none_rounded,
  TripNavTab.itinerary => Icons.confirmation_number_outlined,
};

/// Header + bottom nav + swipeable tab pager. Per-tab state is kept by the
/// [StatefulNavigationShell]; Back walks a short tab trail before leaving.
class TripShellScreen extends ConsumerStatefulWidget {
  const TripShellScreen({required this.tripId, required this.body, required this.navigationShell, super.key});

  final String tripId;
  final Widget body;
  final StatefulNavigationShell navigationShell;

  @override
  ConsumerState<TripShellScreen> createState() => _TripShellScreenState();
}

class _TripShellScreenState extends ConsumerState<TripShellScreen> {
  var _trail = <int>[];
  late int _current;
  bool _dockCompressed = false;

  RealtimeManager? _realtime;
  final _sheetKey = GlobalKey<TripContentSheetState>();
  final _sheetProgressNotifier = ValueNotifier<double>(0.0);

  // Map peek then auto-expand (flag `enableMapPeekThenExpand`): the trip opens with the sheet at half height over
  // the live map, holds for [_peekHold] once the map is on screen, then slides the sheet to full screen. [_peekCap]
  // expands anyway when the map is slow or missing. Any touch while the peek is pending cancels it for good.
  static const _peekHold = Duration(milliseconds: 1200);
  static const _peekCap = Duration(seconds: 4);
  bool _peekStarted = false;
  bool _peekPending = false;
  Timer? _peekTimer;
  bool _sheetFull = false;
  bool _wasOffline = false;
  bool _reconnected = false;
  Timer? _reconnectTimer;

  void _startPeek() {
    if (_peekStarted) return;
    _peekStarted = true;
    _peekPending = true;
    _peekTimer = Timer(_peekCap, _finishPeek);
  }

  void _onPeekMapShown() {
    if (!_peekPending) return;
    _peekTimer?.cancel();
    _peekTimer = Timer(_peekHold, _finishPeek);
  }

  void _finishPeek() {
    if (!mounted || !_peekPending) return;
    _peekPending = false;
    _sheetKey.currentState?.expandFull(haptic: false);
  }

  void _cancelPeek() {
    if (!_peekPending) return;
    _peekPending = false;
    _peekTimer?.cancel();
  }

  @override
  void initState() {
    super.initState();
    // Eager: a lazy `late` initialiser would first run after the first tab change.
    _current = widget.navigationShell.currentIndex;
    _openRealtime();
  }

  /// Live updates for this trip (chat, checklist, notes, passes…). Without this nothing a teammate adds shows up
  /// until the next manual sync. Guests, demo and no-backend builds stay local.
  void _openRealtime() {
    final a = ref.read(authStateProvider);
    if (!(AppEnv.current.hasBackend && a.isAuthenticated && !a.isLocalOnly)) return;
    _realtime = ref.read(realtimeManagerProvider);
    unawaited(_realtime!.openTrip(widget.tripId));
  }

  @override
  void dispose() {
    _peekTimer?.cancel();
    _reconnectTimer?.cancel();
    _sheetProgressNotifier.dispose();
    unawaited(_realtime?.closeTrip());
    tripShellClosed.add(null);
    super.dispose();
  }

  @override
  void didUpdateWidget(TripShellScreen old) {
    super.didUpdateWidget(old);
    if (old.tripId != widget.tripId) _openRealtime(); // openTrip closes the previous trip's channels
    final next = widget.navigationShell.currentIndex;
    if (next != _current) {
      _trail = pushTab(_trail, _current, next);
      _current = next;
    }
  }

  void _onMenu(String v) {
    switch (v) {
      case 'share':
        AppSheet.show<void>(
          context: context,
          title: context.l10n.inviteSheetTitle,
          builder: (_) => ShareTripSheet(tripId: widget.tripId),
        );
      case 'map':
        ref.read(tripMapOpenProvider(widget.tripId).notifier).toggle();
        _sheetKey.currentState?.toggle();
      case 'edit-trip':
        AppSheet.show<bool>(
          context: context,
          title: 'Edit Trip',
          builder: (_) => EditTripSheet(tripId: widget.tripId),
        );
      case 'trip-settings':
        context.push('/trip/${widget.tripId}/settings');
      case 'app-settings':
        context.push('/settings');
      default:
        final user = ref.read(authStateProvider).user;
        final myMember = ref.read(myMemberIdProvider(widget.tripId));
        LiveLocationShareModal.show(context, tripId: widget.tripId, memberId: myMember ?? '', userId: user?.id ?? '');
    }
  }

  void _goTab(int branch, {bool polish = false}) {
    if (polish && branch == widget.navigationShell.currentIndex) {
      // Re-tapping the current tab scrolls it back to the top; Chat keeps its place at the latest message.
      if (branch != TripNavTab.chat.index && scrollVisibleTabToTop(context)) unawaited(AppHaptics.selection());
      return;
    }
    unawaited(AppHaptics.selection());
    widget.navigationShell.goBranch(branch);
  }

  /// Leave the trip: back to the page we came from, or Trips when the trip was the first page.
  void _leave() => context.canPop() ? context.pop() : context.go('/');

  /// Header arrow: always the trips list. System back walks the tab trail first ([_onBack]).
  void _goTrips() {
    unawaited(AppHaptics.selection());
    context.go('/');
  }

  /// Back: previous tab from the trail, else leave the trip.
  void _onBack() {
    final popped = popTab(_trail);
    if (popped.tab != null) {
      _trail = popped.trail;
      _current = popped.tab!;
      widget.navigationShell.goBranch(popped.tab!);
    } else {
      _leave();
    }
  }

  void _openTripActions() {
    final l10n = context.l10n;
    final now = ref.read(nowProvider)();
    final others = sortTripModels([
      for (final x in ref.read(allTripsProvider).value ?? const <Trip>[])
        if (!x.archived) x,
    ], ref.read(tripSortProvider));

    final calm = ref.read(compassFlagProvider((calmPassportFlag, widget.tripId)));
    final compass = !calm && ref.read(compassFlagProvider((compassNavFlag, widget.tripId)));
    final canSwitch = others.length > 1 && others.any((x) => x.id == widget.tripId);

    void openSwitcher() {
      AppSheet.show<void>(
        context: context,
        title: l10n.tripSwitchTitle,
        builder: (sheetCtx) => Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              key: const Key('switch-all-trips'),
              leading: const Icon(Icons.home_outlined),
              title: const Text('All trips'),
              subtitle: const Text('Back to your trips list'),
              onTap: () {
                Navigator.of(sheetCtx).pop();
                _goTrips();
              },
            ),
            const Divider(height: 1),
            for (final x in others)
              ListTile(
                key: Key('switch-to-${x.id}'),
                selected: x.id == widget.tripId,
                leading: Icon(x.id == widget.tripId ? Icons.check_circle_rounded : Icons.luggage_outlined),
                title: Text(x.name, maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: Text(
                  [
                    tripHeadline(sheetCtx, tripStatus(x.startDate, x.endDate, now)),
                    if (x.startDate.isNotEmpty) formatDateRange(x.startDate, x.endDate),
                  ].where((e) => e.isNotEmpty).join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                onTap: () {
                  unawaited(AppHaptics.selection());
                  Navigator.of(sheetCtx).pop();
                  if (x.id != widget.tripId) openTripFresh(context, x.id, name: x.name);
                },
              ),
          ],
        ),
      );
    }

    if (compass) {
      if (canSwitch) {
        openSwitcher();
      }
      return;
    }

    TripActionsSheet.show(context, tripId: widget.tripId, onSwitch: canSwitch ? openSwitcher : null);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final tabs = ref.watch(visibleTabsProvider(widget.tripId));
    final tripAsync = ref.watch(tripProvider(widget.tripId));
    final trip = tripAsync.value;
    final currentTab = TripNavTab.values[widget.navigationShell.currentIndex];
    final activeIndex = tabs.indexOf(currentTab);

    // A tab hidden by flags (e.g. chat when chat-first is off) must not be
    // left showing: fall back to the first visible tab.
    if (activeIndex < 0 && tabs.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) widget.navigationShell.goBranch(tabs.first.index);
      });
    }

    final cleanBar = ref.watch(flagProvider(('enableCleanTopBar', widget.tripId))).value ?? true;
    ref.watch(flagProvider(('enableScrollCompressDock', widget.tripId))); // keep warm for scroll handler
    final wide = MediaQuery.sizeOf(context).width >= kSideNavBreakpoint && tabs.length >= 2;
    const mapCollapsedByDefault = true;
    final calm = ref.watch(compassFlagProvider((calmPassportFlag, widget.tripId)));
    final compass = !calm && ref.watch(compassFlagProvider((compassNavFlag, widget.tripId)));
    // Horizon (enableHorizonUi): the Add button sits in the middle of the dock on every tab instead of floating.
    final horizon = calm && ref.watch(compassFlagProvider((horizonUiFlag, widget.tripId)));
    // Skip peek only once Horizon has resolved ON so tests that force it off still get the map peek.
    final horizonUiOn = ref.watch(flagProvider((horizonUiFlag, widget.tripId))).value == true;
    final peekOn =
        !horizonUiOn && !wide && (ref.watch(flagProvider(('enableMapPeekThenExpand', widget.tripId))).value ?? true);
    if (peekOn) {
      _startPeek();
    } else {
      _cancelPeek();
    }
    final startFull = horizonUiOn || wide || (mapCollapsedByDefault && !peekOn);
    // Horizon: a link to a trip this device does not have gets a real "can't find" page, not an empty shell.
    // Per-trip flags can't resolve without the trip, so this reads the account-wide Horizon flag.
    if (tripAsync.hasValue &&
        !tripAsync.isLoading &&
        trip == null &&
        ref.watch(compassFlagProvider((horizonUiFlag, null)))) {
      return const HorizonTripMissing();
    }
    final mapExpanded = ref.watch(tripMapOpenProvider(widget.tripId));
    ref.watch(allTripsProvider);
    ref.listen(tripMapOpenProvider(widget.tripId), (_, open) {
      if (open) {
        _sheetKey.currentState?.collapseToPeek();
      } else {
        _sheetKey.currentState?.expandFull();
      }
    });
    final dial = ref.watch(flagProvider(('enableQuickAddSpeedDial', widget.tripId))).value ?? true;
    final dock = ref.watch(dockTabsProvider(widget.tripId));
    final dockActive = dock.indexOf(
      horizon
          ? horizonDockTabFor(currentTab)
          : calm
          ? calmDockTabFor(currentTab)
          : compass
          ? compassDockTabFor(currentTab)
          : currentTab,
    );
    // Compass web: a third pane with Settle up beside the expense table on very wide windows.
    final compassWebRail =
        ref.watch(compassFlagProvider((compassWebFlag, widget.tripId))) && MediaQuery.sizeOf(context).width >= 1280;
    final polish = ref.watch(compassFlagProvider((navPolishFlag, widget.tripId)));
    final navItems = [
      for (final t in dock)
        AppNavItem(
          icon: horizon
              ? horizonTabIcon(t)
              : calm
              ? calmTabIcon(t)
              : tripTabIcon(t),
          selectedIcon: horizon ? null : (polish && calm ? calmTabIconFilled(t) : null),
          count: !polish
              ? 0
              : t == TripNavTab.activity
              ? ref.watch(tripActivityUnreadProvider(widget.tripId))
              : t == TripNavTab.chat
              ? ref.watch(chatUnreadCountProvider(widget.tripId))
              : 0,
          label: horizon
              ? horizonTabLabel(context, t)
              : calm
              ? calmTabLabel(context, t)
              : compass
              ? compassTabLabel(context, t)
              : tripTabLabel(context, t),
          badge: t == TripNavTab.chat && ref.watch(chatUnreadProvider(widget.tripId)),
          badgeKey: Key(t == TripNavTab.chat ? 'chat-tab-unread' : 'tab-count-${t.name}'),
        ),
    ];

    final headerActions = tripHeaderActions(
      context,
      ref,
      tripId: widget.tripId,
      variant: horizon
          ? TripHeaderVariant.horizon
          : compass || calm
          ? TripHeaderVariant.compass
          : cleanBar
          ? TripHeaderVariant.clean
          : TripHeaderVariant.legacy,
      onMenu: _onMenu,
    );

    final screenHeight = MediaQuery.sizeOf(context).height;
    final backdropHeight = screenHeight * 0.55;

    final dashboardStack = Stack(
      fit: StackFit.expand,
      children: [
        // 0. Continuous Backdrop Photo / Map Hero in upper 55% of viewport
        if (trip != null && (!(horizon || horizonUiOn) || mapExpanded))
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: backdropHeight,
            child: DeferredTripMapHero(
              trip: trip,
              height: backdropHeight,
              // Collapsed-by-default / map closed: static cover only — no map engine until expanded. With map peek on,
              // the live map runs whenever the sheet is not full screen.
              mountMap: mapExpanded || !mapCollapsedByDefault || (peekOn && !_sheetFull),
              skipPhotoMinimum: peekOn,
              onShown: _onPeekMapShown,
            ),
          ),

        // 1. Draggable Content Sheet (snaps 50% peek <-> 100% full screen)
        Positioned.fill(
          child: TripContentSheet(
            key: _sheetKey,
            startFull: startFull,
            hideHandle: (horizon || horizonUiOn) && !mapExpanded,
            spring: polish,
            onFullChange: (full) {
              if (full != _sheetFull) setState(() => _sheetFull = full);
            },
            progressNotifier: _sheetProgressNotifier,
            headerHeight: 60.0, // 4 + 52 toolbar + 4, the squeezed header's height below the status bar
            collapsedFraction: wide ? 0.0 : 0.50,
            child: Column(
              children: [
                ...() {
                  final tokens = context.tokens;
                  final calmDesk = tokens.horizon && ref.watch(calmDeskProvider(widget.tripId));
                  final online = ref.watch(isOnlineProvider).value ?? true;
                  if (calmDesk) {
                    if (!online) {
                      _wasOffline = true;
                      if (_reconnected) {
                        _reconnected = false;
                        _reconnectTimer?.cancel();
                      }
                      return <Widget>[const OfflineBanner()];
                    }
                    if (_wasOffline) {
                      _wasOffline = false;
                      _reconnected = true;
                      _reconnectTimer?.cancel();
                      _reconnectTimer = Timer(const Duration(milliseconds: 2500), () {
                        if (mounted) setState(() => _reconnected = false);
                      });
                    }
                    if (_reconnected) {
                      return <Widget>[
                        Container(
                          key: const Key('reconnect-banner'),
                          width: double.infinity,
                          margin: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                          decoration: BoxDecoration(
                            color: tokens.colorSuccess.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            children: [
                              Icon(Icons.cloud_done_outlined, size: 16, color: tokens.colorSuccess),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Back online · syncing',
                                  style: TextStyle(
                                    fontFamily: AppTypography.fontBody,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: tokens.colorSuccess,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ];
                    }
                    return <Widget>[SettleNudgeBanner(tripId: widget.tripId)];
                  }
                  return <Widget>[const OfflineBanner(), SettleNudgeBanner(tripId: widget.tripId)];
                }(),
                if (trip != null) _TripStrip(tripId: widget.tripId, tab: currentTab.name),
                AnimatedSize(
                  duration: AppMotion.of(context, AppMotion.fast),
                  curve: Curves.easeOutCubic,
                  alignment: Alignment.topCenter,
                  child: mapExpanded && trip != null
                      ? TripRoutePanel(
                          trip: trip,
                          showStops: ref.watch(flagProvider(('enableTripHeaderActions', widget.tripId))).value ?? true,
                          onOpen: () => showModalBottomSheet<void>(
                            context: context,
                            isScrollControlled: true,
                            showDragHandle: true,
                            useSafeArea: true,
                            builder: (_) => TripRouteModal(trip: trip),
                          ),
                        )
                      : const SizedBox(width: double.infinity),
                ),
                Expanded(child: widget.body),
              ],
            ),
          ),
        ),

        // 2. Floating Squeezable Header
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          child: TripDashboardHeader(
            trip: trip,
            progressNotifier: _sheetProgressNotifier,
            onBack: _goTrips,
            actions: headerActions,
            tab: currentTab.name,
            onTitleTap: _openTripActions,
          ),
        ),
      ],
    );

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _onBack();
      },
      // Any touch during the map peek means the traveler is doing something: stop the auto-expand.
      child: Listener(
        behavior: HitTestBehavior.translucent,
        onPointerDown: (_) => _cancelPeek(),
        child: AppScaffold(
          maxContentWidth: null,
          safeTop: false,
          body: NotificationListener<ScrollNotification>(
            onNotification: (n) {
              final compressOn =
                  (ref.read(flagProvider(('enableScrollCompressDock', widget.tripId))).value ?? true) &&
                  !AppMotion.reduce;
              if (!compressOn) return false;
              updateDockCompress(
                n: n,
                compressed: _dockCompressed,
                setCompressed: (v) => setState(() => _dockCompressed = v),
              );
              return false;
            },
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (wide)
                  AppSideNav(
                    items: navItems,
                    currentIndex: dockActive < 0 ? 0 : dockActive,
                    onTap: (i) => _goTab(dock[i].index),
                    extended: MediaQuery.sizeOf(context).width >= kSideNavExtendedBreakpoint,
                  ),
                Expanded(
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 1040), child: dashboardStack),
                  ),
                ),
                if (compassWebRail && currentTab == TripNavTab.expenses) CompassBalancesRail(tripId: widget.tripId),
              ],
            ),
          ),
          // Calm Passport: one floating Add expense button over the content, Balances and Spend only —
          // other tabs have their own primary action (Add person on Members, Plans' own add per pane).
          floatingActionButton:
              calm && !horizon && (currentTab == TripNavTab.ledger || currentTab == TripNavTab.expenses)
              ? CalmAddButton(
                  label: l10n.expAdd,
                  onTap: () => unawaited(startAddExpense(context, ref, widget.tripId, dial: dial)),
                )
              : null,
          bottomNavigationBar: dock.length < 2 || wide
              ? null
              : _KeyboardAwareDock(
                  enabled: polish,
                  child: AppBottomNav(
                    polish: polish,
                    // Shipping chrome is the polished dock. Notch stays Labs: only when polish is off.
                    notch: !polish && ref.watch(compassFlagProvider((notchNavFlag, widget.tripId))),
                    compressed: _dockCompressed,
                    currentIndex: dockActive,
                    onTap: (i) => _goTab(dock[i].index, polish: polish),
                    items: navItems,
                    centerAction: compass || horizon
                        ? () => unawaited(startAddExpense(context, ref, widget.tripId, dial: dial))
                        : null,
                    centerLabel: l10n.expAdd,
                  ),
                ),
        ),
      ),
    );
  }
}

/// Slides the bottom bar away while the keyboard is open so it does not sit on top of the keyboard (flag
/// `enableNavPolish`); with [enabled] false it is just [child].
class _KeyboardAwareDock extends StatelessWidget {
  const _KeyboardAwareDock({required this.enabled, required this.child});

  final bool enabled;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (!enabled) return child;
    final hidden = MediaQuery.viewInsetsOf(context).bottom > 0;
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(end: hidden ? 0.0 : 1.0),
      duration: AppMotion.of(context, AppMotion.fast),
      curve: Curves.easeOutCubic,
      builder: (context, shown, child) => ClipRect(
        child: Align(
          alignment: Alignment.topCenter,
          heightFactor: shown,
          child: IgnorePointer(
            ignoring: shown < 1,
            child: Opacity(opacity: shown, child: child),
          ),
        ),
      ),
      child: child,
    );
  }
}

/// Horizontally swipeable container for the tab navigators. Pages are the
/// *visible* tabs only; swiping calls `goBranch`, and external tab changes
/// (bottom bar, back) animate the pager. Navigators are kept alive so each
/// tab keeps its scroll/state.
class TripTabPager extends ConsumerStatefulWidget {
  const TripTabPager({required this.tripId, required this.navigationShell, required this.branches, super.key});

  final String tripId;
  final StatefulNavigationShell navigationShell;
  final List<Widget> branches;

  @override
  ConsumerState<TripTabPager> createState() => _TripTabPagerState();
}

class _TripTabPagerState extends ConsumerState<TripTabPager> {
  PageController? _controller;
  bool _programmatic = false;
  double _opacity = 1;
  static const _fadeOut = Duration(milliseconds: 90);

  List<TripNavTab> get _tabs => ref.read(visibleTabsProvider(widget.tripId));

  int get _page {
    final i = _tabs.indexOf(TripNavTab.values[widget.navigationShell.currentIndex]);
    return i < 0 ? 0 : i;
  }

  @override
  void initState() {
    super.initState();
    _controller = PageController(initialPage: _page);
  }

  @override
  void didUpdateWidget(TripTabPager old) {
    super.didUpdateWidget(old);
    final c = _controller;
    if (c == null || !c.hasClients) return;
    final target = _page;
    final from = (c.page ?? target.toDouble()).round();
    if (from != target) {
      _programmatic = true;
      // Jumping past a tab fades instead of sweeping through the tabs in between (flag `enableNavPolish`).
      if ((target - from).abs() > 1 && ref.read(compassFlagProvider((navPolishFlag, widget.tripId)))) {
        unawaited(_crossfadeTo(c, target));
        return;
      }
      c
          .animateToPage(target, duration: AppMotion.base, curve: Curves.easeOutCubic)
          .whenComplete(() => _programmatic = false);
    }
  }

  Future<void> _crossfadeTo(PageController c, int target) async {
    final reduce = MediaQuery.disableAnimationsOf(context);
    if (!reduce) {
      setState(() => _opacity = 0);
      await Future<void>.delayed(_fadeOut);
    }
    if (!mounted) return;
    if (c.hasClients) c.jumpToPage(target);
    setState(() => _opacity = 1);
    _programmatic = false;
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tabs = ref.watch(visibleTabsProvider(widget.tripId));
    // The tab list can change under us (flags finish loading, Compass nav is switched): keep the page on the
    // tab the router is showing instead of the same page number of the new list.
    ref.listen(visibleTabsProvider(widget.tripId), (_, _) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final c = _controller;
        if (mounted && c != null && c.hasClients && (c.page ?? 0).round() != _page) c.jumpToPage(_page);
      });
    });
    return AnimatedOpacity(
      opacity: _opacity,
      duration: _opacity == 0 ? _fadeOut : const Duration(milliseconds: 160),
      child: PageView(
        controller: _controller,
        onPageChanged: (page) {
          if (_programmatic || page >= tabs.length) return;
          final branch = tabs[page].index;
          if (branch != widget.navigationShell.currentIndex) {
            unawaited(AppHaptics.selection());
            widget.navigationShell.goBranch(branch);
          }
        },
        children: [
          for (final (i, t) in tabs.indexed)
            _KeepAlive(
              controller: _controller!,
              index: i,
              child: TabErrorBoundary(child: widget.branches[t.index]),
            ),
        ],
      ),
    );
  }
}

/// Keeps a visited tab alive, and pauses it while it is off screen: with [TickerMode] off, Riverpod holds back its
/// provider updates and animations stop, so a sync cannot rebuild tabs nobody is looking at. It catches up as soon
/// as any part of it shows again.
class _KeepAlive extends StatefulWidget {
  const _KeepAlive({required this.controller, required this.index, required this.child});
  final PageController controller;
  final int index;
  final Widget child;

  @override
  State<_KeepAlive> createState() => _KeepAliveState();
}

class _KeepAliveState extends State<_KeepAlive> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  bool get _onScreen {
    final c = widget.controller;
    final page = c.hasClients && c.position.haveDimensions ? c.page! : c.initialPage.toDouble();
    return (page - widget.index).abs() < 0.999;
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return AnimatedBuilder(
      animation: widget.controller,
      child: widget.child,
      builder: (context, child) => TickerMode(enabled: _onScreen, child: child!),
    );
  }
}

/// Stand-in kept for a tab that has no screen yet. Trip tabs no longer use it.
class TripTabPlaceholder extends StatelessWidget {
  const TripTabPlaceholder({required this.tab, super.key});
  final TripNavTab tab;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    return Center(
      key: Key('tab-${tab.name}'),
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(tripTabIcon(tab), size: 40, color: tokens.primaryAccent),
            const SizedBox(height: 16),
            Text(
              tripTabLabel(context, tab),
              style: TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: tokens.textPrimary),
            ),
          ],
        ),
      ),
    );
  }
}

/// Slim strip under the top bar on every tab: status and dates (flag `enableTripHeaderStrip`). With
/// `enableTripCoverHeader` it becomes a cover photo band, and `enableSyncLine` adds a saved / syncing line.
class _TripStrip extends ConsumerWidget {
  const _TripStrip({required this.tripId, required this.tab});
  final String tripId;

  /// The tab the traveller is on; switching trips keeps it.
  final String tab;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // With header actions on, the meta line sits under the trip name and this strip is not shown.
    final actionsOn = ref.watch(flagProvider(('enableTripHeaderActions', tripId))).value ?? true;
    final on = !actionsOn && (ref.watch(flagProvider(('enableTripHeaderStrip', tripId))).value ?? false);
    final trip = ref.watch(tripProvider(tripId)).value;
    if (!on || trip == null) return const SizedBox.shrink();
    final t = context.tokens;
    final status = tripStatus(trip.startDate, trip.endDate, ref.read(nowProvider)());
    final headline = tripHeadline(context, status);
    final dates = trip.startDate.isEmpty ? '' : formatDateRange(trip.startDate, trip.endDate);
    final coverOn = ref.watch(flagProvider(('enableTripCoverHeader', tripId))).value ?? true;
    final cover = coverOn ? ref.watch(tripCoverProvider(tripCoverKey(trip))).value : null;
    final syncOn = ref.watch(flagProvider(('enableSyncLine', tripId))).value ?? true;
    final accent = ref.watch(tripAccentProvider(tripId)).value;
    final hasCover = cover != null && cover.isNotEmpty;

    final row = Row(
      children: [
        // Status and dates take whatever room the trailing controls leave; dates shorten first.
        Expanded(
          child: Row(
            children: [
              if (headline.isNotEmpty) ...[
                Flexible(flex: 2, child: TripStatusPill(headline, color: accent)),
                const SizedBox(width: 10),
              ],
              if (dates.isNotEmpty)
                Flexible(
                  child: Text(
                    dates,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: hasCover ? Colors.white : t.textSecondary,
                    ),
                  ),
                ),
            ],
          ),
        ),
        if (syncOn) Flexible(child: _SyncLine(onDark: hasCover)),
      ],
    );
    if (!hasCover) {
      return Padding(key: const Key('trip-strip'), padding: const EdgeInsets.fromLTRB(16, 0, 16, 8), child: row);
    }
    return Padding(
      key: const Key('trip-strip'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(t.radiusMd),
        child: SizedBox(
          height: 92,
          child: Stack(
            fit: StackFit.expand,
            children: [
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(colors: [context.tokens.heroMid, context.tokens.heroEnd]),
                ),
              ),
              AppMotion.hero(
                context: context,
                tag: 'trip-photo-$tripId',
                child: Image(
                  image: cachedPhotoSized(context, cover, logicalWidth: MediaQuery.sizeOf(context).width),
                  key: const Key('trip-cover'),
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) => const SizedBox.shrink(),
                ),
              ),
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Colors.black.withValues(alpha: 0.15), Colors.black.withValues(alpha: 0.7)],
                  ),
                ),
              ),
              Positioned(left: 12, right: 12, bottom: 10, child: row),
            ],
          ),
        ),
      ),
    );
  }
}

/// "All saved" / "Syncing 3 changes" / "Offline - 2 waiting" / "Sync issue - Retry": local-first trust at a glance.
class _SyncLine extends ConsumerWidget {
  const _SyncLine({required this.onDark});
  final bool onDark;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final t = context.tokens;
    final online = ref.watch(isOnlineProvider).value ?? true;
    final status = ref.watch(syncStatusProvider).value ?? const SyncStatus();
    final w = syncWording(l10n, online: online, status: status);
    final (String text, IconData icon) = (w.text, w.icon);
    final Color color = switch (w.tone) {
      SyncTone.problem => onDark ? Colors.white : t.colorDanger,
      SyncTone.busy => onDark ? Colors.white : t.textSecondary,
      SyncTone.calm => onDark ? Colors.white70 : t.textMuted,
    };
    final line = Row(
      key: const Key('sync-line'),
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: color),
        const SizedBox(width: 4),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: color),
          ),
        ),
      ],
    );
    if (status.issues == 0) return line;
    return InkWell(
      key: const Key('sync-line-retry'),
      onTap: () => showSyncReviewSheet(context),
      child: Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: line),
    );
  }
}
