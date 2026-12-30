import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/shared/widgets/app_avatar.dart';

import '../../support/pump_app.dart';
import '../../support/seed.dart';

Finder key(String k) => find.byKey(Key(k));

Future<void> home(WidgetTester tester) async {
  GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/');
  await settle(tester, rounds: 12);
}

String ymd(DateTime d) => d.toIso8601String().substring(0, 10);

Future<String> tripOn(WidgetTester tester, String name, int startOffset, int endOffset) {
  final now = DateTime.now();
  return real(
    tester,
    () => containerOf(tester)
        .read(tripRepositoryProvider)
        .createTrip(
          name: name,
          startDate: ymd(now.add(Duration(days: startOffset))),
          endDate: ymd(now.add(Duration(days: endOffset))),
          baseCurrency: 'INR',
          ownerId: 'u1',
          creatorName: 'Asha',
        ),
  );
}

void main() {
  group('Horizon home is the only Trips view (flag enableHorizonUi)', () {
    testApp('greeting, search and bell; no card stack, layout, view or filter chips', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      await seedTrip(tester);
      await home(tester);
      expect(key('horizon-home'), findsOneWidget);
      expect(key('horizon-greeting'), findsOneWidget);
      expect(key('trips-search-toggle'), findsOneWidget);
      expect(key('action-notifications'), findsOneWidget);
      expect(key('trip-stack'), findsNothing);
      expect(key('trips-view-toggle'), findsNothing);
      expect(key('trips-layout-toggle'), findsNothing);
      expect(key('trips-view-menu'), findsNothing);
      expect(key('trip-filters'), findsNothing);
    });

    testApp('who-owes tiles replace the balance hero; unpaid past trips sit in Still open', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await home(tester);
      expect(key('horizon-hero-amount'), findsNothing);
      expect(key('horizon-who-owes'), findsOneWidget);
      expect(find.text('Still open'), findsOneWidget);
      expect(find.text('Ben'), findsWidgets);
      expect(find.text('Cara'), findsWidgets);
    });

    testApp('dark mode: Remind all is readable, and people keep their avatar colour', (tester) async {
      tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
      addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await home(tester);
      final label = find.descendant(of: key('horizon-remind-all'), matching: find.byType(Text));
      final ink = tester.widget<Text>(label).style!.color!.computeLuminance();
      final page = Theme.of(tester.element(label)).scaffoldBackgroundColor.computeLuminance();
      expect((ink + 0.05) / (page + 0.05), greaterThan(4.5));
      expect(find.descendant(of: key('horizon-who-owes'), matching: find.byType(AppAvatar)), findsNWidgets(2));
    });

    testApp('live trip hero, Coming up, and folded settled past', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final now = await tripOn(tester, 'Now Trip', -1, 3);
      final later = await tripOn(tester, 'Later Trip', 10, 14);
      final old = await tripOn(tester, 'Old Trip', -30, -25);
      await home(tester);
      expect(key('horizon-live-trip'), findsOneWidget);
      expect(find.textContaining('Live · Day 2/5'), findsOneWidget);
      expect(tester.widget<Text>(key('horizon-live-spent')).data, '₹ 0.00');
      expect(find.text('Coming up'), findsOneWidget);
      expect(find.textContaining('Past trips'), findsOneWidget);
      expect(key('trip-row-$now'), findsOneWidget);
      expect(key('trip-row-$later'), findsOneWidget);
      expect(key('horizon-past-folded'), findsOneWidget);
      expect(key('trip-row-$old'), findsNothing);
    });

    testApp('See all shows every live trip', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final a = await tripOn(tester, 'Live A', -1, 3);
      final b = await tripOn(tester, 'Live B', -2, 2);
      await home(tester);
      expect(key('horizon-live-trip'), findsOneWidget);
      await tester.tap(key('section-action-Live now'));
      await settle(tester, rounds: 4);
      expect(key('horizon-live-trip'), findsNWidgets(2));
      expect(key('trip-row-$a'), findsOneWidget);
      expect(key('trip-row-$b'), findsOneWidget);
    });

    testApp('no trips: Where to first? with Start a trip and Join with code', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      await home(tester);
      expect(key('horizon-empty'), findsOneWidget);
      expect(find.text('Where to first?'), findsOneWidget);
      expect(key('horizon-empty-start'), findsOneWidget);
      expect(key('horizon-empty-join'), findsOneWidget);
      expect(find.text('Your trips'), findsOneWidget);
    });

    testApp('flag off keeps the Calm list', (tester) async {
      await pumpApp(tester, user: asha);
      await seedTrip(tester);
      await home(tester);
      expect(key('horizon-home'), findsNothing);
      expect(key('trip-filters'), findsOneWidget);
    });
  });
}
