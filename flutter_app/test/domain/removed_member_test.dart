import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/domain/logic/member_roles.dart';
import 'package:trip_tracker/domain/logic/settle_up.dart';
import 'package:trip_tracker/domain/logic/settlement.dart';
import 'package:trip_tracker/domain/logic/trip_list_money.dart';
import 'package:trip_tracker/domain/models/expense.dart';
import 'package:trip_tracker/domain/models/member.dart';
import 'package:trip_tracker/domain/models/trip.dart';

// Two bills still split with someone who was removed: B paid them, and had netted that into what B paid A.
const trip = Trip(
  id: 't',
  name: 'Himachal',
  startDate: '2026-08-10',
  endDate: '2026-08-14',
  baseCurrency: 'INR',
  ownerId: 'u',
  joinCode: 'ABC',
  memberIds: ['a', 'b'],
  createdAt: 0,
  updatedAt: 0,
);

Member member(String id, String name) =>
    Member.fromJson({'id': id, 'name': name, 'tripId': 't', 'linkedUserId': 'u-$id'});

Expense bill(String id, String paidBy, double amount, Map<String, double> shares) => Expense.fromJson({
  'id': id,
  'tripId': 't',
  'title': id,
  'amount': amount,
  'currency': 'INR',
  'category': 'cat-misc',
  'date': '2026-08-14',
  'paidBy': paidBy,
  'splitMode': 'equal',
  'splitMemberIds': shares.keys.toList(),
  'resolvedShares': shares,
  'createdAt': 0,
  'updatedAt': 0,
});

void main() {
  final members = [member('a', 'Asha'), member('b', 'Bala')];
  final byId = {for (final m in members) m.id: m};
  final expenses = [
    bill('flight', 'a', 4000, {'a': 2000, 'b': 2000}),
    bill('food', 'b', 4000, {'b': 2000, 'gone': 2000}),
  ];

  for (final simplify in [true, false]) {
    test('a removed member still owes their share (simplify $simplify)', () {
      final r = calculateSettlements(trip, byId, expenses, const [], simplify);
      expect(
        [for (final b in r.balances) (b.name, b.balance)],
        [('Asha', 2000.0), ('Bala', 0.0), (removedMemberName, -2000.0)],
      );
      expect(r.transfers, isNotEmpty);
    });
  }

  test('the trip reads unsettled everywhere, and that payment cannot be recorded', () {
    expect(tripHasOpenSettle(trip, members, expenses), isTrue);
    expect(myTripNet('u-a', trip, members, expenses).net, 2000);
    final transfer = calculateSettlements(trip, byId, expenses).transfers.single;
    expect(involvesRemovedMember(transfer), isTrue);
    expect(planSettlement(transfer, amount: 10, currency: 'INR', date: '2026-08-15'), isNull);
  });

  test('a share on a bill blocks deleting the member', () {
    expect(memberOnAnyExpense('gone', expenses), isTrue);
  });
}
