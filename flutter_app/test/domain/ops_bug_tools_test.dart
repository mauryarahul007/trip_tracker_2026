import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/domain/logic/ops_bug_tools.dart';
import 'package:trip_tracker/domain/models/admin.dart';

AdminBug bug(String id, {String severity = 'low', String status = 'open', String? fingerprint}) => AdminBug(
  id: id,
  title: 'T $id',
  description: '',
  severity: severity,
  category: 'general',
  status: status,
  foundBy: 'qa',
  fingerprint: fingerprint,
);

void main() {
  test('sorts by severity or status, keeping the given order for ties', () {
    final list = [bug('1'), bug('2', severity: 'critical', status: 'resolved'), bug('3', severity: 'critical')];
    expect(sortBugs(list, 'newest').map((b) => b.id), ['1', '2', '3']);
    expect(sortBugs(list, 'severity').map((b) => b.id), ['2', '3', '1']);
    expect(sortBugs(list, 'status').map((b) => b.id), ['1', '3', '2']);
  });

  test('counts reports per fingerprint and ignores missing ones', () {
    expect(similarBugCounts([bug('1', fingerprint: 'a'), bug('2', fingerprint: 'a'), bug('3')]), {'a': 2});
  });

  test('finds a commit hash in a note', () {
    expect(commitShaIn('fixed in 1591de62, shipped'), '1591de62');
    expect(commitShaIn('fixed in 3.54'), isNull);
  });

  test('AI prompt carries the case, stack and console', () {
    final text = bugAiPrompt(
      AdminBug.fromRow({
        'id': 'BUG-9',
        'title': 'Map blank',
        'severity': 'high',
        'repro_steps': ['Open map'],
        'diagnostics': {
          'stackTrace': 'at map.dart:1',
          'consoleLogs': ['[error] boom'],
        },
      }),
    );
    expect(text, contains('### Bug Report: [BUG-9] Map blank'));
    expect(text, contains('1. Open map'));
    expect(text, contains('at map.dart:1'));
    expect(text, contains('[error] boom'));
  });
}
