import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/features/trip_details/application/trip_nav.dart';

import '../support/pump_app.dart';
import '../support/seed.dart';

void main() {
  group('Horizon step 4: People and Categories (flag enableHorizonUi)', () {
    Future<Seed> open(WidgetTester tester, String page, {bool horizon = true}) async {
      await pumpApp(tester, user: asha, flagsOn: {if (horizon) 'enableHorizonUi'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      if (page == 'categories') {
        await real(tester, () => containerOf(tester).read(categoryRepositoryProvider).add(s.tripId, 'Surf lessons'));
      }
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/$page');
      await settle(tester, rounds: 12);
      return s;
    }

    testApp('People: Members/Groups segment, You, paid and net, Add a person row', (tester) async {
      final s = await open(tester, 'members');
      expect(find.text('Members · 3'), findsOneWidget);
      expect(find.text('You'), findsOneWidget);
      expect(find.textContaining('paid ₹ 90.00'), findsOneWidget);
      expect(tester.widget<Text>(find.byKey(Key('member-balance-${s.me}'))).data, '+₹ 60.00');
      expect(find.byKey(const Key('member-add')), findsOneWidget);
      await tester.tap(find.byKey(const Key('people-groups')));
      await settle(tester);
      expect(find.byKey(const Key('member-group-add')), findsOneWidget);
    });

    testApp('People flag off keeps the Add person / Invite buttons on top', (tester) async {
      await open(tester, 'members', horizon: false);
      expect(find.byKey(const Key('people-segment')), findsNothing);
      expect(find.text('Add person'), findsOneWidget);
    });

    testApp('Categories: + in the bar, counts, and a Your own section', (tester) async {
      await open(tester, 'categories');
      expect(find.byKey(const Key('cat-add')), findsOneWidget);
      expect(find.text('1 expense'), findsOneWidget);
      expect(find.text('YOUR OWN'), findsOneWidget);
      expect(find.text('Surf lessons'), findsOneWidget);
    });

    testApp('Categories: press and hold drags a row within its card and saves the order', (tester) async {
      final s = await open(tester, 'categories');
      final rows = find.byWidgetPredicate((w) => w is ListTile && w.key.toString().contains("'cat-"));
      List<String> names() => [for (final w in tester.widgetList<ListTile>(rows)) (w.title! as Text).data!];
      final before = names();
      final step = tester.getCenter(rows.at(1)).dy - tester.getCenter(rows.at(0)).dy;
      final drag = await tester.startGesture(tester.getCenter(rows.at(0)));
      await tester.pump(const Duration(milliseconds: 700));
      for (var i = 0; i < 4; i++) {
        await drag.moveBy(Offset(0, step / 4));
        await tester.pump(const Duration(milliseconds: 50));
      }
      await drag.up();
      await settle(tester, rounds: 12);
      expect(names().take(2), [before[1], before[0]]);
      expect(names().last, 'Surf lessons');
      final trip = containerOf(tester).read(tripProvider(s.tripId)).value!;
      expect(trip.categoryOrder, isNotEmpty);
    });
  });
}
