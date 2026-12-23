import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/storage/prefs.dart';
import '../../../data/providers.dart';
import '../../../data/repositories/drift_repositories.dart';
import '../../../domain/logic/itinerary_from_expenses.dart';
import '../../../domain/models/expense.dart';
import '../../../domain/models/itinerary_item.dart';

/// The trip's shared plan. The state holds the stops on it; removed ones stay in the store only.
class TripItineraryNotifier extends Notifier<List<ItineraryItem>> {
  TripItineraryNotifier(this.tripId);
  final String tripId;

  String get _legacyKey => 'trip.itinerary.$tripId';

  DriftItineraryRepository get _repo => ref.read(itineraryRepositoryProvider);
  int get _now => DateTime.now().millisecondsSinceEpoch;

  @override
  List<ItineraryItem> build() {
    final sub = _repo.watch(tripId).listen((all) => state = _onPlan(all));
    ref.onDispose(sub.cancel);
    unawaited(_importLegacy());
    return const [];
  }

  static List<ItineraryItem> _onPlan(List<ItineraryItem> all) => [
    for (final i in all)
      if (i.deletedAt == null) i,
  ];

  /// Stops an earlier version saved on this device only: shared once, then the old copy is dropped.
  Future<void> _importLegacy() async {
    final prefs = ref.read(sharedPreferencesProvider);
    final raw = prefs.getString(_legacyKey);
    if (raw == null || raw.isEmpty) return;
    final List<ItineraryItem> old;
    try {
      old = [for (final e in jsonDecode(raw) as List) ItineraryItem.fromJson(e as Map<String, dynamic>)];
    } catch (_) {
      return; // unreadable: leave it where it is
    }
    await _repo.importLegacy(tripId, old);
    if ((await _repo.all(tripId)).isNotEmpty) await prefs.remove(_legacyKey);
  }

  Future<void> _save(List<ItineraryItem> items) async {
    if (items.isEmpty) return;
    final changed = {for (final i in items) i.id: i};
    // Shown at once; the store's stream confirms it.
    state = _onPlan([for (final i in state) changed.remove(i.id) ?? i, ...changed.values]);
    await _repo.save(items);
  }

  Future<ItineraryItem> add({
    required String date,
    String? time,
    required String title,
    String category = 'activity',
    String? location,
    String? notes,
    double? costEstimate,
    String? linkedExpenseId,
  }) async {
    final now = _now;
    final item = ItineraryItem(
      id: const Uuid().v4(),
      tripId: tripId,
      date: date,
      time: time,
      title: title,
      category: category,
      location: location,
      notes: notes,
      costEstimate: costEstimate,
      linkedExpenseId: linkedExpenseId,
      createdAt: now,
      updatedAt: now,
    );
    await _save([item]);
    return item;
  }

  /// Build or refresh expense-linked activities. Manual (unlinked) stops are preserved. With no linked stop on the
  /// plan this is a Build, which brings back ones removed earlier; a Refresh leaves those removed.
  Future<ItineraryExpenseSyncResult> syncFromExpenses(List<Expense> expenses) async {
    final existing = await _repo.all(tripId);
    final result = syncItineraryFromExpenses(
      expenses: expenses,
      existing: existing,
      tripId: tripId,
      nowMs: _now,
      revive: !existing.any((i) => i.deletedAt == null && i.linkedExpenseId != null),
    );
    await _save(result.writes);
    return result;
  }

  Future<void> update(
    String id, {
    String? title,
    String? date,
    String? time,
    String? category,
    String? location,
    String? notes,
    double? costEstimate,
  }) => _save([
    for (final i in state)
      if (i.id == id)
        i.copyWith(
          title: title,
          date: date,
          time: time,
          category: category,
          location: location,
          notes: notes,
          costEstimate: costEstimate,
          updatedAt: _now,
        ),
  ]);

  Future<void> toggle(String id) => _save([
    for (final i in state)
      if (i.id == id) i.copyWith(completed: !i.completed, updatedAt: _now),
  ]);

  /// Removes stops and returns them, so [restore] can undo it.
  Future<List<ItineraryItem>> _remove(bool Function(ItineraryItem) test) async {
    final gone = state.where(test).toList();
    final now = _now;
    await _save([for (final i in gone) i.markDeleted(now, now: now)]);
    return gone;
  }

  Future<List<ItineraryItem>> delete(String id) => _remove((i) => i.id == id);

  Future<List<ItineraryItem>> removeFromExpenses() => _remove((i) => i.linkedExpenseId != null);

  Future<List<ItineraryItem>> clearAll() => _remove((i) => true);

  Future<void> restore(List<ItineraryItem> items) => _save([for (final i in items) i.markDeleted(null, now: _now)]);
}

final tripItineraryProvider = NotifierProvider.family<TripItineraryNotifier, List<ItineraryItem>, String>(
  TripItineraryNotifier.new,
);
