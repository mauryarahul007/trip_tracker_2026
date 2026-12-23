import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:trip_tracker/core/platform/haptics.dart';
import 'package:trip_tracker/shared/widgets/bento_tile.dart';

import '../../support/pump_app.dart';
import '../../support/seed.dart';

Finder key(String k) => find.byKey(Key(k));

Future<void> goTo(WidgetTester tester, String path) async {
  await settle(tester);
  GoRouter.of(tester.element(find.byType(Scaffold).first)).go(path);
  await settle(tester, rounds: 14);
}

void main() {
  const compass = {'enableCompassNav', 'enableCompassSpend', 'enableCompassMoney'};

  group('TripHubScreen grouped trip page', () {
    testApp('renders grouped rows and no bento tiles', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: compass);
      final s = await seedTrip(tester);
      await goTo(tester, '/trip/${s.tripId}/ledger');

      await tester.tap(find.descendant(of: key('calm-dock'), matching: find.text('Trip')));
      await settle(tester, rounds: 14);

      expect(find.byType(BentoTile), findsNothing);
      expect(find.byType(BentoEntrance), findsNothing);
      expect(find.text('People'), findsWidgets);
      expect(find.text('This trip'), findsOneWidget);
      expect(find.text('You'), findsOneWidget);

      for (final k in [
        'hub-home',
        'hub-people',
        'hub-mute',
        'hub-invite',
        'hub-live',
        'hub-tools',
        'hub-settings',
        'hub-manage',
        'hub-edit',
        'hub-receipts',
        'hub-insights',
      ]) {
        await tester.ensureVisible(key(k));
        expect(key(k), findsOneWidget, reason: 'Key $k should be rendered');
      }
      expect(key('hub-map'), findsNothing);
      expect(key('hub-app-settings'), findsNothing);

      AppHaptics.level = HapticsLevel.all;
      await tester.ensureVisible(key('hub-mute'));
      await tester.tap(key('hub-mute'), warnIfMissed: false);
      await settle(tester, rounds: 4);
    });
  });
}
