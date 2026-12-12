import 'package:drift/drift.dart' show driftRuntimeOptions;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:trip_tracker/app/deep_link_listener.dart';
import 'package:trip_tracker/core/flags/compass_flags.dart' show legacyNavAllowedProvider;
import 'package:trip_tracker/core/network/connectivity_provider.dart';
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

import 'fakes.dart';

const asha = AuthUser(id: 'u1', email: 'a@b.c', provider: 'email');

AppDatabase? _lastDb;

/// `testWidgets` + deterministic cleanup. Drift schedules timers when query
/// streams are cancelled; they must be flushed (tree disposed, DB closed on
/// the real event loop) before the framework's pending-timer check.
void testApp(String name, Future<void> Function(WidgetTester tester) body) {
  testWidgets(name, (tester) async {
    await body(tester);
    await tester.pumpWidget(const SizedBox());
    await settle(tester, rounds: 3);
    await tester.runAsync(() async => _lastDb?.close());
    _lastDb = null;
    await tester.pump(const Duration(milliseconds: 10));
  });
}

class TestApp {
  TestApp({
    required this.auth,
    required this.social,
    required this.biometric,
    required this.flags,
    required this.prefs,
    required this.db,
    required this.join,
    required this.share,
    required this.shareService,
    required this.links,
    required this.push,
    required this.local,
    required this.feedback,
    required this.admin,
    required this.notifPrefs,
  });
  final FakeAuthRepository auth;
  final FakeSocialAuth social;
  final FakeBiometric biometric;
  final FakeFlags flags;
  final SharedPreferences prefs;
  final AppDatabase db;
  final FakeJoinRepository join;
  final FakeShareRepository share;
  final FakeShareService shareService;
  final FakeDeepLinks links;
  final FakePushGateway push;
  final FakeLocalNotifications local;
  final FakeFeedback feedback;
  final FakeAdmin admin;
  final FakeNotificationPrefs notifPrefs;

  /// What the file picker returns (null = cancelled).
  String? pickedText;

  /// External URLs the app tried to open (store pages, policy links).
  final launched = <Uri>[];
  bool launchResult = false;
}

const _compassFlags = [
  'enableCompassNav',
  'enableCompassSpend',
  'enableCompassMoney',
  'enableCompassTripPages',
  'enableCompassMe',
  'enableCompassWeb',
  'enableCalmPassportUi', // Calm Passport look; its own tests opt in
  'enableTripGetStarted', // new-trip start card; tests of blank trips expect the older empty screens
  'enableDockedKeypad', // older form tests type into the amount field; the docked keypad has its own tests
  'enableHorizonUi', // Horizon redesign; the older tests assert the Calm layouts, Horizon tests opt in
  'enableCompactSummary', // folds Trip numbers and settle extras; the older Summary tests expect them open
  'enableItineraryPlanner', // opens Notes on the Itinerary pane; the older Notes tests start on the checklist
  'enableMealNudges', // time-of-day card on Spend; its own tests opt in with a fixed clock
  'enableJoinCodePreview', // trip card in the code sheet; its own tests opt in
  'enableRemindEveryone', // Remind everyone on the settle list; its own tests opt in
  'enableMemberWeights', // couples count as 2; its own tests opt in
  'enableMemberDelete', // delete a member; its own tests opt in
  'enableReminderStatus', // "Reminded 2d ago" on settle rows; its own tests opt in
  'enableNotificationTypePrefs', // per-type alert switches on Notification preferences; its own tests opt in
];

