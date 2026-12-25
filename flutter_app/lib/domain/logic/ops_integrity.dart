import '../models/expense.dart';

/// The fleet financial integrity scan (web Tools page). Report only: nothing here rewrites money data.
class IntegrityIssue {
  const IntegrityIssue({required this.expenseId, required this.tripId, required this.title, required this.detail});

  final String expenseId;
  final String tripId;
  final String title;
  final String detail;
}

/// Flags expenses whose split shares miss the amount by more than 0.05, or whose category is unknown.
List<IntegrityIssue> scanIntegrity(List<Expense> expenses, Set<String> knownCategoryIds) {
  final out = <IntegrityIssue>[];
  for (final e in expenses) {
    void add(String detail) =>
        out.add(IntegrityIssue(expenseId: e.id, tripId: e.tripId, title: e.title, detail: detail));
    if (e.resolvedShares.isNotEmpty) {
      final sum = e.resolvedShares.values.fold(0.0, (a, b) => a + b);
      final diff = (sum - e.amount).abs();
      if (diff > 0.05) {
        add(
          'Split shares total ${sum.toStringAsFixed(2)} vs amount ${e.amount.toStringAsFixed(2)} '
          '(off by ${diff.toStringAsFixed(2)})',
        );
      }
    }
    // Settlements carry their own marker category, which is not in the category list.
    if (!e.isSettlement && e.category.isNotEmpty && !knownCategoryIds.contains(e.category)) {
      add('Missing category "${e.category}"');
    }
  }
  return out;
}
