import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/domain/logic/ops_integrity.dart';
import 'package:trip_tracker/domain/models/expense.dart';

Expense expense(String id, {double amount = 100, Map<String, double>? shares, String category = 'cat-food'}) =>
    Expense.fromJson({
      'id': id,
      'tripId': 't1',
      'title': 'Lunch $id',
      'amount': amount,
      'currency': 'INR',
      'category': category,
      'date': '2026-10-01',
      'paidBy': 'm1',
      'splitMode': 'equal',
      'splitMemberIds': ['m1'],
      'resolvedShares': shares ?? {'m1': amount},
      'createdAt': 0,
      'updatedAt': 0,
    });

void main() {
  test('flags only bad split totals and unknown categories', () {
    final issues = scanIntegrity(
      [
        expense('ok', shares: {'m1': 50, 'm2': 50.02}),
        expense('split', shares: {'m1': 40}),
        expense('cat', category: 'cat-gone'),
      ],
      {'cat-food'},
    );
    expect(issues.map((i) => i.expenseId), ['split', 'cat']);
    expect(issues.first.detail, contains('off by 60.00'));
  });
}
