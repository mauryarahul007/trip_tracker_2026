import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/domain/logic/itinerary_from_expenses.dart';
import 'package:trip_tracker/domain/models/expense.dart';
import 'package:trip_tracker/domain/models/itinerary_item.dart';

Expense _exp({
  required String id,
  required String title,
  String category = 'cat-food',
  String date = '2026-10-12',
  double amount = 100,
  bool settlement = false,
  int? deletedAt,
  ExpenseLocation? location,
}) {
  return Expense(
    id: id,
    tripId: 't1',
    title: title,
    amount: amount,
    currency: 'INR',
    category: category,
    date: date,
    paidBy: 'm1',
    splitMode: 'equal',
    splitMemberIds: const ['m1'],
    resolvedShares: {'m1': amount},
    isSettlement: settlement,
    location: location,
    deletedAt: deletedAt,
    createdAt: 1000,
    updatedAt: 1000,
  );
}

void main() {
  test('maps expense categories to itinerary categories', () {
    expect(itineraryCategoryFromExpense('cat-food'), 'food');
    expect(itineraryCategoryFromExpense('cat-stay'), 'lodging');
    expect(itineraryCategoryFromExpense('cat-travel'), 'transport');
    expect(itineraryCategoryFromExpense('cat-activities'), 'sightseeing');
    expect(itineraryCategoryFromExpense('cat-misc'), 'other');
  });

  test('first build creates a stop per eligible expense', () {
    final expenses = [
      _exp(id: 'e1', title: 'Lunch', category: 'cat-food'),
      _exp(id: 'e2', title: 'Taxi', category: 'cat-travel', amount: 40),
      _exp(id: 'e3', title: 'Hotel', category: 'cat-stay', amount: 2000),
    ];
    final result = syncItineraryFromExpenses(expenses: expenses, existing: const [], tripId: 't1', nowMs: 5000);
    expect(result.added, 3);
    expect(result.updated, 0);
    expect(result.removed, 0);
    expect(result.activities.length, 3);
    expect(result.activities.map((a) => a.linkedExpenseId).toSet(), {'e1', 'e2', 'e3'});
    expect(result.activities.firstWhere((a) => a.linkedExpenseId == 'e1').category, 'food');
    expect(result.activities.firstWhere((a) => a.linkedExpenseId == 'e2').category, 'transport');
    expect(result.activities.firstWhere((a) => a.linkedExpenseId == 'e3').category, 'lodging');
  });

  test('skips settlements and deleted expenses', () {
    final result = syncItineraryFromExpenses(
      expenses: [
        _exp(id: 'e1', title: 'Lunch'),
        _exp(id: 'e2', title: 'Pay Ben', settlement: true),
        _exp(id: 'e3', title: 'Settlement: Cara'),
        _exp(id: 'e4', title: 'Gone', deletedAt: 99),
      ],
      existing: const [],
      tripId: 't1',
      nowMs: 5000,
    );
    expect(result.added, 1);
    expect(result.activities.single.linkedExpenseId, 'e1');
  });

  test('refresh adds only new expenses', () {
    final first = syncItineraryFromExpenses(
      expenses: [
        _exp(id: 'e1', title: 'A'),
        _exp(id: 'e2', title: 'B'),
        _exp(id: 'e3', title: 'C'),
      ],
      existing: const [],
      tripId: 't1',
      nowMs: 1000,
    );
    final second = syncItineraryFromExpenses(
      expenses: [
        _exp(id: 'e1', title: 'A'),
        _exp(id: 'e2', title: 'B'),
        _exp(id: 'e3', title: 'C'),
        _exp(id: 'e4', title: 'D'),
      ],
      existing: first.activities,
      tripId: 't1',
      nowMs: 2000,
    );
    expect(second.added, 1);
    expect(second.updated, 0);
    expect(second.removed, 0);
    expect(second.activities.length, 4);
    expect(
      second.activities.where((a) => a.linkedExpenseId == 'e1').single.id,
      first.activities.where((a) => a.linkedExpenseId == 'e1').single.id,
    );
  });

  test('refresh updates linked stop when expense title changes', () {
    final built = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'Old name', amount: 50)],
      existing: const [],
      tripId: 't1',
      nowMs: 1000,
    );
    final prev = built.activities.single;
    final refreshed = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'New name', amount: 75)],
      existing: built.activities,
      tripId: 't1',
      nowMs: 2000,
    );
    expect(refreshed.added, 0);
    expect(refreshed.updated, 1);
    expect(refreshed.removed, 0);
    final next = refreshed.activities.single;
    expect(next.id, prev.id);
    expect(next.title, 'New name');
    expect(next.costEstimate, 75);
  });

  test('refresh removes linked stop when expense deleted', () {
    final built = syncItineraryFromExpenses(
      expenses: [
        _exp(id: 'e1', title: 'Keep'),
        _exp(id: 'e2', title: 'Drop'),
      ],
      existing: const [],
      tripId: 't1',
      nowMs: 1000,
    );
    final refreshed = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'Keep')],
      existing: built.activities,
      tripId: 't1',
      nowMs: 2000,
    );
    expect(refreshed.removed, 1);
    expect(refreshed.activities.length, 1);
    expect(refreshed.activities.single.linkedExpenseId, 'e1');
  });

  test('manual unlinked activity survives refresh', () {
    const manual = ItineraryItem(
      id: 'manual-1',
      tripId: 't1',
      date: '2026-10-13',
      title: 'Sunrise hike',
      category: 'activity',
      createdAt: 1,
      updatedAt: 1,
    );
    final built = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'Lunch')],
      existing: const [manual],
      tripId: 't1',
      nowMs: 1000,
    );
    expect(built.activities.any((a) => a.id == 'manual-1'), isTrue);
    expect(built.added, 1);

    final refreshed = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'Lunch')],
      existing: built.activities,
      tripId: 't1',
      nowMs: 2000,
    );
    expect(refreshed.activities.any((a) => a.id == 'manual-1'), isTrue);
    expect(refreshed.added, 0);
  });

  test('preserves completed and notes on update', () {
    final built = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'Cafe')],
      existing: const [],
      tripId: 't1',
      nowMs: 1000,
    );
    final marked = built.activities.single.copyWith(completed: true, notes: 'bring cash', time: '09:30');
    final refreshed = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'Cafe updated', amount: 120)],
      existing: [marked],
      tripId: 't1',
      nowMs: 2000,
    );
    final next = refreshed.activities.single;
    expect(next.completed, isTrue);
    expect(next.notes, 'bring cash');
    expect(next.time, '09:30');
    expect(next.title, 'Cafe updated');
  });

  test('uses place name for location when geotagged', () {
    final result = syncItineraryFromExpenses(
      expenses: [
        _exp(
          id: 'e1',
          title: 'Dinner',
          location: const ExpenseLocation(lat: 1, lng: 2, placeName: 'Gangtok Bazaar'),
        ),
      ],
      existing: const [],
      tripId: 't1',
      nowMs: 1000,
    );
    expect(result.activities.single.location, 'Gangtok Bazaar');
  });

  test('two people building get the same stop id', () {
    final a = syncItineraryFromExpenses(
      expenses: [_exp(id: 'e1', title: 'Lunch')],
      existing: const [],
      tripId: 't1',
      nowMs: 1,
    );
    expect(a.activities.single.id, 'x-e1');
  });

  test('a removed stop stays removed on refresh and returns on build', () {
    final expenses = [_exp(id: 'e1', title: 'Lunch')];
    final built = syncItineraryFromExpenses(expenses: expenses, existing: const [], tripId: 't1', nowMs: 1);
    final gone = built.activities.single.markDeleted(2, now: 2);

    final refreshed = syncItineraryFromExpenses(expenses: expenses, existing: [gone], tripId: 't1', nowMs: 3);
    expect(refreshed.activities, isEmpty);
    expect(refreshed.writes, isEmpty);

    final rebuilt = syncItineraryFromExpenses(
      expenses: expenses,
      existing: [gone],
      tripId: 't1',
      nowMs: 4,
      revive: true,
    );
    expect(rebuilt.added, 1);
    expect(rebuilt.activities.single.deletedAt, isNull);
  });

  test('a stop whose expense went away comes back if the expense does', () {
    final expenses = [_exp(id: 'e1', title: 'Lunch')];
    final built = syncItineraryFromExpenses(expenses: expenses, existing: const [], tripId: 't1', nowMs: 1);
    final removed = syncItineraryFromExpenses(expenses: const [], existing: built.activities, tripId: 't1', nowMs: 2);
    expect(removed.removed, 1);
    expect(removed.writes.single.deletedAt, 2);

    final back = syncItineraryFromExpenses(expenses: expenses, existing: removed.writes, tripId: 't1', nowMs: 3);
    expect(back.activities.single.id, 'x-e1');
  });

  test('personal expenses stay off the shared plan', () {
    final personal = _exp(id: 'e1', title: 'Gift').copyWith(excludeFromTotals: true);
    final result = syncItineraryFromExpenses(expenses: [personal], existing: const [], tripId: 't1', nowMs: 1);
    expect(result.activities, isEmpty);
  });
}
