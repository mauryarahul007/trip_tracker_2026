import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/features/trip_details/application/trip_nav.dart';
import 'package:trip_tracker/features/trip_details/domain/trip_tabs.dart';

import '../support/pump_app.dart';
import '../support/seed.dart';

void main() {
  testApp('the shipped app has one trip navigation whatever the retired nav flags say', (tester) async {
    // pumpApp turns Compass and Calm off; with legacy nav not allowed (the real app) they must not matter.
    await pumpApp(
      tester,
      user: asha,
      legacyNav: false,
      flagsOn: {'enableChatFirstNav', 'enableTripChat', 'enableHorizonUi'},
    );
    final s = await seedTrip(tester);
    final c = containerOf(tester);
    final dock = c.read(dockTabsProvider(s.tripId));
    // Horizon: Home, Itinerary, Checklist, Chat. Hub is the header 3-dots.
    expect(dock, [TripNavTab.ledger, TripNavTab.itinerary, TripNavTab.notes, TripNavTab.chat]);
    expect(c.read(visibleTabsProvider(s.tripId)), contains(TripNavTab.chat));
    expect(c.read(visibleTabsProvider(s.tripId)).first, TripNavTab.ledger); // chat-first no longer moves Chat
    c.read(routerProvider).go('/trip/${s.tripId}/ledger');
    await settle(tester, rounds: 10);
    expect(find.byKey(const Key('calm-dock')), findsOneWidget);
  });

  testApp('Horizon off keeps the Calm dock with Activity', (tester) async {
    await pumpApp(tester, user: asha, legacyNav: false, flagsOn: {'enableTripChat'}, flagsOff: {'enableHorizonUi'});
    final s = await seedTrip(tester);
    final c = containerOf(tester);
    final sub = c.listen(dockTabsProvider(s.tripId), (_, _) {}); // let the trip-scoped flag stream land
    await settle(tester, rounds: 3);
    final dock = c.read(dockTabsProvider(s.tripId));
    sub.close();
    expect(dock.take(3), [TripNavTab.ledger, TripNavTab.expenses, TripNavTab.activity]);
    expect(dock.last, TripNavTab.hub);
  });

  test('Horizon dock is Home, Itinerary, Checklist, Chat', () {
    expect(horizonDockTabs(chatEnabled: true), [
      TripNavTab.ledger,
      TripNavTab.itinerary,
      TripNavTab.notes,
      TripNavTab.chat,
    ]);
    expect(horizonDockTabs(chatEnabled: false), [TripNavTab.ledger, TripNavTab.itinerary, TripNavTab.notes]);
    expect(horizonDockTabFor(TripNavTab.expenses), TripNavTab.ledger);
    expect(horizonDockTabFor(TripNavTab.activity), TripNavTab.activity);
  });

  test('Calm dock keeps Chat and moves Plans into the Hub', () {
    expect(calmDockTabs(chatEnabled: true), [
      TripNavTab.ledger,
      TripNavTab.expenses,
      TripNavTab.activity,
      TripNavTab.chat,
      TripNavTab.hub,
    ]);
    expect(calmDockTabs(chatEnabled: false), isNot(contains(TripNavTab.chat)));
    expect(calmDockTabs(chatEnabled: true), isNot(contains(TripNavTab.notes)));
    expect(calmPagerTabs(chatEnabled: true, showNotesTab: true), containsAll([TripNavTab.notes, TripNavTab.members]));
    expect(calmPagerTabs(chatEnabled: true, showNotesTab: false), isNot(contains(TripNavTab.notes)));
    expect(calmDockTabFor(TripNavTab.notes), TripNavTab.hub);
    expect(calmDockTabFor(TripNavTab.members), TripNavTab.hub);
    expect(calmDockTabFor(TripNavTab.chat), TripNavTab.chat);
  });

  testApp('Hub shows Plans instead of Notes and no Chat tile; Chat sits in the dock', (tester) async {
    await pumpApp(
      tester,
      user: asha,
      legacyNav: false,
      flagsOn: {'enableTripChat', 'enableNotesAndChecklist'},
      flagsOff: {'enableHorizonUi'},
    );
    final s = await seedTrip(tester);
    final c = containerOf(tester);
    final sub = c.listen(dockTabsProvider(s.tripId), (_, _) {});
    await settle(tester, rounds: 3);
    final dock = c.read(dockTabsProvider(s.tripId));
    sub.close();
    expect(dock, contains(TripNavTab.chat));
    expect(dock, isNot(contains(TripNavTab.notes)));
    c.read(routerProvider).go('/trip/${s.tripId}/hub');
    await settle(tester, rounds: 10);
    expect(find.byKey(const Key('hub-plans')), findsOneWidget);
    expect(find.byKey(const Key('hub-notes')), findsNothing);
    expect(find.byKey(const Key('hub-chat')), findsNothing);
    expect(find.descendant(of: find.byKey(const Key('calm-dock')), matching: find.text('Chat')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('calm-dock')), matching: find.text('Plans')), findsNothing);
    await tester.ensureVisible(find.byKey(const Key('hub-plans')));
    await tester.tap(find.byKey(const Key('hub-plans')));
    await settle(tester, rounds: 10);
    expect(find.byKey(const Key('tab-notes')), findsOneWidget);
  });

  testApp('Horizon solo trip shows Add members in the header', (tester) async {
    await pumpApp(tester, user: asha, legacyNav: false, flagsOn: {'enableHorizonUi'});
    final c = containerOf(tester);
    final id = await real(
      tester,
      () => c
          .read(tripRepositoryProvider)
          .createTrip(
            name: 'Solo',
            startDate: '2026-12-01',
            endDate: '2026-12-05',
            baseCurrency: 'INR',
            ownerId: 'u1',
            creatorName: 'Asha',
          ),
    );
    c.read(routerProvider).go('/trip/$id/ledger');
    await settle(tester, rounds: 12);
    expect(find.byKey(const Key('action-add-members-icon')), findsOneWidget);
    expect(find.byKey(const Key('action-add-members')), findsNothing);
  });

  testApp('Horizon header Add members becomes +, 3-dots opens Hub, dock has Home and Chat last', (tester) async {
    await pumpApp(
      tester,
      user: asha,
      legacyNav: false,
      flagsOn: {'enableHorizonUi', 'enableTripChat', 'enableNotesAndChecklist'},
    );
    final s = await seedTrip(tester);
    final c = containerOf(tester);
    c.read(routerProvider).go('/trip/${s.tripId}/ledger');
    await settle(tester, rounds: 12);
    expect(find.byKey(const Key('trip-home')), findsOneWidget);
    expect(find.byKey(const Key('action-add-members-icon')), findsOneWidget);
    expect(find.byKey(const Key('action-trip-more')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('calm-dock')), matching: find.text('Home')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('calm-dock')), matching: find.text('Chat')), findsOneWidget);
    expect(find.descendant(of: find.byKey(const Key('calm-dock')), matching: find.text('Hub')), findsNothing);
    await tester.tap(find.byKey(const Key('action-trip-more')));
    await settle(tester, rounds: 10);
    expect(find.byKey(const Key('trip-hub')), findsOneWidget);
    expect(find.byKey(const Key('hub-plans')), findsNothing);
    expect(find.byKey(const Key('hub-map-photos')), findsNothing);
    expect(find.byKey(const Key('hub-receipts')), findsOneWidget);
  });

  testApp('Horizon Itinerary tab has no checklist; Checklist tab has no itinerary', (tester) async {
    await pumpApp(
      tester,
      user: asha,
      legacyNav: false,
      flagsOn: {
        'enableHorizonUi',
        'enableTripChat',
        'enableNotesAndChecklist',
        'enableItineraryPlanner',
        'enableTravelPasses',
      },
    );
    final s = await seedTrip(tester);
    containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/itinerary');
    await settle(tester, rounds: 12);
    expect(find.byKey(const Key('notes-panes')), findsOneWidget);
    expect(
      find.descendant(of: find.byKey(const Key('notes-panes')), matching: find.textContaining('Itinerary')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: find.byKey(const Key('notes-panes')), matching: find.textContaining('Check')),
      findsNothing,
    );
    containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/notes');
    await settle(tester, rounds: 10);
    expect(
      find.descendant(of: find.byKey(const Key('notes-panes')), matching: find.textContaining('Check')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: find.byKey(const Key('notes-panes')), matching: find.textContaining('Itinerary')),
      findsNothing,
    );
  });
}
