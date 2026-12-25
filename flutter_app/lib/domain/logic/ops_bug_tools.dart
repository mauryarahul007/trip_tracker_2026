import '../models/admin.dart';

/// Bug Ledger maths shared by the Superadmin screens; mirrors the web `SuperAdminBugTracker`.

const bugSortModes = ['newest', 'severity', 'status'];

/// [bugs] arrive newest first, so that mode keeps the given order; the others are stable on top of it.
List<AdminBug> sortBugs(List<AdminBug> bugs, String mode) {
  if (mode == 'newest') return bugs;
  final order = mode == 'severity' ? adminBugSeverities : adminBugStatuses;
  int rank(AdminBug b) => order.indexOf(mode == 'severity' ? b.severity : b.status);
  final indexed = bugs.indexed.toList()
    ..sort((a, b) {
      final c = rank(a.$2).compareTo(rank(b.$2));
      return c != 0 ? c : a.$1.compareTo(b.$1);
    });
  return [for (final e in indexed) e.$2];
}

/// Reports per fingerprint ("3 similar").
Map<String, int> similarBugCounts(List<AdminBug> bugs) {
  final out = <String, int>{};
  for (final b in bugs) {
    final f = b.fingerprint;
    if (f != null && f.isNotEmpty) out[f] = (out[f] ?? 0) + 1;
  }
  return out;
}

/// The first commit hash mentioned in a resolution note.
String? commitShaIn(String note) => RegExp(r'\b[0-9a-f]{7,40}\b', caseSensitive: false).firstMatch(note)?.group(0);

List<String> bugConsoleLogs(AdminBug b) {
  final logs = b.diagnostics['consoleLogs'];
  return logs is List ? [for (final l in logs) '$l'] : const [];
}

/// Markdown to paste into an AI assistant.
String bugAiPrompt(AdminBug b) {
  String orNa(String s) => s.trim().isEmpty ? 'N/A' : s;
  final stack = '${b.diagnostics['stackTrace'] ?? ''}'.trim();
  final logs = bugConsoleLogs(b);
  return [
    '### Bug Report: [${b.id}] ${b.title}',
    '- **Severity**: `${b.severity.toUpperCase()}`',
    '- **Category**: `${b.category}`',
    '- **Status**: `${b.status}`',
    '- **Reported By**: `${b.foundBy}` (${b.createdAt?.toIso8601String() ?? 'unknown date'})',
    '- **Platform**: `${b.environment['platform'] ?? 'unknown'}` '
        '(Online: `${b.environment['isOnline'] ?? 'unknown'}`)',
    '',
    '#### Description',
    orNa(b.description),
    '',
    '#### Steps to Reproduce',
    orNa([for (final (i, s) in b.reproSteps.indexed) '${i + 1}. $s'].join('\n')),
    '',
    '#### Expected Behavior',
    orNa(b.expectedBehavior),
    '',
    '#### Actual Behavior',
    orNa(b.actualBehavior),
    if (stack.isNotEmpty) ...['', '#### Stack Trace', '```text', stack, '```'],
    if (logs.isNotEmpty) ...['', '#### Console', '```text', logs.join('\n'), '```'],
  ].join('\n');
}
