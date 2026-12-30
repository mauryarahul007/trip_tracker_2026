import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/data/local/app_database.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/domain/logic/cross_trip_balances.dart';
import 'package:trip_tracker/domain/logic/expense_list_logic.dart';
import 'package:trip_tracker/domain/logic/settlement.dart';
import 'package:trip_tracker/domain/models/expense.dart';
import 'package:trip_tracker/domain/models/member.dart';
import 'package:trip_tracker/domain/models/trip.dart';
import 'package:trip_tracker/features/trips/application/trips_providers.dart';
import 'package:trip_tracker/features/auth/presentation/splash_screen.dart';
import 'package:trip_tracker/features/expenses/presentation/widgets/horizon_ledger.dart';
import 'package:trip_tracker/features/expenses/presentation/widgets/horizon_position_hero.dart';
import 'package:trip_tracker/features/settings/presentation/settings_widgets.dart';
import 'package:trip_tracker/features/trips/presentation/widgets/horizon_home_hero.dart';
import 'package:trip_tracker/features/trips/presentation/widgets/trip_card.dart' show tripTone;
import 'package:trip_tracker/shared/widgets/empty_state.dart';
import 'package:trip_tracker/l10n/app_localizations.dart';
import 'package:trip_tracker/shared/theme/app_theme.dart';
import 'package:trip_tracker/shared/theme/app_tokens.dart';

import '../support/pump_app.dart';
import '../support/seed.dart';

Widget _host(Widget child, {required bool horizon}) => ProviderScope(
  child: MaterialApp(
    theme: AppTheme.light(horizon: horizon),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(body: child),
  ),
);

Future<void> go(WidgetTester t, String path) async {
  unawaited(containerOf(t).read(routerProvider).push<void>(path));
  await settle(t, rounds: 10);
}

