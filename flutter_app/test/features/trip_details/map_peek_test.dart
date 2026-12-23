import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/features/trip_details/presentation/widgets/trip_content_sheet.dart';

import '../../support/pump_app.dart';

/// Map peek then auto-expand (flag `enableMapPeekThenExpand`).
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
  // Short settle: about 0.5s of fake time, well inside the 1.2s hold.
  await settle(tester, rounds: 4);
  return id;
}

/// 0.0 = sheet at half height over the map, 1.0 = full screen.
double sheetProgress(WidgetTester tester) =>
    tester.widget<TripContentSheet>(find.byType(TripContentSheet)).progressNotifier.value;

Future<void> wait(WidgetTester tester, Duration d) async {
  final end = d.inMilliseconds;
  for (var t = 0; t < end; t += 100) {
    await tester.pump(const Duration(milliseconds: 100));
  }
  await settle(tester, rounds: 4);
}

void main() {
  testApp('flag on: trip opens at half over the map, then expands to full on its own', (tester) async {
    await pumpApp(tester, user: asha, flagsOn: {'enableMapPeekThenExpand'});
    await openTrip(tester);
    expect(sheetProgress(tester), 0.0, reason: 'map peek: sheet starts at half height');

    // No stops: there is no map to draw, so the 1.2s hold starts as soon as that is known.
    await wait(tester, const Duration(milliseconds: 1500));
    expect(sheetProgress(tester), 1.0, reason: 'sheet slid up to full screen without a swipe');
  });

  testApp('flag on: a touch during the peek cancels the auto-expand', (tester) async {
    await pumpApp(tester, user: asha, flagsOn: {'enableMapPeekThenExpand'});
    await openTrip(tester);
    expect(sheetProgress(tester), 0.0);

    // Touch the map area (top of the screen, above the sheet) without dragging the sheet.
    final g = await tester.startGesture(const Offset(200, 150));
    await g.up();
    await wait(tester, const Duration(seconds: 5));
    expect(sheetProgress(tester), 0.0, reason: 'the traveler touched the screen: nothing moves on its own');
  });

  testApp('flag off: no peek, collapse-by-default opens the sheet full immediately', (tester) async {
    await pumpApp(tester, user: asha, flagsOff: {'enableMapPeekThenExpand'});
    await openTrip(tester);
    await settle(tester, rounds: 3); // flags finish loading; well under the 1.2s hold, so this is not the peek
    expect(sheetProgress(tester), 1.0);
  });

  testApp('Horizon opens the trip full with no map peek even if the peek flag is on', (tester) async {
    // The all-settled home would repeat this past trip's name on a memory card.
    await pumpApp(
      tester,
      user: asha,
      flagsOn: {'enableHorizonUi', 'enableMapPeekThenExpand'},
      flagsOff: {'enableAllSettledHome'},
    );
    final id = await openTrip(tester);
    // The Horizon home has no tappable card for this trip, so go to it through the router.
    GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/trip/$id');
    await settle(tester, rounds: 14);
    expect(sheetProgress(tester), 1.0);
  });
}
