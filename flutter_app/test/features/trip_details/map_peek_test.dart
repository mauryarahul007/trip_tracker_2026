import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/features/trip_details/presentation/widgets/trip_content_sheet.dart';

import '../../support/pump_app.dart';

/// Trips open full screen. Map peek is gone with Map and photos.
Future<String> openTrip(WidgetTester tester) async {
  final c = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
  final id = await real(
    tester,
    () => c
        .read(tripRepositoryProvider)
        .createTrip(
          name: 'Goa Weekend',
          startDate: '2026-12-01',
          endDate: '2026-12-05',
          baseCurrency: 'INR',
          ownerId: 'u1',
          creatorName: 'Asha',
        ),
  );
  await settle(tester);
  await tester.tap(find.text('Goa Weekend'));
  await settle(tester, rounds: 8);
  return id;
}

/// 0.0 = sheet at half height, 1.0 = full screen.
double sheetProgress(WidgetTester tester) =>
    tester.widget<TripContentSheet>(find.byType(TripContentSheet)).progressNotifier.value;

void main() {
  testApp('trip opens full screen even if the old map-peek flag is on', (tester) async {
    await pumpApp(tester, user: asha, flagsOn: {'enableMapPeekThenExpand'});
    await openTrip(tester);
    expect(sheetProgress(tester), 1.0);
    expect(find.byKey(const Key('route-panel')), findsNothing);
  });

  testApp('Horizon opens the trip full with no map peek even if the peek flag is on', (tester) async {
    await pumpApp(
      tester,
      user: asha,
      flagsOn: {'enableHorizonUi', 'enableMapPeekThenExpand'},
      flagsOff: {'enableAllSettledHome'},
    );
    final id = await openTrip(tester);
    GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/trip/$id');
    await settle(tester, rounds: 14);
    expect(sheetProgress(tester), 1.0);
    expect(find.byKey(const Key('route-panel')), findsNothing);
  });
}
