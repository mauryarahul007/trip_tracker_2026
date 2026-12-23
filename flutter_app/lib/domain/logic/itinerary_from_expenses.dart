import '../models/expense.dart';
import '../models/itinerary_item.dart';

/// Result of syncing itinerary activities from trip expenses.
class ItineraryExpenseSyncResult {
  const ItineraryExpenseSyncResult({
    required this.activities,
    required this.writes,
    required this.added,
    required this.updated,
    required this.removed,
  });

  /// The stops on the plan afterwards (removed ones left out).
  final List<ItineraryItem> activities;

  /// Only the records that changed, to save and share.
  final List<ItineraryItem> writes;
  final int added;
  final int updated;
  final int removed;

  bool get changed => added > 0 || updated > 0 || removed > 0;
}

/// One id per expense, so two people building the plan end up with one stop.
String itineraryIdForExpense(String expenseId) => 'x-$expenseId';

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
  if (e.excludeFromTotals) return false; // personal: the plan is shared with the whole trip
  if (e.approvalStatus == 'pending_approval') return false;
  return e.title.trim().isNotEmpty;
}

/// Syncs expense-linked itinerary activities from [expenses].
///
/// - Shared expenses (not settlements, deleted, pending or personal) become / update linked activities.
/// - Linked activities whose expense disappeared are removed.
/// - Unlinked (manual) activities are preserved unchanged.
/// - On update: title/date/category/location/cost overwritten; id, completed, time, notes kept.
/// - A stop someone removed stays removed, unless [revive] (an explicit Build).
///
/// [existing] includes removed records.
ItineraryExpenseSyncResult syncItineraryFromExpenses({
  required List<Expense> expenses,
  required List<ItineraryItem> existing,
  required String tripId,
  required int nowMs,
  bool revive = false,
}) {
  final manual = <ItineraryItem>[];
  final linkedByExpense = <String, ItineraryItem>{};
  for (final item in existing) {
    final link = item.linkedExpenseId;
    if (link == null || link.isEmpty) {
      if (item.deletedAt == null) manual.add(item);
      continue;
    }
    // One stop per expense; a live one wins over a removed one.
    final seen = linkedByExpense[link];
    if (seen == null || seen.deletedAt != null) linkedByExpense[link] = item;
  }

  var added = 0;
  var updated = 0;
  var removed = 0;
  final nextLinked = <ItineraryItem>[];
  final writes = <ItineraryItem>[];

  for (final expense in expenses.where(_isEligibleExpense)) {
    final prev = linkedByExpense.remove(expense.id);
    if (prev != null && prev.deletedAt != null && !revive) continue;
    final next = ItineraryItem(
      id: prev?.id ?? itineraryIdForExpense(expense.id),
      tripId: tripId,
      date: expense.date,
      time: prev?.time,
      title: expense.title.trim(),
      category: itineraryCategoryFromExpense(expense.category),
      location: _locationLabel(expense),
      notes: prev?.notes,
      completed: prev?.completed ?? false,
      costEstimate: expense.amount,
      linkedExpenseId: expense.id,
      createdAt: prev?.createdAt ?? nowMs,
      updatedAt: nowMs,
    );
    if (prev == null || prev.deletedAt != null) {
      added++;
    } else if (prev.title != next.title ||
        prev.date != next.date ||
        prev.category != next.category ||
        prev.location != next.location ||
        prev.costEstimate != next.costEstimate) {
      updated++;
    } else {
      nextLinked.add(prev);
      continue;
    }
    nextLinked.add(next);
    writes.add(next);
  }

  // Live linked stops whose expense is gone (or turned personal).
  for (final item in linkedByExpense.values) {
    if (item.deletedAt != null) continue;
    writes.add(item.markDeleted(nowMs, now: nowMs, unlink: true));
    removed++;
  }

  nextLinked.sort((a, b) {
    final c = a.date.compareTo(b.date);
    return c != 0 ? c : a.title.compareTo(b.title);
  });

  return ItineraryExpenseSyncResult(
    activities: [...manual, ...nextLinked],
    writes: writes,
    added: added,
    updated: updated,
    removed: removed,
  );
}
