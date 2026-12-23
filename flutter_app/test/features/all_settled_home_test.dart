import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/data/local/app_database.dart';
import 'package:trip_tracker/domain/logic/trip_list_money.dart';
import 'package:trip_tracker/domain/models/trip.dart';

import '../support/pump_app.dart';
import '../support/seed.dart';

void main() {
  group('all settled rule', () {
    Trip trip({bool closed = false}) => Trip(
      id: 't',
      name: 'Goa',
      startDate: '2020-01-01',
      endDate: '2020-01-05',
      baseCurrency: 'INR',
      ownerId: 'u',
      joinCode: 'ABC',
      closed: closed,
      createdAt: 0,
      updatedAt: 0,
    );
    bool check(List<Trip> trips, {bool over = true, bool owes = false}) =>
        allTripsSettled(trips, isOver: (_) => over, hasOpenSettle: (_) => owes);

    test('needs a trip, every one over or closed, and nobody owing', () {
      expect(check([]), isFalse);
      expect(check([trip()]), isTrue);
      expect(check([trip()], over: false), isFalse);
      expect(check([trip(closed: true)], over: false), isTrue);
      expect(check([trip(closed: true)], owes: true), isFalse);
    });
  });

  group('all settled home', () {
    Future<Seed> open(WidgetTester tester, {Set<String> flagsOff = const {}}) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'}, flagsOff: flagsOff);
      final s = await seedTrip(tester);
      await settle(tester, rounds: 12);
      return s;
    }

    Future<void> setEnded(WidgetTester tester, Seed s) async {
      await real(tester, () async {
        await containerOf(tester).read(appDatabaseProvider).customStatement(
          "UPDATE trips SET domain_json = json_set(domain_json, '\$.startDate', '2020-01-01', "
          "'\$.endDate', '2020-01-05') WHERE id = ?",
          [s.tripId],
        );
        containerOf(tester)
            .read(appDatabaseProvider)
            .markTablesUpdated(containerOf(tester).read(appDatabaseProvider).allTables);
      });
      await settle(tester, rounds: 12);
    }

    testApp('shows memory cards in place of the quick actions, until money is owed again', (tester) async {
      final s = await open(tester);
      await setEnded(tester, s);
      expect(find.byKey(const Key('all-settled')), findsOneWidget);
      expect(find.byKey(const Key('all-settled-new')), findsOneWidget);
      expect(find.byKey(const Key('all-settled-join')), findsOneWidget);
      expect(find.byKey(const Key('horizon-header-join')), findsNothing);
      expect(find.text('Quick add'), findsNothing);
      expect(find.text('1 trip, zero loose ends'), findsOneWidget);

      await addExpense(tester, s, title: 'Scuba', amount: 90);
      await settle(tester, rounds: 12);
      expect(find.byKey(const Key('all-settled')), findsNothing);
      expect(find.text('Quick add'), findsOneWidget);
    });

    testApp('stays on the usual home with the flag off', (tester) async {
      final s = await open(tester, flagsOff: {'enableAllSettledHome'});
      await setEnded(tester, s);
      expect(find.byKey(const Key('all-settled')), findsNothing);
      expect(find.text('Quick add'), findsOneWidget);
    });
  });
}
