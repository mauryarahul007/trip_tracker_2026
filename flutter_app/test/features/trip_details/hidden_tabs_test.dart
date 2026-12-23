import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/data/local/app_database.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/domain/logic/expense_form_logic.dart';

import '../../support/pump_app.dart';

void main() {
  testApp('a tab off screen ignores data updates and catches up when shown', (tester) async {
    await pumpApp(
      tester,
      user: asha,
      legacyNav: false,
      flagsOn: {'enableCompassNav', 'enableCalmPassportUi', 'enableHorizonUi'},
    );
    final c = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
    final id = await real(
      tester,
      () => c
          .read(tripRepositoryProvider)
          .createTrip(
            name: 'Goa',
            startDate: '2026-10-01',
            endDate: '2026-10-09',
            baseCurrency: 'INR',
            ownerId: asha.id,
            creatorName: 'Asha',
          ),
    );
    final router = c.read(routerProvider);
    Future<void> open(String path) async {
      router.go('/trip/$id$path');
      await settle(tester);
    }

    await open('');
    await open('/chat');

    final rebuilt = <String>{};
    debugOnRebuildDirtyWidget = (e, _) => rebuilt.add('${e.widget.runtimeType}');
    final db = c.read(appDatabaseProvider);
    final me = (await real(tester, () => db.select(db.membersTable).get())).first.id;
    await real(
      tester,
      () => c
          .read(expenseRepositoryProvider)
          .submit(
            ExpenseSubmission(
              title: 'Late dinner',
              amount: 640,
              currency: 'INR',
              category: 'cat-food',
              date: '2026-10-02',
              paidBy: me,
              splitMode: 'equal',
              splitMemberIds: [me],
            ),
            tripId: id,
            userId: asha.id,
          ),
    );
    await settle(tester);
    debugOnRebuildDirtyWidget = null;
    expect(rebuilt, isNot(contains('TripHomeTab')));
    expect(rebuilt, isNot(contains('LedgerTab')));

    await open('');
    expect(find.textContaining('640'), findsWidgets);
  });
}