void main() {
  group('Horizon phase 3a: Start and Home (flag enableHorizonUi)', () {
    testWidgets('splash shows the night hero, name and tagline only with Horizon', (tester) async {
      await tester.pumpWidget(_host(const SplashScreen(), horizon: true));
      await tester.pump(const Duration(seconds: 1));
      expect(find.byKey(const Key('horizon-splash')), findsOneWidget);
      expect(find.text('Trip Tracker'), findsOneWidget);
      expect(find.text('SPLIT · TRAVEL · SETTLE'), findsOneWidget);

      await tester.pumpWidget(_host(const SplashScreen(), horizon: false));
      await tester.pump(const Duration(seconds: 1));
      expect(find.byKey(const Key('horizon-splash')), findsNothing);
    });

    testWidgets('balance hero: owed is green with a plus, owe is red with a minus', (tester) async {
      late AppTokens t;
      await tester.pumpWidget(
        _host(
          Builder(
            builder: (context) {
              t = context.tokens;
              return HorizonBalanceHero(nets: const [CrossTripNet('INR', 4476)], tripCount: 3, onTap: () {});
            },
          ),
          horizon: true,
        ),
      );
      expect(find.text('ACROSS 3 TRIPS'), findsOneWidget);
      final owed = tester.widget<Text>(find.byKey(const Key('horizon-hero-amount')));
      expect(owed.data, startsWith('+'));
      expect(owed.style!.color, t.owedOnDark);
      expect(find.text('owed to you'), findsOneWidget);

      await tester.pumpWidget(
        _host(HorizonBalanceHero(nets: const [CrossTripNet('INR', -900)], tripCount: 1, onTap: () {}), horizon: true),
      );
      final owe = tester.widget<Text>(find.byKey(const Key('horizon-hero-amount')));
      expect(owe.data, startsWith('−'));
      expect(owe.style!.color, t.oweOnDark);
      expect(find.text('you owe'), findsOneWidget);
    });

    testWidgets('balance hero never blends currencies', (tester) async {
      await tester.pumpWidget(
        _host(
          HorizonBalanceHero(
            nets: const [CrossTripNet('INR', 100), CrossTripNet('EUR', -20)],
            tripCount: 2,
            onTap: () {},
          ),
          horizon: true,
        ),
      );
      expect(find.text('2 currencies'), findsOneWidget);
      await tester.pumpWidget(_host(HorizonBalanceHero(nets: const [], tripCount: 2, onTap: () {}), horizon: true));
      expect(find.text('All square'), findsOneWidget);
    });

    testWidgets('quick actions fire their callbacks', (tester) async {
      final tapped = <String>[];
      await tester.pumpWidget(
        _host(
          HorizonQuickActions(
            actions: [
              for (final k in ['new', 'join', 'settle'])
                HorizonQuickAction(k, BentoTone.sky, Icons.add, k, () => tapped.add(k)),
            ],
          ),
          horizon: true,
        ),
      );
      for (final k in ['new', 'join', 'settle']) {
        await tester.tap(find.byKey(Key('horizon-action-$k')));
      }
      expect(tapped, ['new', 'join', 'settle']);
    });

    testWidgets('greeting shows the time of day and the first name', (tester) async {
      await tester.pumpWidget(
        _host(HorizonGreeting(name: 'Rahul Maurya', now: DateTime(2026, 11, 24, 20)), horizon: true),
      );
      expect(find.text('Good evening'), findsOneWidget);
      expect(find.text('Rahul'), findsOneWidget);
    });
  });

  group('Horizon phase 3b: Trip screens (flag enableHorizonUi)', () {
    testApp('Balances opens on your position: paid, share and total under it', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);
      expect(find.byKey(const Key('sticky-balance')), findsNothing);
      expect(tester.widget<Text>(find.byKey(const Key('horizon-position-amount'))).data, '+₹ 60.00');
      expect(find.text('₹ 90.00'), findsWidgets); // you paid and the trip total
    });

    testApp('Calm desk Balances hero: progress ring, status line, paid/share, who + Settle CTA', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);
      // Trip Home hero is the Stitch progress flow: ring + status line, You paid / Your share, who + Settle up.
      expect(tester.widget<Text>(find.byKey(const Key('horizon-position-settled'))).data, 'Owed to you · ₹ 60.00');
      expect(tester.widget<Text>(find.byKey(const Key('horizon-position-progress'))).data, '0%');
      expect(find.byKey(const Key('horizon-hero-who')), findsOneWidget);
      expect(find.byKey(const Key('horizon-hero-settle')), findsOneWidget);
      expect(find.text('YOU PAID'), findsOneWidget); // metric labels are set in caps
      expect(find.text('YOUR SHARE'), findsOneWidget);
    });

    testWidgets('Calm desk Balances hero handles large 7-8 digit amounts at 360px phone width without overflow', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      var whyTapped = false;
      await tester.pumpWidget(
        _host(
          HorizonPositionHero(
            eyebrow: "You're settled",
            amount: '₹ 12,34,567.89',
            caption: '',
            tone: 0,
            stats: const [],
            calm: true,
            whoItems: const [(name: 'Upama', amount: '₹ 179,790.15'), (name: 'Suyog', amount: '₹ 143,724.11')],
            detailItems: const [
              (label: 'You paid', value: '₹ 179,790.15'),
              (label: 'Your share', value: '₹ 143,724.11'),
            ],
            onWhy: () => whyTapped = true,
            updatedLabel: 'Updated 17d ago',
          ),
          horizon: true,
        ),
      );
      expect(tester.takeException(), isNull);
      expect(find.text('₹ 179,790.15'), findsNWidgets(2));
      expect(find.text('₹ 143,724.11'), findsNWidgets(2));
      await tester.tap(find.byKey(const Key('horizon-position-why')));
      expect(whyTapped, isTrue);
    });

    testWidgets('settled hero shows You are settled, not 0.00', (tester) async {
      await tester.pumpWidget(
        _host(
          const HorizonPositionHero(
            eyebrow: '',
            amount: '₹ 0.00',
            caption: '',
            tone: 0,
            stats: [],
            calm: true,
            settledMessage: 'You are settled',
          ),
          horizon: true,
        ),
      );
      expect(find.byKey(const Key('horizon-position-amount')), findsNothing);
      expect(find.byKey(const Key('horizon-position-settled')), findsOneWidget);
      expect(find.text('You are settled'), findsOneWidget);
      expect(find.text('₹ 0.00'), findsNothing);
    });

    testApp('Calm desk empty trip uses unified night-green hero frame', (tester) async {
      await pumpApp(
        tester,
        user: asha,
        flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk', 'enableTripGetStarted'},
      );
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);
      expect(find.byKey(const Key('trip-get-started')), findsOneWidget);
      expect(find.text('Get this trip rolling'), findsOneWidget);
      expect(find.text('Nothing logged yet'), findsNothing);
      expect(find.byKey(const Key('started-add-expense')), findsOneWidget);
    });

    testApp('Calm desk Phase 2: step-through Settle sheet walks 1 of N, hides UPI when owed, handles partial + Skip', (
      tester,
    ) async {
      await pumpApp(
        tester,
        user: asha,
        flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk', 'enableUpiPayments'},
      );
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90); // Asha paid 90 -> Ben owes 30, Cara owes 30 (2 steps)
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);

      // Trip Home is the progress flow: hero + glance tiles only. The settle plan (and its Simplified/Direct toggle)
      // no longer sits on Home, so the Settle up CTA in the hero is the way in.
      expect(find.byKey(const Key('horizon-simplify-toggle')), findsNothing);
      expect(find.byKey(const Key('spend-donut')), findsNothing);

      // Open step-through settle sheet from hero CTA.
      await tester.tap(find.byKey(const Key('horizon-hero-settle')));
      await settle(tester);
      expect(find.byKey(const Key('horizon-settle-step-sheet')), findsOneWidget);
      expect(find.byKey(const Key('horizon-settle-list')), findsNothing);
      expect(tester.widget<Text>(find.byKey(const Key('settle-step-count'))).data, '1 of 2');
      // Owed to Asha -> Remind shown, UPI strictly hidden.
      expect(find.byKey(const Key('settle-step-remind')), findsOneWidget);
      expect(find.byKey(const Key('settle-step-upi')), findsNothing);

      // Skip moves to step 2 without recording.
      await tester.tap(find.byKey(const Key('settle-step-skip')));
      await settle(tester);
      expect(tester.widget<Text>(find.byKey(const Key('settle-step-count'))).data, '2 of 2');

      // Partial amount shows "Rest stays open." and leaves the unpaid remainder open.
      await tester.enterText(find.byKey(const Key('settle-step-amount')), '10');
      await tester.pump();
      expect(tester.widget<Text>(find.byKey(const Key('settle-step-partial-hint'))).data, 'Rest stays open.');

      await tester.tap(find.byKey(const Key('settle-step-pay')));
      await settle(tester);
      // Step sheet stays open with the remaining 20.00. (The progress hero on Home has no transient receipt line.)
      expect(find.byKey(const Key('horizon-settle-step-sheet')), findsOneWidget);
      expect(find.byKey(const Key('horizon-position-receipt')), findsNothing);
      expect(tester.widget<TextField>(find.byKey(const Key('settle-step-amount'))).controller?.text, '20.00');
    });

    testApp('Calm desk Phase 2: step-through Settle sheet shows UPI only when you owe', (tester) async {
      await pumpApp(
        tester,
        user: asha,
        flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk', 'enableUpiPayments'},
      );
      final s = await seedTrip(tester);
      // Ben paid 90 -> Asha owes Ben 30 (fromMe == true).
      await addExpense(tester, s, amount: 90, paidBy: s.ben);
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);

      await tester.tap(find.byKey(const Key('horizon-hero-settle')));
      await settle(tester);
      expect(find.byKey(const Key('horizon-settle-step-sheet')), findsOneWidget);
      expect(find.byKey(const Key('settle-step-upi')), findsOneWidget);
      expect(find.byKey(const Key('settle-step-remind')), findsNothing);
      expect(find.text('Pay'), findsOneWidget);
    });

    testApp('Calm desk flag OFF preserves legacy full-list Settle sheet and hides inline Simplify chip', (
      tester,
    ) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);
      expect(find.byKey(const Key('horizon-simplify-toggle')), findsNothing);
      await tester.tap(find.byKey(const Key('horizon-settle-up')));
      await settle(tester);
      expect(find.byKey(const Key('horizon-settle-list')), findsOneWidget);
      expect(find.byKey(const Key('horizon-settle-step-sheet')), findsNothing);
    });

    testWidgets('HorizonBudgetPace quiet mode renders single-line row without progress bar or caption', (tester) async {
      await tester.pumpWidget(
        _host(
          HorizonBudgetPace(
            budget: true,
            fraction: 0.65,
            pill: '65% used',
            caption: '₹ 3,500 left',
            warn: false,
            quiet: true,
            onTap: () {},
          ),
          horizon: true,
        ),
      );
      expect(find.byKey(const Key('horizon-budget-pace')), findsOneWidget);
      expect(find.byKey(const Key('horizon-budget-pill')), findsOneWidget);
      expect(find.byKey(const Key('horizon-budget-bar')), findsNothing);
      expect(find.text('₹ 3,500 left'), findsNothing);
    });

    test('Phase 3: settlement identity rule matches Settlement: prefix even when isSettlement is false', () {
      const trip = Trip(
        id: 't1',
        name: 'Goa',
        startDate: '2026-10-06',
        endDate: '2026-10-08',
        baseCurrency: 'INR',
        ownerId: 'u1',
        joinCode: 'GOA',
        memberIds: ['a', 'b'],
        createdAt: 1,
        updatedAt: 1,
      );
      final members = {'a': const Member(id: 'a', name: 'Asha'), 'b': const Member(id: 'b', name: 'Ben')};
      const meal = Expense(
        id: 'e1',
        tripId: 't1',
        title: 'Dinner',
        amount: 100,
        currency: 'INR',
        category: 'cat-food',
        date: '2026-10-06',
        paidBy: 'a',
        splitMode: 'equal',
        splitMemberIds: ['a', 'b'],
        resolvedShares: {'a': 50, 'b': 50},
        createdAt: 1,
        updatedAt: 1,
      );
      const titleOnlySettle = Expense(
        id: 'e2',
        tripId: 't1',
        title: 'Settlement: Ben → Asha',
        amount: 50,
        currency: 'INR',
        category: 'settlement',
        date: '2026-10-07',
        paidBy: 'b',
        splitMode: 'exact',
        splitMemberIds: ['a'],
        resolvedShares: {'a': 50},
        isSettlement: false,
        createdAt: 2,
        updatedAt: 2,
      );
      expect(titleOnlySettle.isSettlementEntry, isTrue);
      final res = calculateSettlements(trip, members, const [meal, titleOnlySettle]);
      expect(res.transfers, isEmpty);
    });

    testWidgets('Phase 3: Calm home hero uses status eyebrow and unsigned paper amount', (tester) async {
      await tester.pumpWidget(
        _host(
          HorizonBalanceHero(nets: const [CrossTripNet('INR', 120)], tripCount: 2, onTap: () {}, calm: true),
          horizon: true,
        ),
      );
      expect(tester.widget<Text>(find.byKey(const Key('horizon-home-eyebrow'))).data, 'Owed to you');
      expect(tester.widget<Text>(find.byKey(const Key('horizon-hero-amount'))).data, '₹ 120.00');
    });

    testApp('Phase 3: Calm empty home shows inline destination field and Start a trip CTA', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      expect(find.byKey(const Key('horizon-empty-home')), findsOneWidget);
      expect(find.byKey(const Key('empty-home-destination')), findsOneWidget);
      expect(find.byKey(const Key('empty-home-start')), findsOneWidget);
      expect(find.byKey(const Key('empty-home-join')), findsOneWidget);
    });

    testApp('Trip numbers tile opens analytics; settlement history fold is gone from Home', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);
      expect(find.byKey(const Key('open-trip-numbers')), findsOneWidget);
      expect(find.byKey(const Key('open-trip-settlements')), findsOneWidget);
      expect(find.byKey(const Key('section-history')), findsNothing);
      expect(find.byKey(const Key('trip_content_sheet_drag_handle')), findsNothing);
      await tester.tap(find.byKey(const Key('open-trip-numbers')));
      await settle(tester);
      expect(find.byKey(const Key('trip-numbers-back')), findsOneWidget);
      expect(find.byKey(const Key('section-analytics')), findsOneWidget);
      await tester.tap(find.byKey(const Key('trip-numbers-back')));
      await settle(tester);
      expect(find.byKey(const Key('trip-home')), findsOneWidget);
      expect(find.byKey(const Key('open-trip-numbers')), findsOneWidget);
    });

    testApp('Home truncates spend and View more reveals the rest', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      for (var i = 1; i <= 6; i++) {
        await addExpense(tester, s, title: 'Meal $i', amount: 10.0 * i, date: '2026-10-0$i');
      }
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/ledger');
      await settle(tester, rounds: 14);
      expect(find.byKey(const Key('trip-home')), findsOneWidget);
      expect(find.byKey(const Key('home-spend-view-more')), findsOneWidget);
      expect(find.text('Meal 1'), findsNothing);
      tester.widget<TextButton>(find.byKey(const Key('home-spend-view-more'))).onPressed!();
      await settle(tester);
      expect(find.byKey(const Key('home-spend-collapse')), findsOneWidget);
      expect(find.text('Meal 1', skipOffstage: false), findsOneWidget);
    });

    testApp('Day totals count the expenses still behind View more', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      for (var i = 1; i <= 4; i++) {
        await addExpense(tester, s, title: 'Later $i', amount: 10, date: '2026-10-07');
      }
      await addExpense(tester, s, title: 'Villa', amount: 500, date: '2026-10-06');
      await addExpense(tester, s, title: 'Taxi', amount: 70, date: '2026-10-06');
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/ledger');
      await settle(tester, rounds: 14);
      expect(find.byKey(const Key('home-spend-view-more'), skipOffstage: false), findsOneWidget);
      String text(String key) => tester.widget<Text>(find.byKey(Key(key), skipOffstage: false)).data!;
      expect(text('day-total-2026-10-06'), 'Day ₹ 570.00');
      expect(text('day-cumulative-2026-10-06'), '· Total ₹ 570.00');
      expect(text('day-cumulative-2026-10-07'), '· Total ₹ 610.00');
    });

    testApp('Balance card: the ring says Settled, the open tile has no tick, two debtors show their total', (
      tester,
    ) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 300, date: '2026-10-06');
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/ledger');
      await settle(tester, rounds: 14);
      expect(find.descendant(of: find.byKey(const Key('horizon-position')), matching: find.text('Settled')), findsOne);
      expect(tester.widget<Text>(find.byKey(const Key('horizon-hero-who'))).data, endsWith('+1 more'));
      expect(tester.widget<Text>(find.byKey(const Key('horizon-hero-who-amount'))).data, '₹ 200.00');
      final tile = find.byKey(const Key('open-trip-settlements'));
      expect(find.descendant(of: tile, matching: find.text('Settle now')), findsOneWidget);
      expect(find.descendant(of: tile, matching: find.byIcon(Icons.check_circle_rounded)), findsNothing);
      expect(find.text('Analytics'), findsNothing);
    });

    testApp('An empty checklist offers one way to add an item', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/notes');
      await settle(tester, rounds: 14);
      expect(find.byKey(const Key('checklist-empty')), findsOneWidget);
      expect(find.byKey(const Key('check-quick-add-input')), findsOneWidget);
      expect(find.text('Start list'), findsNothing);
      expect(find.byKey(const Key('check-add-empty')), findsNothing);
      await tester.enterText(find.byKey(const Key('check-quick-add-input')), 'Tent');
      await tester.tap(find.byKey(const Key('check-quick-add-send')));
      await settle(tester);
      expect(find.text('Tent'), findsOneWidget);
      expect(find.byKey(const Key('checklist-progress-horizon')), findsOneWidget);
    });

    for (final scale in [1.3, 2.0]) {
      testApp('Home at ${scale}x text: nothing overflows and the day keeps its name', (tester) async {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
        final s = await seedTrip(tester);
        await addExpense(tester, s, amount: 123456, date: '2026-10-06');
        containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/ledger');
        await settle(tester, rounds: 14);
        expect(tester.takeException(), isNull);
        final header = find.byKey(const Key('day-2026-10-06'), skipOffstage: false);
        final day = find.descendant(of: header, matching: find.byType(Text), skipOffstage: false).first;
        expect(tester.widget<Text>(day).data, contains('6 OCT'));
        expect(tester.getSize(day).width, greaterThan(100));
      });
    }

    testApp('Phase 3: Spend day headers show cumulative mono spend under Calm Desk', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, title: 'Day 1 lunch', amount: 100, date: '2026-10-06');
      await addExpense(tester, s, title: 'Day 2 dinner', amount: 50, date: '2026-10-07');
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/expenses');
      await settle(tester, rounds: 14);
      expect(tester.widget<Text>(find.byKey(const Key('day-cumulative-2026-10-06'))).data, '· Total ₹ 100.00');
      expect(tester.widget<Text>(find.byKey(const Key('day-cumulative-2026-10-07'))).data, '· Total ₹ 150.00');
    });

    testApp('Spend opens expanded with Collapse all; the button folds and unfolds expenses and settlements', (
      tester,
    ) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, title: 'Beach lunch', date: '2026-10-06');
      await addExpense(tester, s, title: 'Settlement: Ben → Asha', amount: 50, split: [s.me], date: '2026-10-06');
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/expenses');
      await settle(tester, rounds: 14);

      final btn = find.byKey(const Key('spend-expand-collapse-all'));
      expect(btn, findsOneWidget);
      expect(find.byTooltip('Collapse all'), findsOneWidget);
      expect(find.text('Beach lunch'), findsOneWidget);
      expect(find.text('Settlement: Ben → Asha'), findsOneWidget);

      await tester.tap(btn);
      await settle(tester);
      expect(find.byTooltip('Expand all'), findsOneWidget);
      expect(find.text('Beach lunch'), findsNothing);
      expect(find.text('Settlement: Ben → Asha'), findsNothing);

      await tester.tap(btn);
      await settle(tester);
      expect(find.byTooltip('Collapse all'), findsOneWidget);
      expect(find.text('Beach lunch'), findsOneWidget);
      expect(find.text('Settlement: Ben → Asha'), findsOneWidget);

      // Folding one day by its header leaves the list partly open, so the button offers Expand all.
      await tester.tap(find.byKey(const Key('day-2026-10-06')));
      await settle(tester);
      expect(find.text('Beach lunch'), findsNothing);
      expect(find.byTooltip('Expand all'), findsOneWidget);
      await tester.tap(btn);
      await settle(tester);
      expect(find.text('Beach lunch'), findsOneWidget);
      expect(find.byTooltip('Collapse all'), findsOneWidget);
    });

    testApp('Phase 4: Add expense shows scrollable category strip and live per-person share preview', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi', 'enableWebTealTheme', 'enableWebCalmDesk'});
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}/expenses/new');
      await settle(tester);
      expect(find.byKey(const Key('horizon-category-strip')), findsOneWidget);
      expect(find.byKey(const Key('horizon-chip-payer')), findsOneWidget);
      expect(find.byKey(const Key('horizon-chip-split')), findsOneWidget);
      await tester.tap(find.byKey(const Key('pad-9')));
      await tester.tap(find.byKey(const Key('pad-0')));
      await tester.pump();
      expect(
        tester.widget<Text>(find.byKey(const Key('horizon-share-preview'))).data,
        'Paid by You · Split equally (3) · ₹ 30.00 each',
      );
      expect(find.byKey(const Key('horizon-share-adjust')), findsOneWidget);
    });

    testApp('Phase 4: Empty chat shows Check balances and Settle up navigation chips under Calm Desk', (tester) async {
      await pumpApp(
        tester,
        user: asha,
        legacyNav: false,
        flagsOn: {
          'enableHorizonUi',
          'enableWebTealTheme',
          'enableWebCalmDesk',
          'enableTripGetStarted',
          'enableTripChat',
        },
      );
      final s = await seedTrip(tester);
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/chat');
      await settle(tester, rounds: 14);
      expect(find.byKey(const Key('chat-money-chips')), findsOneWidget);
      expect(find.byKey(const Key('chat-chip-balances')), findsOneWidget);
      expect(find.byKey(const Key('chat-chip-settle')), findsOneWidget);
      await tester.tap(find.byKey(const Key('chat-chip-balances')));
      await settle(tester);
      // Navigates to Balances without posting any chat message.
      expect(find.byKey(const Key('trip-get-started')), findsOneWidget);
    });

    test('rowImpact: lent, owe, even and not involved', () {
      Expense ex({String paidBy = 'me', Map<String, double>? paidBy2, required Map<String, double> shares}) => Expense(
        id: 'e',
        tripId: 't',
        title: 'x',
        amount: 300,
        currency: 'INR',
        category: 'food',
        splitMode: 'equal',
        createdAt: 0,
        updatedAt: 0,
        paidBy: paidBy,
        paidByShares: paidBy2,
        splitMemberIds: shares.keys.toList(),
        resolvedShares: shares,
        date: '2026-11-21',
      );
      expect(rowImpact(ex(shares: {'me': 100, 'a': 100, 'b': 100}), 'me').net, 200);
      expect(rowImpact(ex(paidBy: 'a', shares: {'me': 100, 'a': 100, 'b': 100}), 'me').net, -100);
      expect(rowImpact(ex(paidBy: 'a', shares: {'a': 150, 'b': 150}), 'me').involved, isFalse);
      expect(rowImpact(ex(paidBy2: {'me': 100, 'a': 200}, shares: {'me': 100, 'a': 200}), 'me').net, 0);
    });

    testApp('Spend rows say what each expense means for you', (tester) async {
      await pumpApp(
        tester,
        user: asha,
        flagsOn: {'enableHorizonUi', 'enableTidyExpenses', 'enableWebTealTheme', 'enableWebCalmDesk'},
      );
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/ledger');
      await settle(tester, rounds: 14);
      expect(find.byKey(const Key('row-impact'), skipOffstage: false), findsWidgets);
      expect(
        tester.widget<Text>(find.byKey(const Key('row-impact'), skipOffstage: false).first).data,
        'you lent ₹ 60.00',
      );
    });

    testApp('Add expense opens amount-first: pad, chips, Save each', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}/expenses/new');
      expect(find.byKey(const Key('horizon-amount-first')), findsOneWidget);
      expect(find.text('New expense'), findsOneWidget);
      for (final k in ['2', '4', '0', '0']) {
        await tester.tap(find.byKey(Key('pad-$k')));
      }
      await tester.tap(find.byKey(const Key('pad-back')));
      await tester.tap(find.byKey(const Key('pad-0')));
      await settle(tester, rounds: 2);
      expect(tester.widget<Text>(find.byKey(const Key('horizon-amount'))).data, '₹ 2,400');
      expect(find.text('Equal · 3'), findsOneWidget);
      expect(find.text('You paid'), findsOneWidget);
      expect(find.text('Save · ₹ 800.00 each'), findsOneWidget);

      // Payer chip opens the members sheet.
      await tester.tap(find.byKey(const Key('horizon-chip-payer')));
      await settle(tester);
      await tester.tap(find.byKey(Key('horizon-payer-${s.ben}')));
      await settle(tester);
      expect(find.text('Ben paid'), findsOneWidget);

      await tester.enterText(find.byKey(const Key('title-field')), 'Beach shack lunch');
      await tester.tap(find.byKey(const Key('save')));
      await settle(tester, rounds: 14);
      final c = containerOf(tester);
      final db = c.read(appDatabaseProvider);
      final rows = await real(tester, () => db.select(db.expensesTable).get());
      expect(rows.single.title, 'Beach shack lunch');
      expect(rows.single.amount, 2400);
      expect(rows.single.paidByMemberId, s.ben);
    });

    testApp('Add expense names the trip it goes to', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}/expenses/new');
      expect(tester.widget<Text>(find.byKey(const Key('form-trip-name'))).data, 'to Goa Weekend');
    });

    testApp('Quick add always asks which trip and lists only open trips', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final c = containerOf(tester);
      final s = await seedTrip(tester); // past, no spend → settled, must stay off the list
      final now = DateTime.now();
      String ymd(DateTime d) => d.toIso8601String().substring(0, 10);
      final liveId = await real(
        tester,
        () => c
            .read(tripRepositoryProvider)
            .createTrip(
              name: 'Live Add',
              startDate: ymd(now.subtract(const Duration(days: 1))),
              endDate: ymd(now.add(const Duration(days: 3))),
              baseCurrency: 'INR',
              ownerId: 'u1',
              creatorName: 'Asha',
            ),
      );
      c.read(routerProvider).go('/');
      await settle(tester, rounds: 10);
      await tester.tap(find.byKey(const Key('horizon-action-quick-add')));
      await settle(tester);
      expect(find.text('Add to which trip?'), findsOneWidget);
      expect(find.byKey(Key('quick-add-trip-$liveId')), findsOneWidget);
      expect(find.byKey(Key('quick-add-trip-${s.tripId}')), findsNothing);
      await tester.tap(find.byKey(Key('quick-add-trip-$liveId')));
      await settle(tester, rounds: 10);
      expect(find.byKey(const Key('horizon-amount-first')), findsOneWidget);
      expect(find.text('to Live Add'), findsOneWidget);
    });

    testApp('More details opens the full form; flag off keeps the old form', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}/expenses/new');
      await tester.tap(find.byKey(const Key('horizon-more-details')));
      await settle(tester);
      expect(find.byKey(const Key('horizon-amount-first')), findsNothing);
      expect(find.byKey(const Key('amount-field')), findsOneWidget);
    });

    testApp('flag off: the add form has no amount-first pad', (tester) async {
      await pumpApp(tester, user: asha);
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}/expenses/new');
      expect(find.byKey(const Key('horizon-amount-first')), findsNothing);
      expect(find.byKey(const Key('amount-field')), findsOneWidget);
    });

    testApp('flag off keeps the Calm boarding pass', (tester) async {
      await pumpApp(tester, user: asha);
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await go(tester, '/trip/${s.tripId}/ledger');
      await settle(tester);
      expect(find.byKey(const Key('horizon-position')), findsNothing);
      expect(find.byKey(const Key('sticky-balance')), findsOneWidget);
    });
  });

  group('Horizon phase 3c: Account and States (flag enableHorizonUi)', () {
    testWidgets('theme picker: three tiles, the chosen one selected, taps report the mode', (tester) async {
      String? picked;
      await tester.pumpWidget(_host(HorizonThemePicker(value: 'dark', onChanged: (v) => picked = v), horizon: true));
      expect(find.text('Light'), findsOneWidget);
      expect(find.text('System'), findsOneWidget);
      expect(
        find.byWidgetPredicate((w) => w is Semantics && w.properties.selected == true && w.properties.label == 'Dark'),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('theme-system')));
      expect(picked, 'system');
    });

    testWidgets('empty state uses the tinted tile with Horizon, the gradient circle without', (tester) async {
      const empty = EmptyState(icon: Icons.explore_outlined, title: 'We can not find this trip', subtitle: 'x');
      await tester.pumpWidget(_host(empty, horizon: true));
      expect(find.byKey(const Key('empty-icon-tile')), findsOneWidget);
      await tester.pumpWidget(_host(empty, horizon: false));
      await tester.pumpAndSettle(); // the theme change animates
      expect(find.byKey(const Key('empty-icon-tile')), findsNothing);
    });
  });

  group('Horizon follow-ups: by person, header avatars, cover colour (flag enableHorizonUi)', () {
    Trip trip(String id, String cur) => Trip(
      id: id,
      name: 'Trip $id',
      startDate: '2026-11-20',
      endDate: '2026-11-25',
      baseCurrency: cur,
      ownerId: 'u1',
      joinCode: 'ABC',
      memberIds: ['${id}me', '${id}ben'],
      createdAt: 0,
      updatedAt: 0,
    );
    Expense paid(String trip, String cur, String by, double amount, List<String> split) => Expense(
      id: 'e$trip',
      tripId: trip,
      title: 'x',
      amount: amount,
      currency: cur,
      category: 'food',
      splitMode: 'equal',
      createdAt: 0,
      updatedAt: 0,
      paidBy: by,
      splitMemberIds: split,
      resolvedShares: {for (final m in split) m: amount / split.length},
      date: '2026-11-21',
    );

    test('personNets sums one person across trips and keeps currencies apart', () {
      final nets = personNets(
        userId: 'u1',
        trips: [trip('a', 'INR'), trip('b', 'INR'), trip('c', 'EUR')],
        membersByTrip: {
          for (final id in ['a', 'b', 'c'])
            id: [
              Member(id: '${id}me', name: 'Asha', linkedUserId: 'u1'),
              Member(id: '${id}ben', name: 'Ben', linkedUserId: 'u2'),
            ],
        },
        expensesByTrip: {
          'a': [
            paid('a', 'INR', 'ame', 200, ['ame', 'aben']),
          ], // Ben owes me 100
          'b': [
            paid('b', 'INR', 'bben', 60, ['bme', 'bben']),
          ], // I owe Ben 30
          'c': [
            paid('c', 'EUR', 'cme', 40, ['cme', 'cben']),
          ], // Ben owes me EUR 20
        },
      );
      expect(nets.map((n) => (n.currency, n.net)), [('INR', 70.0), ('EUR', 20.0)]);
      expect(nets.first.name, 'Ben');
      expect(nets.first.trips, unorderedEquals(['Trip a', 'Trip b']));
      expect(personNets(userId: null, trips: const [], membersByTrip: const {}, expensesByTrip: const {}), isEmpty);
    });

    testApp('Balances lists who owes you, by person', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await addExpense(tester, s, amount: 90);
      await go(tester, '/balances');
      expect(find.byKey(const Key('horizon-by-person')), findsOneWidget);
      expect(find.textContaining('owes you'), findsWidgets);
    });

    testApp('trip header shows the crew avatars with Horizon only', (tester) async {
      await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}');
      expect(find.byKey(const Key('trip-header-avatars')), findsOneWidget);
    });

    testApp('header avatars are absent with the flag off', (tester) async {
      await pumpApp(tester, user: asha);
      final s = await seedTrip(tester);
      await go(tester, '/trip/${s.tripId}');
      expect(find.byKey(const Key('trip-header-avatars')), findsNothing);
    });

    testApp('trip colours are remembered on the device and feed the trip tone', (tester) async {
      final app = await pumpApp(tester, user: asha, flagsOn: {'enableHorizonUi'});
      containerOf(tester).read(tripColorsProvider.notifier).set('t1', 'mint');
      expect(app.prefs.getStringList('trips.colors'), ['t1=mint']);
      expect(containerOf(tester).read(tripColorsProvider), {'t1': 'mint'});
      expect(tripTone('t1', 'mint'), BentoTone.mint);
      expect(tripTone('t1', 'bogus'), tripTone('t1')); // an unknown name falls back to the automatic colour
    });
  });
}
