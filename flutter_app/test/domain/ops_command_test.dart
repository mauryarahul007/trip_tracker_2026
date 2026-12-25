import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/domain/logic/ops_command.dart';
import 'package:trip_tracker/domain/models/admin_fleet.dart';

import '../support/fleet_fixture.dart';

void main() {
  test('metrics stay at zero for an empty fleet', () {
    final m = commandMetrics(const FleetData(), now: fleetNow);
    expect((m.spend, m.avgTicket, m.weekCount, m.liveTrips), (0, 0, 0, 0));
    expect(spendBuckets(const FleetData(), '30D', now: fleetNow).every((b) => b.value == 0), isTrue);
  });

  test('bucket counts match the timeframe and never exceed all spend', () {
    final data = sampleFleet();
    final all = commandMetrics(data, now: fleetNow).spend;
    expect(all, greaterThan(0));
    final sizes = {'7D': 7, '30D': 10, '90D': 13, 'YTD': 10};
    for (final e in sizes.entries) {
      final buckets = spendBuckets(data, e.key, now: fleetNow);
      expect(buckets.length, e.value, reason: e.key);
      expect(buckets.fold(0.0, (a, b) => a + b.value), lessThanOrEqualTo(all + 0.01), reason: e.key);
    }
  });
}
