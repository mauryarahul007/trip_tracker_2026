import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/storage/prefs.dart';
import '../../../data/providers.dart';
import '../../trip_details/application/trip_nav.dart' show tripProvider;

/// The shared trip budget (trips.budget, migration 0125), saved on the server through the offline queue so it
/// survives a reinstall and shows on every device. 0 = none set.
///
/// Budgets set before 0125 lived only in SharedPreferences (`trip.budget.<id>`): the first time the trip loads with
/// no server budget, that value is uploaded once, then the server wins.
class TripBudgetNotifier extends Notifier<double> {
  TripBudgetNotifier(this.tripId);
  final String tripId;

  String get _legacyKey => 'trip.budget.$tripId';
  String get _migratedKey => 'trip.budget.synced.$tripId';

  @override
  double build() {
    final trip = ref.watch(tripProvider(tripId)).value;
    final prefs = ref.read(sharedPreferencesProvider);
    final legacy = prefs.getDouble(_legacyKey) ?? 0;
    if (trip == null) return legacy; // still loading: show what this device had
    if (trip.budget > 0) {
      if (legacy > 0 || prefs.getBool(_migratedKey) != true) unawaited(_markMigrated());
      return trip.budget;
    }
    if (legacy > 0 && prefs.getBool(_migratedKey) != true) {
      unawaited(Future.microtask(() => set(legacy)));
      return legacy;
    }
    return 0;
  }

  Future<void> _markMigrated() async {
    final prefs = ref.read(sharedPreferencesProvider);
    await prefs.setBool(_migratedKey, true);
    await prefs.remove(_legacyKey);
  }

  Future<void> set(double value) async {
    final clean = value <= 0 ? 0.0 : value;
    state = clean;
    await ref.read(tripRepositoryProvider).setBudget(tripId, clean);
    await _markMigrated();
  }
}

final tripBudgetProvider = NotifierProvider.family<TripBudgetNotifier, double, String>(TripBudgetNotifier.new);
