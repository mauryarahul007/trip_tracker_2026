import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/features/notes/application/itinerary_providers.dart';

import '../support/pump_app.dart';
import '../support/seed.dart';

void main() {
  Future<Seed> open(WidgetTester tester) async {
    await pumpApp(tester, user: asha, legacyNav: false, flagsOn: {'enableHorizonUi', 'enableItineraryPlanner'});
    final s = await seedTrip(tester); // 1-9 Oct 2026
    final it = containerOf(tester).read(tripItineraryProvider(s.tripId).notifier);
    await real(tester, () => it.add(date: '2026-10-01', time: '17:30', title: 'Sunset cruise'));
    await real(tester, () => it.add(date: '2026-10-01', time: '08:30', title: 'Scuba'));
    await real(tester, () => it.add(date: '2026-10-02', title: 'From a bill', linkedExpenseId: 'gone-later'));
    containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/itinerary');
    await settle(tester, rounds: 12);
    return s;
  }

  List<String> plan(WidgetTester tester, Seed s) =>
      [for (final i in containerOf(tester).read(tripItineraryProvider(s.tripId))) i.title]..sort();

  Future<void> choose(WidgetTester tester, String item, String confirm) async {
    await tester.tap(find.byKey(const Key('itin-menu')));
    await settle(tester);
    await tester.tap(find.byKey(Key('itin-menu-$item')));
    await settle(tester);
    expect(find.textContaining('for everyone on this trip'), findsOneWidget);
    await tester.tap(find.text(confirm));
    await settle(tester);
  }

  testApp('every day in one scroll, stops in time order, empty days offer to add', (tester) async {
    await open(tester);
    expect(find.byKey(const Key('itinerary-board')), findsOneWidget);
    expect(find.byKey(const Key('itin-head-2026-10-01')), findsOneWidget);
    expect(find.byKey(const Key('itin-head-2026-10-02')), findsOneWidget);
    expect(find.byKey(const Key('itin-gap-2026-10-03')), findsOneWidget);
    expect(tester.getTopLeft(find.text('Scuba')).dy, lessThan(tester.getTopLeft(find.text('Sunset cruise')).dy));
  });

  testApp('the short add form asks for a name, not a date', (tester) async {
    final s = await open(tester);
    await tester.tap(find.byKey(const Key('itin-gap-2026-10-03')));
    await settle(tester);
    expect(find.text('DATE'), findsNothing);
    expect(find.text('TIME (OPTIONAL)'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'Dinner');
    await tester.tap(find.text('Add to Day'));
    await settle(tester);
    final added = containerOf(tester).read(tripItineraryProvider(s.tripId)).firstWhere((i) => i.title == 'Dinner');
    expect((added.date, added.time), ('2026-10-03', null));
  });

  testApp('Remove stops made from expenses keeps the typed ones', (tester) async {
    final s = await open(tester);
    await choose(tester, 'unlink', 'Remove');
    expect(plan(tester, s), ['Scuba', 'Sunset cruise']);
  });

  testApp('Clear whole plan empties it and Undo brings it back', (tester) async {
    final s = await open(tester);
    await choose(tester, 'clear', 'Clear');
    expect(plan(tester, s), isEmpty);
    await tester.tap(find.text('Undo'));
    await settle(tester);
    expect(plan(tester, s), ['From a bill', 'Scuba', 'Sunset cruise']);
  });

  testApp('the Undo notice closes itself after 3 seconds, or from its close button', (tester) async {
    await open(tester);
    await choose(tester, 'unlink', 'Remove');
    expect(find.text('Undo'), findsOneWidget);
    await tester.pump(const Duration(seconds: 4));
    await tester.pumpAndSettle();
    expect(find.text('Undo'), findsNothing);

    await choose(tester, 'clear', 'Clear');
    await tester.tap(find.byIcon(Icons.close));
    await settle(tester);
    expect(find.text('Undo'), findsNothing);
  });
}
