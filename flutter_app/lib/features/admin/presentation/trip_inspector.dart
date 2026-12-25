import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../domain/logic/currency.dart';
import '../../../domain/logic/default_categories.g.dart';
import '../../../domain/logic/settlement.dart';
import '../../../shared/theme/app_tokens.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';

/// Read-only money view of one trip: totals, net balances, top categories and the latest expenses.
class TripInspector extends ConsumerWidget {
  const TripInspector({required this.tripId, super.key});

  final String tripId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.tokens;
    final fleet = ref.watch(adminFleetProvider);
    final data = fleet.value;
    if (fleet.hasError) return Text('${fleet.error}');
    if (data == null) return const Center(child: CircularProgressIndicator());
    final match = data.trips.where((x) => x.id == tripId).firstOrNull;
    if (match == null) return const Text('No money data for this trip.');
    final trip = match.trip;
    final all = [
      for (final e in data.expenses)
        if (e.tripId == tripId) e,
    ];
    final spend = [
      for (final e in all)
        if (!e.isSettlement) e,
    ]..sort((a, b) => b.date.compareTo(a.date));
    // Like the web drawer: amounts are added as entered, in the trip's currency symbol.
    final total = spend.fold(0.0, (a, e) => a + e.amount);
    String money(double v) => formatAmount(v, trip.baseCurrency);
    String category(String id) => defaultCategories.where((c) => c.id == id).firstOrNull?.name ?? id;
    final byCategory = <String, double>{};
    for (final e in spend) {
      byCategory[category(e.category)] = (byCategory[category(e.category)] ?? 0) + e.amount;
    }
    final top = byCategory.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
    final balances = calculateSettlements(trip, data.members, all).balances;
    Widget row(String left, String right, {Color? color}) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(child: Text(left, maxLines: 1, overflow: TextOverflow.ellipsis)),
          Text(
            right,
            style: TextStyle(fontWeight: FontWeight.w700, color: color ?? t.textPrimary),
          ),
        ],
      ),
    );
    return Column(
      key: const Key('trip-inspector'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const AdminSectionLabel('Money'),
        row('Total spend', money(total)),
        row('Expenses', '${spend.length}'),
        const AdminSectionLabel('Member balances'),
        if (balances.isEmpty) const Text('No members.'),
        for (final b in balances)
          row(
            b.name,
            b.balance.abs() < 0.01 ? 'Settled' : '${b.balance > 0 ? '+' : '-'}${money(b.balance.abs())}',
            color: b.balance > 0.01
                ? t.colorSuccess
                : b.balance < -0.01
                ? t.colorDanger
                : t.textMuted,
          ),
        if (top.isNotEmpty) const AdminSectionLabel('Top categories'),
        for (final c in top.take(5))
          row(c.key, '${money(c.value)} (${total == 0 ? 0 : (c.value / total * 100).round()}%)'),
        if (spend.isNotEmpty) const AdminSectionLabel('Latest expenses'),
        for (final e in spend.take(10)) row('${e.date.split('T').first}  ${e.title}', money(e.amount)),
      ],
    );
  }
}
