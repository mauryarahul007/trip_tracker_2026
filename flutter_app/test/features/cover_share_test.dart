import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/domain/logic/cover_share.dart';
import 'package:trip_tracker/domain/logic/settle_up.dart';
import 'package:trip_tracker/features/expenses/application/expenses_providers.dart';
import 'package:trip_tracker/features/expenses/presentation/widgets/settle_sheet.dart';

import '../support/pump_app.dart';
import '../support/seed.dart';

void main() {
  test('planCover moves the balance to the takers, to the cent', () {
    expect(planCover('b', -2000, ['a']), [(fromId: 'b', toId: 'a', amount: 2000.0)]);
    expect(planCover('b', 500, ['a']), [(fromId: 'a', toId: 'b', amount: 500.0)]);
    expect(
      [
        for (final m in planCover('x', -100, ['a', 'b', 'c', 'x'])) m.amount,
      ],
      [33.34, 33.33, 33.33],
    );
    expect(planCover('b', 0, ['a']), isEmpty);
  });

  group('archiving someone with an open balance', () {
    Future<(Seed, String, String)> open(WidgetTester tester) async {
      await pumpApp(tester, user: asha, legacyNav: true);
      final s = await seedTrip(tester);
      await addExpense(tester, s, title: 'Scuba', amount: 90);
      containerOf(tester).read(routerProvider).go('/trip/${s.tripId}/members');
      await settle(tester, rounds: 12);
      final balances = containerOf(tester).read(tripSettlementProvider(s.tripId))!.balances;
      final debtor = balances.firstWhere((b) => b.balance < 0);
      final payer = balances.firstWhere((b) => b.balance > 0);
      return (s, debtor.memberId, payer.memberId);
    }

    double balanceOf(WidgetTester tester, Seed s, String id) =>
        containerOf(tester)
            .read(tripSettlementProvider(s.tripId))!
            .balances
            .firstWhere((b) => b.memberId == id)
            .balance;

    Future<void> archive(WidgetTester tester, String memberId) async {
      await tester.tap(find.byKey(Key('member-actions-$memberId')));
      await settle(tester, rounds: 6);
      await tester.tap(find.byKey(Key('member-archive-$memberId')));
      await settle(tester, rounds: 8);
    }

    testApp('asks who covers, records it and leaves the leaver square', (tester) async {
      final (s, debtor, payer) = await open(tester);
      final owed = -balanceOf(tester, s, debtor);
      final before = balanceOf(tester, s, payer);
      await archive(tester, debtor);
      expect(find.byKey(const Key('cover-share')), findsOneWidget);
      await tester.tap(find.byKey(Key('cover-$payer')));
      await settle(tester, rounds: 2);
      await tester.tap(find.byKey(const Key('cover-confirm')));
      await settle(tester, rounds: 14);
      expect(balanceOf(tester, s, debtor), closeTo(0, 0.01));
      expect(balanceOf(tester, s, payer), closeTo(before - owed, 0.01));
      final members = await real(
        tester,
        () => containerOf(tester).read(memberRepositoryProvider).watchMembers(s.tripId).first,
      );
      expect(members.firstWhere((m) => m.id == debtor).archived, isTrue);
    });

    testApp('Cancel changes nothing', (tester) async {
      final (s, debtor, _) = await open(tester);
      final owed = balanceOf(tester, s, debtor);
      await archive(tester, debtor);
      await tester.tap(find.text('Cancel'));
      await settle(tester, rounds: 8);
      expect(balanceOf(tester, s, debtor), owed);
      final members = await real(
        tester,
        () => containerOf(tester).read(memberRepositoryProvider).watchMembers(s.tripId).first,
      );
      expect(members.firstWhere((m) => m.id == debtor).archived, isFalse);
    });
  });

  testApp('a non-owner settling with a deleted person can choose who covers it', (tester) async {
    final calls = <(String, List<RemovedEntry>)>[];
    await pumpApp(
      tester,
      user: asha,
      legacyNav: true,
      overrides: [
        // Not the owner: this is a trip they joined.
        isTripAdminProvider.overrideWith((ref, tripId) => false),
        settleRemovedMemberProvider.overrideWithValue(({
          required tripId,
          required memberId,
          required date,
          required entries,
        }) async {
          calls.add((memberId, entries));
        }),
      ],
    );
    final s = await seedTrip(tester);
    await addExpense(tester, s, title: 'Scuba', amount: 90);
    final container = containerOf(tester);
    await real(tester, () => container.read(memberRepositoryProvider).deleteMember(s.cara));
    container.read(routerProvider).go('/trip/${s.tripId}/expenses');
    await settle(tester, rounds: 12);
    expect(container.read(isTripAdminProvider(s.tripId)), isFalse);
    final gone = container.read(tripSettlementProvider(s.tripId))!.transfers.firstWhere(involvesRemovedMember);
    expect(gone.toMemberId, s.me);
    unawaited(
      showSettleSheet(
        context: tester.element(find.byType(Scaffold).first),
        tripId: s.tripId,
        currency: 'INR',
        transfer: gone,
      ),
    );
    await settle(tester, rounds: 8);
    await tester.tap(find.byKey(const Key('settle-confirm')));
    await settle(tester, rounds: 8);
    expect(find.byKey(const Key('cover-share')), findsOneWidget);
    await tester.tap(find.byKey(Key('cover-${s.ben}')));
    await settle(tester, rounds: 2);
    await tester.tap(find.byKey(const Key('cover-confirm')));
    await settle(tester, rounds: 10);
    expect(calls.single.$1, s.cara);
    final entry = calls.single.$2.single;
    expect((entry.from, entry.to), (s.cara, s.ben));
    expect(entry.title, contains("covers Former member's share"));
  });
}
