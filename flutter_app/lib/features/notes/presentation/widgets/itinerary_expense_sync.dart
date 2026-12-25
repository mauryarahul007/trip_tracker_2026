import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../domain/models/expense.dart';
import '../../../../domain/models/itinerary_item.dart';
import '../../../expenses/application/expenses_providers.dart';
import '../../application/itinerary_providers.dart';

bool itineraryHasLinkedStops(List<ItineraryItem> activities) =>
    activities.any((a) => a.linkedExpenseId != null && a.linkedExpenseId!.isNotEmpty);

bool itineraryHasEligibleExpenses(List<Expense> expenses) => expenses.any(
  (e) =>
      e.deletedAt == null &&
      !e.isSettlementEntry &&
      e.approvalStatus != 'pending_approval' &&
      e.title.trim().isNotEmpty,
);

/// Runs Build / Refresh sync and shows a short snackbar summary.
Future<void> syncItineraryFromTripExpenses({
  required WidgetRef ref,
  required BuildContext context,
  required String tripId,
}) async {
  final expenses = ref.read(tripExpensesProvider(tripId)).value ?? const <Expense>[];
  final result = await ref.read(tripItineraryProvider(tripId).notifier).syncFromExpenses(expenses);
  if (!context.mounted) return;
  final message = !result.changed
      ? 'Plan is up to date'
      : [
          if (result.added > 0) 'Added ${result.added}',
          if (result.updated > 0) 'Updated ${result.updated}',
          if (result.removed > 0) 'Removed ${result.removed}',
        ].join(' · ');
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
}
