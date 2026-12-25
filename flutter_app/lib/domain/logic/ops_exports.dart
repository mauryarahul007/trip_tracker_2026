import 'dart:convert';

import '../models/admin.dart';
import '../models/admin_fleet.dart';

/// CSV exports from the Superadmin portal. Cells that could run as spreadsheet formulas are quoted off.
String _cell(Object? value) {
  var s = '${value ?? ''}';
  if (RegExp(r'^[=+\-@\t\r]').hasMatch(s)) s = "'$s";
  return RegExp(r'[",\n\r]').hasMatch(s) ? '"${s.replaceAll('"', '""')}"' : s;
}

String _row(List<Object?> cells) => cells.map(_cell).join(',');

/// One line per trip (web `exportFleetSummaryToCSV`); settlements are not spend.
String fleetSummaryCsv(FleetData d) => [
  _row(['Trip', 'Status', 'Start', 'End', 'Currency', 'Members', 'Transactions', 'Total Spend']),
  for (final f in d.trips)
    () {
      final t = f.trip;
      final spend = d.expenses.where((e) => e.tripId == t.id && !e.isSettlement).toList();
      return _row([
        t.name,
        t.frozen
            ? 'Grounded'
            : t.archived
            ? 'Archived'
            : 'Active',
        t.startDate,
        t.endDate,
        t.baseCurrency,
        t.memberIds.length,
        spend.length,
        spend.fold(0.0, (a, e) => a + e.amount).toStringAsFixed(2),
      ]);
    }(),
].join('\n');

String auditCsv(List<AuditEntry> logs, Map<String, String> userNames) => [
  _row(['Timestamp (UTC)', 'Event ID', 'Actor', 'Action', 'Trip ID', 'Payload JSON']),
  for (final l in logs)
    _row([
      l.createdAt?.toUtc().toIso8601String(),
      l.id,
      userNames[l.actorUserId] ?? l.actorUserId ?? 'Superadmin',
      l.action,
      l.tripId,
      jsonEncode(l.details),
    ]),
].join('\n');
