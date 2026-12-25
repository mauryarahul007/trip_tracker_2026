// Frame timings for the main screens, on a real phone, with made-up data kept in memory.
// Run (profile mode, dev flavor; staging env is not on this machine):
//   flutter drive --profile --flavor dev --dart-define-from-file=env/dev.json \
//     --driver=test_driver/integration_test.dart --target=integration_test/perf_test.dart
// Optional: --dart-define=PERF_EXPENSES=500 --dart-define=PERF_FLAGS_OFF=enableMotionPolish,enableSmoothUi
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:trip_tracker/app/deep_link_listener.dart';
import 'package:trip_tracker/core/env/app_env.dart';
import 'package:trip_tracker/core/flags/compass_flags.dart' show legacyNavAllowedProvider;
import 'package:trip_tracker/core/network/connectivity_provider.dart';
import 'package:trip_tracker/data/realtime/realtime_manager.dart';
import 'package:trip_tracker/data/realtime/realtime_source.dart';
import 'package:trip_tracker/data/supabase/supabase_gateway.dart';
import 'package:trip_tracker/data/sync/outbox_store.dart';
import 'package:trip_tracker/data/sync/trip_pull_sync.dart';
import 'package:trip_tracker/core/platform/external_launcher.dart';
import 'package:trip_tracker/core/platform/share_service.dart';
import 'package:trip_tracker/features/expenses/application/money_providers.dart';
import 'package:trip_tracker/features/expenses/presentation/trip_tools_sheet.dart';
import 'package:trip_tracker/features/trips/application/join_controller.dart';
import 'package:trip_tracker/core/storage/prefs.dart';
import 'package:trip_tracker/data/auth/biometric_service.dart';
import 'package:trip_tracker/data/auth/social_auth.dart';
import 'package:trip_tracker/data/local/app_database.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/domain/repositories/repositories.dart';
import 'package:trip_tracker/features/auth/application/onboarding_state.dart';
import 'package:trip_tracker/core/platform/local_notifications_gateway.dart';
import 'package:trip_tracker/core/platform/push_gateway.dart';
import 'package:trip_tracker/core/settings/app_settings.dart';
import 'package:trip_tracker/core/version/version_gate.dart';
import 'package:trip_tracker/features/admin/application/admin_providers.dart';
import 'package:trip_tracker/features/auth/presentation/boarding_login_widgets.dart';
import 'package:trip_tracker/features/travel/places/weather_service.dart';
import 'package:trip_tracker/features/expenses/application/expenses_providers.dart';
import 'package:trip_tracker/features/trips/application/trips_providers.dart';
import 'package:trip_tracker/features/feedback/application/feedback_providers.dart';
import 'package:trip_tracker/features/notifications/application/notification_prefs_providers.dart';
import 'package:trip_tracker/main.dart';

import '../test/support/fakes.dart';

import 'package:integration_test/integration_test.dart';
import 'package:trip_tracker/features/trip_details/application/trip_nav.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/domain/logic/expense_form_logic.dart';

