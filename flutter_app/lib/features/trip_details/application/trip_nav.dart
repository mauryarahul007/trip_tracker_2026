import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/flags/compass_flags.dart';
import '../../../data/providers.dart';
import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/logic/global_search.dart';
import '../../../domain/models/trip.dart';
import '../../notifications/application/activity_focus.dart';
import '../domain/trip_tabs.dart';

/// The trip being viewed, live from local storage (null once deleted).
final tripProvider = StreamProvider.family<Trip?, String>((ref, id) => ref.watch(tripRepositoryProvider).watchTrip(id));

/// Bottom-nav pages for a trip. One navigation ships: the Calm Passport dock (Balances, Spend, Activity, Chat, Hub)
/// with Plans and People as extra pages opened from the Hub. The old Compass dock and the chat-first legacy bar are retired in the app,
/// so `enableCompassNav`, `enableCalmPassportUi` and `enableChatFirstNav` no longer change it. Notes, passes and chat
/// flags (per-trip overrides apply) still decide whether Plans and Chat appear.
final visibleTabsProvider = Provider.family<List<TripNavTab>, String>((ref, tripId) {
  // While flags load, use the registry defaults so the tab bar never flickers.
  bool flag(String key) => ref.watch(flagProvider((key, tripId))).value ?? (defaultFeatureFlags[key] ?? false);
  if (ref.watch(legacyNavAllowedProvider) && !ref.watch(compassFlagProvider((calmPassportFlag, tripId)))) {
    return _legacyTabs(ref, tripId, flag);
  }
  if (ref.watch(compassFlagProvider((horizonUiFlag, tripId)))) {
    return horizonPagerTabs(
      chatEnabled: flag('enableTripChat'),
      showNotesTab: flag('enableNotesAndChecklist') || flag('enableTravelPasses'),
    );
  }
  return calmPagerTabs(
    chatEnabled: flag('enableTripChat'),
    showNotesTab: flag('enableNotesAndChecklist') || flag('enableTravelPasses'),
  );
});

/// Tabs in the trip's bottom dock: the Calm Passport five (Chat drops out when trip chat is off).
final dockTabsProvider = Provider.family<List<TripNavTab>, String>((ref, tripId) {
  bool flag(String key) => ref.watch(flagProvider((key, tripId))).value ?? (defaultFeatureFlags[key] ?? false);
  if (ref.watch(legacyNavAllowedProvider) && !ref.watch(compassFlagProvider((calmPassportFlag, tripId)))) {
    if (!ref.watch(compassFlagProvider((compassNavFlag, tripId)))) return ref.watch(visibleTabsProvider(tripId));
    return compassDockTabs();
  }
  if (ref.watch(compassFlagProvider((horizonUiFlag, tripId)))) {
    return horizonDockTabs(
      chatEnabled: flag('enableTripChat'),
      showNotesTab: flag('enableNotesAndChecklist') || flag('enableTravelPasses'),
    );
  }
  return calmDockTabs(chatEnabled: flag('enableTripChat'));
});

/// The retired Compass and legacy tab sets, reachable only with [legacyNavAllowedProvider] (older tests).
List<TripNavTab> _legacyTabs(Ref ref, String tripId, bool Function(String) flag) {
  if (ref.watch(compassFlagProvider((compassNavFlag, tripId)))) {
    return compassPagerTabs(
      chatEnabled: flag('enableTripChat'),
      // Chat lives inside Notes, so a trip with chat on keeps the Notes page even when notes and passes are off.
      showNotesTab: flag('enableNotesAndChecklist') || flag('enableTravelPasses') || flag('enableTripChat'),
    );
  }
  final chatFirst = flag('enableChatFirstNav');
  return visibleTripTabs(
    isChatFirstNav: chatFirst,
    showNotesTab: showNotesNavTab(
      isNotesEnabled: flag('enableNotesAndChecklist'),
      isPassesEnabled: flag('enableTravelPasses'),
      isTripChatEnabled: flag('enableTripChat'),
      isChatFirstNav: chatFirst,
    ),
  );
}

/// Opens a global-search hit (`enableSearchDeepLink`): `go` into the trip tab it names (Spend, Chat, Notes) and ask
/// that tab to bring the matched row into view; a trip-only hit opens the trip's default tab. The focus slot is the
/// one Activity taps use, and the destination tab reads it once and clears it.
void openSearchHit(BuildContext context, WidgetRef ref, SearchHit hit) {
  final t = searchHitTarget(hit);
  final kind = t.focusKind, id = t.focusId;
  ref.read(activityFocusProvider.notifier).set(kind != null && id != null ? (kind: kind, id: id) : null);
  context.go(t.path);
}

/// Fires each time a trip shell is torn down (the trip page was left).
final tripShellClosed = StreamController<void>.broadcast();

/// Opens [tripId] from inside another trip. go_router keeps one shell state per route (a GlobalKey), and a plain
/// `go` to another trip's URL reuses it: only the page you are on changes while every other tab keeps the old
/// trip's pages. So leave the trip first, wait until its shell is really gone, then open the new trip: every tab,
/// filter and number belongs to the new trip. [tab] defaults to the trip's first page (Balances under Compass).
void openTripFresh(BuildContext context, String tripId, {String? tab, String? name}) {
  final router = GoRouter.of(context);
  final target = tab == null ? '/trip/$tripId' : '/trip/$tripId/$tab';
  // A cover over the app hides the home screen that shows for a moment while the old trip closes.
  final overlay = Overlay.maybeOf(context, rootOverlay: true);
  final theme = Theme.of(context);
  OverlayEntry? cover;
  if (overlay != null) {
    cover = OverlayEntry(
      builder: (_) => Material(
        key: const Key('trip-switch-cover'),
        color: theme.scaffoldBackgroundColor,
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 3)),
              const SizedBox(height: 16),
              Text(name == null ? 'Switching trip…' : 'Switching to $name…', style: theme.textTheme.titleMedium),
            ],
          ),
        ),
      ),
    );
    overlay.insert(cover);
  }
  void dropCover() {
    final c = cover;
    cover = null;
    c?.remove();
  }

  StreamSubscription<void>? sub;
  Timer? fallback;
  void open() {
    if (sub == null) return;
    unawaited(sub!.cancel());
    sub = null;
    fallback?.cancel();
    router.go(target);
    Timer(const Duration(milliseconds: 450), dropCover);
  }

  sub = tripShellClosed.stream.listen((_) => open());
  fallback = Timer(const Duration(milliseconds: 1500), open); // if no shell was open, nothing to wait for
  router.go('/');
}

/// Whether the route map is open above the trip pages (toggled from the Trip hub or the trip menu).
class TripMapOpen extends Notifier<bool> {
  TripMapOpen(this.tripId);
  final String tripId;
  @override
  bool build() => false;
  void toggle() => state = !state;
}

final tripMapOpenProvider = NotifierProvider.family<TripMapOpen, bool, String>(TripMapOpen.new);

/// Horizon trip Home: jump between the glance tiles and the Spend settlements block.
enum TripHomeJump { none, settlements, top }

class TripHomeJumpCtl extends Notifier<TripHomeJump> {
  TripHomeJumpCtl(this.tripId);
  final String tripId;
  @override
  TripHomeJump build() => TripHomeJump.none;
  void settlements() => state = TripHomeJump.settlements;
  void top() => state = TripHomeJump.top;
  void clear() => state = TripHomeJump.none;
}

final tripHomeJumpProvider = NotifierProvider.family<TripHomeJumpCtl, TripHomeJump, String>(TripHomeJumpCtl.new);
