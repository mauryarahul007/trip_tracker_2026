import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';

import '../../support/pump_app.dart';
import '../../support/seed.dart';

void main() {
  Finder key(String k) => find.byKey(Key(k));

  Future<Seed> open(WidgetTester tester, String path, {Set<String> off = const {}}) async {
    await pumpApp(tester, user: asha, legacyNav: true, flagsOff: off);
    final s = await seedTrip(tester);
    containerOf(tester).read(routerProvider).go(path.replaceAll(':id', s.tripId));
    await settle(tester, rounds: 12);
    return s;
  }

  Future<void> tab(WidgetTester tester, int i) async {
    await tester.tap(key('settings-tab-$i'));
    await settle(tester, rounds: 4);
  }

  testApp('Me splits into App, This trip and Account', (tester) async {
    await open(tester, '/settings');
    expect(key('settings-page-display'), findsOneWidget);
    expect(key('settings-signout'), findsNothing);
    await tab(tester, 1);
    expect(key('settings-trip-settings'), findsOneWidget);
    expect(key('settings-close-trip'), findsNothing);
    expect(key('settings-geotag'), findsNothing);
    await tab(tester, 2);
    expect(key('settings-signout'), findsOneWidget);
    expect(key('settings-delete'), findsOneWidget);
  });

  testApp('search still finds a setting that is inside a page', (tester) async {
    await open(tester, '/settings');
    expect(key('settings-search'), findsNothing);
    await tester.tap(key('settings-search-toggle'));
    await settle(tester, rounds: 4);
    await tester.enterText(key('settings-search'), 'haptics');
    await settle(tester, rounds: 4);
    expect(key('settings-haptics'), findsOneWidget);
  });

  testApp('Trip settings splits into Money, For you and Manage', (tester) async {
    await open(tester, '/trip/:id/settings');
    expect(key('trip-categories'), findsOneWidget);
    expect(key('trip-mute'), findsNothing);
    await tab(tester, 1);
    expect(key('trip-mute'), findsOneWidget);
    await tab(tester, 2);
    expect(key('trip-close'), findsOneWidget);
    expect(key('trip-recycle'), findsOneWidget);
    expect(key('trip-delete'), findsOneWidget);
  });

  testApp('flag off: one long list, no tabs', (tester) async {
    await open(tester, '/settings', off: {'enableTabbedSettings'});
    expect(key('settings-tab-0'), findsNothing);
    expect(key('settings-search'), findsOneWidget);
  });
}
