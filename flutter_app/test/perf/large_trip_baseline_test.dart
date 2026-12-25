@Tags(['perf'])
@Timeout(Duration(minutes: 10))
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import '../support/pump_app.dart';
import '../support/seed.dart';

/// Prints how heavy the current Horizon screens are on a big trip.
/// Numbers go in docs/perf-baseline.md. Widget tests do not rasterise, so these are
/// build-cost proxies (widget and Text count, wall time); real frame timing needs `flutter run --profile`.
const _expenses = 500;
const _budgetMs = 60000; // generous: only fails if something is catastrophically slow
const _screens = ['ledger', 'itinerary', 'notes', 'chat', 'hub', 'activity', 'expenses/new'];

void main() {
  testApp('large trip: how heavy are the tabs', (tester) async {
    await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'}, legacyNav: false);
    await settle(tester);
    final s = await seedTrip(tester);

    final seeding = Stopwatch()..start();
    for (var i = 0; i < _expenses; i++) {
      await addExpense(
        tester,
        s,
        title: 'Expense $i',
        amount: 50.0 + i,
        date: '2026-10-0${1 + i % 9}',
        category: const ['cat-food', 'cat-transport', 'cat-stay'][i % 3],
      );
    }
    seeding.stop();
    // ignore: avoid_print
    print('PERF seed $_expenses expenses: ${seeding.elapsedMilliseconds} ms');

    GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/');
    await settle(tester, rounds: 8);
    final homeOpen = Stopwatch()..start();
    GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/');
    await settle(tester, rounds: 8);
    homeOpen.stop();
    // ignore: avoid_print
    print('PERF trips_home: open=${homeOpen.elapsedMilliseconds} ms widgets=${tester.allWidgets.length}');

    for (final tab in _screens) {
      GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/trip/${s.tripId}/chat');
      await settle(tester, rounds: 4);
      final sw = Stopwatch()..start();
      GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/trip/${s.tripId}/$tab');
      await settle(tester, rounds: 14);
      sw.stop();
      final built = tester.allWidgets.length;
      final texts = find.byType(Text).evaluate().length;
      final scrollers = find.byType(Scrollable);
      var flingMs = 0;
      if (scrollers.evaluate().isNotEmpty) {
        final fling = Stopwatch()..start();
        await tester.fling(scrollers.first, const Offset(0, -3000), 4000);
        await tester.pump(const Duration(milliseconds: 500));
        fling.stop();
        flingMs = fling.elapsedMilliseconds;
      }
      // ignore: avoid_print
      print(
        'PERF $tab: open=${sw.elapsedMilliseconds} ms widgets=$built texts=$texts fling=$flingMs ms',
      );
      expect(sw.elapsedMilliseconds, lessThan(_budgetMs));
    }
  });
}
