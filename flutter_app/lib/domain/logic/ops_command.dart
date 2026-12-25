import '../models/admin_fleet.dart';
import '../models/expense.dart';
import 'currency.dart';
import 'settlement.dart';

/// Command Center maths, after the web `AdminCommandCenterPage`. All money is converted to the fleet's most
/// common trip currency with the offline fallback rates. Empty periods stay at zero: no sample figures.

const commandTimeframes = ['7D', '30D', '90D', 'YTD'];

typedef SpendBucket = ({String label, double value, int count});

class CommandMetrics {
  const CommandMetrics({
    required this.currency,
    required this.spend,
    required this.avgTicket,
    required this.weekSpend,
    required this.weekCount,
    required this.outstanding,
    required this.settledTrips,
    required this.liveTrips,
    required this.topCategories,
  });

  final String currency;
  final double spend;
  final double avgTicket;
  final double weekSpend;
  final int weekCount;

  /// Money still owed across live trips.
  final double outstanding;
  final int settledTrips;
  final int liveTrips;

  /// Category id and its share of all spend, largest first.
  final List<({String id, double amount, int pct})> topCategories;
}

String primaryCurrency(FleetData d) {
  final counts = <String, int>{};
  for (final f in d.trips) {
    final c = f.trip.baseCurrency.toUpperCase();
    counts[c] = (counts[c] ?? 0) + 1;
  }
  if (counts.isEmpty) return 'INR';
  return (counts.entries.toList()..sort((a, b) => b.value.compareTo(a.value))).first.key;
}

List<({Expense expense, double value, DateTime at})> _spend(FleetData d, String currency) {
  final base = {for (final f in d.trips) f.id: f.trip.baseCurrency};
  return [
    for (final e in d.expenses)
      if (!e.isSettlement)
        (
          expense: e,
          value: convertCurrency(
            e.amount,
            e.currency.isEmpty ? base[e.tripId] ?? currency : e.currency,
            currency,
          ).convertedAmount,
          at: DateTime.tryParse(e.date) ?? DateTime.fromMillisecondsSinceEpoch(e.createdAt),
        ),
  ];
}

CommandMetrics commandMetrics(FleetData d, {required int now}) {
  final currency = primaryCurrency(d);
  final rows = _spend(d, currency);
  final weekStart = now - const Duration(days: 7).inMilliseconds;
  var total = 0.0, week = 0.0, weekCount = 0;
  final categories = <String, double>{};
  for (final r in rows) {
    total += r.value;
    categories[r.expense.category] = (categories[r.expense.category] ?? 0) + r.value;
    if (r.at.millisecondsSinceEpoch >= weekStart && r.at.millisecondsSinceEpoch <= now) {
      week += r.value;
      weekCount++;
    }
  }
  final byTrip = <String, List<Expense>>{};
  for (final e in d.expenses) {
    (byTrip[e.tripId] ??= []).add(e);
  }
  final live = [
    for (final f in d.trips)
      if (!f.trip.archived) f,
  ];
  var outstanding = 0.0, settled = 0;
  for (final f in live) {
    final owed = calculateSettlements(
      f.trip,
      d.members,
      byTrip[f.id] ?? const [],
    ).balances.fold(0.0, (a, b) => a + (b.balance > 0 ? b.balance : 0));
    if (owed < 0.01) settled++;
    outstanding += convertCurrency(owed, f.trip.baseCurrency, currency).convertedAmount;
  }
  final top = categories.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
  return CommandMetrics(
    currency: currency,
    spend: total,
    avgTicket: rows.isEmpty ? 0 : total / rows.length,
    weekSpend: week,
    weekCount: weekCount,
    outstanding: outstanding,
    settledTrips: settled,
    liveTrips: live.length,
    topCategories: [
      for (final e in top.take(4)) (id: e.key, amount: e.value, pct: total == 0 ? 0 : (e.value / total * 100).round()),
    ],
  );
}

/// Spend per day (7D), per 3 days (30D), per week (90D) or per month of the current year (YTD), oldest first.
List<SpendBucket> spendBuckets(FleetData d, String timeframe, {required int now}) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  final today = DateTime.fromMillisecondsSinceEpoch(now);
  final todayDay = DateTime.utc(today.year, today.month, today.day);
  final (count, size) = switch (timeframe) {
    '7D' => (7, 1),
    '30D' => (10, 3),
    '90D' => (13, 7),
    _ => (today.month, 0),
  };
  final values = List.filled(count, 0.0);
  final counts = List.filled(count, 0);
  for (final r in _spend(d, primaryCurrency(d))) {
    final int index;
    if (size == 0) {
      if (r.at.year != today.year || r.at.month > today.month) continue;
      index = r.at.month - 1;
    } else {
      final ago = todayDay.difference(DateTime.utc(r.at.year, r.at.month, r.at.day)).inDays;
      if (ago < 0 || ago >= count * size) continue;
      index = count - 1 - ago ~/ size;
    }
    values[index] += r.value;
    counts[index]++;
  }
  String label(int i) {
    if (size == 0) return months[i];
    final day = todayDay.subtract(Duration(days: (count - 1 - i) * size));
    return '${day.day} ${months[day.month - 1]}';
  }

  return [for (var i = 0; i < count; i++) (label: label(i), value: values[i], count: counts[i])];
}