const _count = int.fromEnvironment('PERF_EXPENSES', defaultValue: 300);
const _off = String.fromEnvironment('PERF_FLAGS_OFF');

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  binding.framePolicy = LiveTestWidgetsFlutterBindingFramePolicy.fullyLive; // frames come from the screen

  testWidgets('frame timings', (tester) async {
    // Drive skips main(), so the gateway is never started. The seed stays in memory: requestSync is a no-op.
    final env = AppEnv.load();
    if (env.hasBackend) {
      await AppSupabaseGateway.initialize(env);
    }
    const user = AuthUser(id: 'u1', email: 'a@b.c', provider: 'email');
    SharedPreferences.setMockInitialValues({onboardedKey(user.id): true, 'tour.done': true});
    final prefs = await SharedPreferences.getInstance();
    final db = AppDatabase.memory();
    final auth = FakeAuthRepository(user: user);
    final social = FakeSocialAuth(hasApple: false);
    final biometric = FakeBiometric();
    final flags = FakeFlags(const {}, {..._off.split(',').where((f) => f.isNotEmpty)});
    final join = FakeJoinRepository();
    final share = FakeShareRepository();
    final shareService = FakeShareService();
    final links = FakeDeepLinks();
    final push = FakePushGateway();
    final local = FakeLocalNotifications();
    final feedback = FakeFeedback();
    final admin = FakeAdmin();
    final notifPrefs = FakeNotificationPrefs();

    await tester.pumpWidget(
      ProviderScope(
        retry: (_, _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          appDatabaseProvider.overrideWithValue(db),
          isOnlineProvider.overrideWith((ref) => Stream.value(true)),
          authRepositoryProvider.overrideWithValue(auth),
          socialAuthProvider.overrideWithValue(social),
          biometricServiceProvider.overrideWithValue(biometric),
          flagsRepositoryProvider.overrideWithValue(flags),
          joinRepositoryProvider.overrideWithValue(join),
          shareRepositoryProvider.overrideWithValue(share),
          shareServiceProvider.overrideWithValue(shareService),
          rateFetchProvider.overrideWithValue(() async => null),
          externalLauncherProvider.overrideWithValue((u) async => false),
          textFilePickerProvider.overrideWithValue(({required extensions}) async => null),
          deepLinkSourceProvider.overrideWithValue(links),
          afterJoinSyncProvider.overrideWithValue((tripId) async {}),
          pushGatewayProvider.overrideWithValue(push),
          localNotificationsGatewayProvider.overrideWithValue(local),
          feedbackRepositoryProvider.overrideWithValue(feedback),
          adminRepositoryProvider.overrideWithValue(admin),
          isSuperadminProvider.overrideWith((ref) async => false),
          boardingLoginProvider.overrideWithValue(false),
          weatherServiceProvider.overrideWithValue(FakeWeather()),
          tripCoverResolverProvider.overrideWithValue((destination) async => null), // no network in tests
          notificationPrefsRepositoryProvider.overrideWithValue(notifPrefs),
          requestSyncProvider.overrideWithValue(() {}),
          // Fake user + real backend: keep pull/realtime local so opening a trip does not hit unauthenticated RPCs.
          tripPullSyncProvider.overrideWith((ref) => _LocalPull(db, OutboxStore(db), _EmptyReader())),
          realtimeManagerProvider.overrideWith((ref) {
            final pull = ref.watch(tripPullSyncProvider);
            final m = RealtimeManager(
              source: _SilentRealtime(),
              db: db,
              onResync: (tripId) async {
                await pull.syncTrip(tripId);
              },
            );
            ref.onDispose(m.dispose);
            return m;
          }),
          appVersionProvider.overrideWith((ref) async => const AppVersionInfo('3.45.0', '1')),
          gatePlatformProvider.overrideWithValue('android'),
          // Most widget tests still drive the legacy and Compass docks; the shipped app ignores those flags.
          legacyNavAllowedProvider.overrideWithValue(false),
        ],
        child: const TripTrackerApp(),
      ),
    );

    Future<void> wait([int ms = 600]) async {
      await Future<void>.delayed(Duration(milliseconds: ms));
      await tester.pump();
    }

    await wait(2000);
    final c = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
    final trips = c.read(tripRepositoryProvider);
    Future<String> trip(String name) => trips.createTrip(
      name: name,
      startDate: '2026-10-01',
      endDate: '2026-10-09',
      baseCurrency: 'INR',
      ownerId: user.id,
      creatorName: 'Asha',
    );
    final id = await trip('Goa Weekend');
    for (var i = 0; i < 8; i++) {
      await trip('Trip ${i + 2}');
    }
    final me = (await db.select(db.membersTable).get()).firstWhere((m) => m.tripId == id).id;
    final members = [me];
    for (final n in ['Ben', 'Cara', 'Dev', 'Esha', 'Farid']) {
      members.add(await c.read(memberRepositoryProvider).addMember(id, n));
    }
    const categories = ['cat-food', 'cat-misc'];
    for (var i = 0; i < _count; i++) {
      await c
          .read(expenseRepositoryProvider)
          .submit(
            ExpenseSubmission(
              title: 'Expense $i',
              amount: 100 + (i % 37) * 13,
              currency: 'INR',
              category: categories[i % categories.length],
              date: '2026-10-0${1 + i % 9}',
              paidBy: members[i % members.length],
              splitMode: 'equal',
              splitMemberIds: members,
            ),
            tripId: id,
            userId: user.id,
          );
    }
    await wait(3000);

    final router = c.read(routerProvider);
    final size = tester.view.physicalSize / tester.view.devicePixelRatio;
    final middle = Offset(size.width / 2, size.height * 0.55);

    Future<void> scroll() async {
      for (final dy in [-500.0, -500.0, -500.0, -500.0, 500.0, 500.0, 500.0, 500.0]) {
        await tester.flingFrom(middle, Offset(0, dy), 2500);
        await wait(700);
      }
    }

    final results = <String, Map<String, num>>{};
    Future<void> measure(String key, Future<void> Function() action) async {
      await wait(1000);
      final frames = <FrameTiming>[];
      void record(List<FrameTiming> t) => frames.addAll(t);
      SchedulerBinding.instance.addTimingsCallback(record);
      await action();
      await wait(1200); // timings arrive in batches, about once a second
      SchedulerBinding.instance.removeTimingsCallback(record);
      double ms(Duration d) => d.inMicroseconds / 1000;
      List<double> sorted(Duration Function(FrameTiming) f) => [for (final t in frames) ms(f(t))]..sort();
      final build = sorted((t) => t.buildDuration), raster = sorted((t) => t.rasterDuration);
      double p90(List<double> v) => v.isEmpty ? 0 : v[(v.length * 0.9).floor().clamp(0, v.length - 1)];
      int over(List<double> v, double limit) => v.where((x) => x > limit).length;
      results[key] = {
        'frames': frames.length,
        'build_p90': p90(build),
        'build_worst': build.isEmpty ? 0 : build.last,
        'raster_p90': p90(raster),
        'raster_worst': raster.isEmpty ? 0 : raster.last,
        'over8': frames.where((t) => ms(t.buildDuration) > 8.3 || ms(t.rasterDuration) > 8.3).length,
        'build_over8': over(build, 8.3),
        'raster_over8': over(raster, 8.3),
        'over100': frames.where((t) => ms(t.totalSpan) > 100).length,
      };
      debugPrint('PERF $key ${jsonEncode(results[key])}');
    }

    await measure('open_trips_list', () async {
      router.go('/');
      await wait(1500);
    });
    await measure('scroll_trips_list', scroll);
    await measure('open_trip_home', () async {
      router.go('/trip/$id');
      await wait(2500);
    });
    final tabs = c.read(visibleTabsProvider(id));
    debugPrint('PERF tabs ${tabs.map((t) => t.name).toList()}');
    for (final tab in tabs) {
      await measure('open_tab_${tab.name}', () async {
        router.go('/trip/$id/${tab.name}');
        await wait(1500);
      });
      await measure('scroll_tab_${tab.name}', scroll);
    }
    await measure('switch_tabs_again', () async {
      for (var round = 0; round < 3; round++) {
        for (final tab in tabs) {
          router.go('/trip/$id/${tab.name}');
          await wait(700);
        }
      }
    });
    for (final page in ['members', 'insights', 'categories', 'settings']) {
      await measure('open_$page', () async {
        router.go('/trip/$id/$page');
        await wait(1500);
      });
    }
    await measure('open_add_expense', () async {
      router.go('/trip/$id/expenses/new');
      await wait(2000);
    });
    await measure('open_trips_home_again', () async {
      router.go('/');
      await wait(1500);
    });
    binding.reportData = results;
    router.go('/');
    await wait();
    await tester.pumpWidget(const SizedBox());
  }, timeout: const Timeout(Duration(minutes: 20)));
}

class _EmptyReader extends TripRemoteReader {
  @override
  Future<List<String>> myTripIds() async => const [];

  @override
  Future<Map<String, dynamic>> tripChanges(String tripId, DateTime? since) async => {
    'server_time': DateTime.now().toUtc().toIso8601String(),
  };
}

class _LocalPull extends TripPullSync {
  _LocalPull(AppDatabase db, OutboxStore outbox, TripRemoteReader reader) : super(db, outbox, reader);

  @override
  Future<Map<String, PullResult>> syncAll() async => {};

  @override
  Future<PullResult> syncTrip(String tripId, {bool extras = true}) async => const PullResult([]);

  @override
  Future<void> syncTripExtras(String tripId) async {}
}

class _SilentRealtime implements RealtimeSource {
  @override
  RealtimeHandle open(ChannelSpec spec, void Function(RealtimeEvent) onEvent, void Function(ChannelStatus) onStatus) =>
      _SilentHandle();
}

class _SilentHandle implements RealtimeHandle {
  @override
  Future<void> close() async {}
}