/// Boots the real app with every platform/backend seam faked.
Future<TestApp> pumpApp(
  WidgetTester tester, {
  AuthUser? user,
  bool onboarded = true,
  bool appleAvailable = false,
  bool signInsPaused = false,
  Set<String> flagsOn = const {},
  Set<String> flagsOff = const {},
  Map<String, Object> prefsExtra = const {},
  bool biometricPasses = true,
  bool online = true,
  List<Override> overrides = const [],
  Uri? launchLink,
  Future<String?> Function(String destination)? coverResolver,
  bool superadmin = false,
  bool boardingLogin = false,
  void Function(TestApp app)? setup,
  bool legacyNav = true,
}) async {
  tester.view.physicalSize = const Size(430, 1400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  SharedPreferences.setMockInitialValues({
    if (user != null && onboarded) onboardedKey(user.id): true,
    'tour.done': true, // the first-run tour has its own tests; elsewhere it would sit on top of the Trips list
    ...prefsExtra,
  });
  final prefs = await SharedPreferences.getInstance();
  final t = TestApp(
    auth: FakeAuthRepository(user: user, paused: signInsPaused),
    social: FakeSocialAuth(hasApple: appleAvailable),
    biometric: FakeBiometric()..passes = biometricPasses,
    // Summary focus folds Trip numbers away; the older tests read those numbers, so they start with it off.
    // The Compass redesign flags default ON in the registry; the older tests assert the previous layouts, so they
    // start with Compass off. Compass tests opt in with flagsOn.
    flags: FakeFlags(flagsOn, {
      ...flagsOff,
      if (!flagsOn.contains('enableSummaryFocus')) 'enableSummaryFocus',
      // Map peek opens trips at half height; older tests expect the sheet full, so peek tests opt in with flagsOn.
      if (!flagsOn.contains('enableMapPeekThenExpand')) 'enableMapPeekThenExpand',
      // Calm teal & calm desk default ON in the registry; legacy Horizon tests opt in explicitly via flagsOn.
      if (!flagsOn.contains('enableWebTealTheme')) 'enableWebTealTheme',
      if (!flagsOn.contains('enableWebCalmDesk')) 'enableWebCalmDesk',
      for (final k in _compassFlags)
        if (!flagsOn.contains(k)) k,
    }),
    prefs: prefs,
    db: AppDatabase.memory(),
    join: FakeJoinRepository(),
    share: FakeShareRepository(),
    shareService: FakeShareService(),
    links: FakeDeepLinks(launch: launchLink),
    push: FakePushGateway(),
    local: FakeLocalNotifications(),
    feedback: FakeFeedback(),
    admin: FakeAdmin(),
    notifPrefs: FakeNotificationPrefs(),
  );
  _lastDb = t.db;
  driftRuntimeOptions.dontWarnAboutMultipleDatabases = true; // one in-memory DB per test
  setup?.call(t);
  await tester.pumpWidget(
    ProviderScope(
      retry: (_, _) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        appDatabaseProvider.overrideWithValue(t.db),
        isOnlineProvider.overrideWith((ref) => Stream.value(online)),
        authRepositoryProvider.overrideWithValue(t.auth),
        socialAuthProvider.overrideWithValue(t.social),
        biometricServiceProvider.overrideWithValue(t.biometric),
        flagsRepositoryProvider.overrideWithValue(t.flags),
        joinRepositoryProvider.overrideWithValue(t.join),
        shareRepositoryProvider.overrideWithValue(t.share),
        shareServiceProvider.overrideWithValue(t.shareService),
        rateFetchProvider.overrideWithValue(() async => null),
        externalLauncherProvider.overrideWithValue((u) async {
          t.launched.add(u);
          return t.launchResult;
        }),
        textFilePickerProvider.overrideWithValue(({required extensions}) async => t.pickedText),
        deepLinkSourceProvider.overrideWithValue(t.links),
        afterJoinSyncProvider.overrideWithValue((tripId) async {}),
        pushGatewayProvider.overrideWithValue(t.push),
        localNotificationsGatewayProvider.overrideWithValue(t.local),
        feedbackRepositoryProvider.overrideWithValue(t.feedback),
        adminRepositoryProvider.overrideWithValue(t.admin),
        isSuperadminProvider.overrideWith((ref) async => superadmin),
        boardingLoginProvider.overrideWithValue(boardingLogin),
        weatherServiceProvider.overrideWithValue(FakeWeather()),
        tripCoverResolverProvider.overrideWithValue(
          coverResolver ?? (destination) async => null,
        ), // no network in tests
        notificationPrefsRepositoryProvider.overrideWithValue(t.notifPrefs),
        appVersionProvider.overrideWith((ref) async => const AppVersionInfo('3.45.0', '1')),
        gatePlatformProvider.overrideWithValue('android'),
        // Most widget tests still drive the legacy and Compass docks; the shipped app ignores those flags.
        legacyNavAllowedProvider.overrideWithValue(legacyNav),
        ...overrides,
      ],
      child: const TripTrackerApp(),
    ),
  );
  await settle(tester);
  return t;
}

/// Drift (sqlite) work runs outside FakeAsync, so plain pumpAndSettle never
/// sees stream emissions and loops on the skeleton animation. Interleave real
/// waits with pumps instead.
Future<void> settle(WidgetTester tester, {int rounds = 8}) async {
  for (var i = 0; i < rounds; i++) {
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 15)));
    await tester.pump(const Duration(milliseconds: 120));
  }
}

/// Runs a database-backed call on the real event loop.
Future<T> real<T>(WidgetTester tester, Future<T> Function() f) async {
  // A stuck DB call should fail loudly with a stack, not hang the whole run.
  final r = await tester.runAsync(() => f().timeout(const Duration(seconds: 15)));
  // Query streams created under the fake clock reload on write; let those
  // finish before the next call, or a following transaction would wait on a
  // reload that only advances when the test pumps.
  for (var i = 0; i < 3; i++) {
    await tester.pump();
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 2)));
  }
  return r as T;
}

Finder field(int i) => find.byType(TextField).at(i);
