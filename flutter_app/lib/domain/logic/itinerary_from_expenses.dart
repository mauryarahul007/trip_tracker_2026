import '../models/expense.dart';
import '../models/itinerary_item.dart';

/// Result of syncing itinerary activities from trip expenses.
class ItineraryExpenseSyncResult {
  const ItineraryExpenseSyncResult({
    required this.activities,
    required this.added,
    required this.updated,
    required this.removed,
  });

  final List<ItineraryItem> activities;
  final int added;
  final int updated;
  final int removed;

  bool get changed => added > 0 || updated > 0 || removed > 0;
}

/// Maps expense category ids (and legacy short names) to itinerary categories.
String itineraryCategoryFromExpense(String expenseCategory) {
  final id = expenseCategory.trim().toLowerCase();
  return switch (id) {
    'cat-food' || 'food' => 'food',
    'cat-stay' || 'stay' || 'lodging' => 'lodging',
    'cat-travel' || 'travel' || 'transport' => 'transport',
    'cat-activities' || 'activities' || 'sightseeing' => 'sightseeing',
    'cat-shopping' || 'shopping' => 'other',
    'cat-misc' || 'misc' => 'other',
    _ => 'other',
  };
}

String? _locationLabel(Expense e) {
  final loc = e.location;
  if (loc == null) return null;
  final name = (loc.placeName ?? loc.pendingName)?.trim();
  if (name == null || name.isEmpty) return null;
  return name;
}

bool _isEligibleExpense(Expense e) {
  if (e.deletedAt != null) return false;
  if (e.isSettlementEntry) return false;
  if (e.approvalStatus == 'pending_approval') return false;
  return e.title.trim().isNotEmpty;
}

ItineraryItem _itemFromExpense({
  required Expense expense,
  required String tripId,
  required int nowMs,
  required String id,
  bool completed = false,
  String? time,
  String? notes,
}) {
  return ItineraryItem(
    id: id,
    tripId: tripId,
    date: expense.date,
    time: time,
    title: expense.title.trim(),
    category: itineraryCategoryFromExpense(expense.category),
    location: _locationLabel(expense),
    notes: notes,
    completed: completed,
    costEstimate: expense.amount,
    linkedExpenseId: expense.id,
    createdAt: nowMs,
    updatedAt: nowMs,
  );
}

/// Syncs expense-linked itinerary activities from [expenses].
///
/// - Non-settlement, non-deleted expenses become / update linked activities.
/// - Linked activities whose expense disappeared are removed.
/// - Unlinked (manual) activities are preserved unchanged.
/// - On update: title/date/category/location/cost overwritten; id, completed, time, notes kept.
ItineraryExpenseSyncResult syncItineraryFromExpenses({
  required List<Expense> expenses,
  required List<ItineraryItem> existing,
  required String tripId,
  required int nowMs,
  required String Function() newId,
}) {
  final eligible = [for (final e in expenses) if (_isEligibleExpense(e)) e];

  final manual = <ItineraryItem>[];
  final linkedByExpense = <String, ItineraryItem>{};
  for (final item in existing) {
    final link = item.linkedExpenseId;
    if (link == null || link.isEmpty) {
      manual.add(item);
      continue;
    }
    // Keep first linked stop per expense id.
    linkedByExpense.putIfAbsent(link, () => item);
  }

  var added = 0;
  var updated = 0;
  final nextLinked = <ItineraryItem>[];

  for (final expense in eligible) {
    final prev = linkedByExpense.remove(expense.id);
    if (prev == null) {
      nextLinked.add(
        _itemFromExpense(
          expense: expense,
          tripId: tripId,
          nowMs: nowMs,
          id: newId(),
        ),
      );
      added++;
      continue;
    }

    final nextCategory = itineraryCategoryFromExpense(expense.category);
    final nextLocation = _locationLabel(expense);
    final nextTitle = expense.title.trim();
    final changed =
        prev.title != nextTitle ||
        prev.date != expense.date ||
        prev.category != nextCategory ||
        prev.location != nextLocation ||
        (prev.costEstimate ?? double.nan) != expense.amount;

    if (!changed) {
      nextLinked.add(prev);
      continue;
    }

    nextLinked.add(
      ItineraryItem(
        id: prev.id,
        tripId: prev.tripId,
        date: expense.date,
        time: prev.time,
        title: nextTitle,
        category: nextCategory,
        location: nextLocation,
        notes: prev.notes,
        completed: prev.completed,
        costEstimate: expense.amount,
        linkedExpenseId: expense.id,
        createdAt: prev.createdAt,
        updatedAt: nowMs,
      ),
    );
    updated++;
  }

  // Remaining linked items whose expenses are gone.
  final removed = linkedByExpense.length;

  nextLinked.sort((a, b) {
    final c = a.date.compareTo(b.date);
    return c != 0 ? c : a.title.compareTo(b.title);
  });

  return ItineraryExpenseSyncResult(
    activities: [...manual, ...nextLinked],
    added: added,
    updated: updated,
    removed: removed,
  );
}
