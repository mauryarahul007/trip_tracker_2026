import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/data/local/app_database.dart';
import 'package:trip_tracker/data/realtime/realtime_manager.dart';
import 'package:trip_tracker/data/realtime/realtime_source.dart';
import 'package:trip_tracker/data/sync/outbox_remote.dart';
import 'package:trip_tracker/data/sync/outbox_store.dart';
import 'package:trip_tracker/data/sync/outbox_types.dart';
import 'package:trip_tracker/data/sync/sync_coordinator.dart';
import 'package:trip_tracker/data/sync/sync_engine.dart';
import 'package:trip_tracker/data/sync/trip_pull_sync.dart';

final log = <String>[];

class _Remote implements OutboxRemote {
  @override
  Future<void> execute(OutboxItem item) async => log.add('push:${item.type}');
}

class _Reader extends TripRemoteReader {
  @override
  Future<List<String>> myTripIds() async {
    log.add('pull');
    return [];
  }

  @override
  Future<Map<String, dynamic>> tripChanges(String tripId, DateTime? since) async => {};
}

class _Source implements RealtimeSource {
  @override
  RealtimeHandle open(ChannelSpec spec, void Function(RealtimeEvent) e, void Function(ChannelStatus) s) => _H();
}

class _H implements RealtimeHandle {
  @override
  Future<void> close() async {}
}

void main() {
  test('syncNow pushes before it pulls; background pauses realtime', () async {
    log.clear();
    final db = AppDatabase.memory();
    final store = OutboxStore(db);
    await store.enqueue(OutboxType.deleteGroup, {'id': 'g1'}, tripId: 't1');
    final c = SyncCoordinator(
      engine: SyncEngine(store: store, remote: _Remote(), isOnline: () async => true, ensureSession: () async => true),
      pull: TripPullSync(db, store, _Reader()),
      realtime: RealtimeManager(source: _Source(), db: db, onResync: (_) async {}),
    );
    await c.syncNow();
    expect(log, ['push:deleteGroup', 'pull']);

    await c.realtime.openTrip('t1');
    await c.onBackground();
    expect(c.realtime.openChannels, isEmpty);
    await c.onForeground();
    expect(c.realtime.openChannels, hasLength(3));
    expect(log.last, 'pull');
    c.dispose();
    await db.close();
  });

  test('pull results are handed to onPulled (feeds the conflict store); pull still runs without a callback', () async {
    log.clear();
    final db = AppDatabase.memory();
    final store = OutboxStore(db);
    Map<String, PullResult>? got;
    final c = SyncCoordinator(
      engine: SyncEngine(store: store, remote: _Remote(), isOnline: () async => true, ensureSession: () async => true),
      pull: TripPullSync(db, store, _Reader()),
      realtime: RealtimeManager(source: _Source(), db: db, onResync: (_) async {}),
      onPulled: (r) => got = r,
    );
    await c.syncNow();
    expect(got, isNotNull);
    expect(log, ['pull']);
    c.dispose();
    await db.close();
  });

  test('offline sync does not pull-fail the app', () async {
    log.clear();
    final db = AppDatabase.memory();
    final store = OutboxStore(db);
    final c = SyncCoordinator(
      engine: SyncEngine(store: store, remote: _Remote(), isOnline: () async => false, ensureSession: () async => true),
      pull: TripPullSync(db, store, _ThrowingReader()),
      realtime: RealtimeManager(source: _Source(), db: db, onResync: (_) async {}),
    );
    await c.syncNow(); // must not throw
    c.dispose();
    await db.close();
  });

  test('pulling state toggles, and a first pull that finds no trips is retried exactly once', () async {
    log.clear();
    final db = AppDatabase.memory();
    final store = OutboxStore(db);
    final c = SyncCoordinator(
      engine: SyncEngine(store: store, remote: _Remote(), isOnline: () async => true, ensureSession: () async => true),
      pull: TripPullSync(db, store, _Reader()),
      realtime: RealtimeManager(source: _Source(), db: db, onResync: (_) async {}),
      retryEmptyAfter: const Duration(milliseconds: 20),
    );
    final states = <bool>[];
    final sub = c.pullingChanges.listen(states.add);
    expect(c.isPulling, isFalse);
    await c.start();
    expect(c.isPulling, isFalse);
    await Future<void>.delayed(const Duration(milliseconds: 200));
    expect(log.where((e) => e == 'pull'), hasLength(2));
    expect(states, [true, false, true, false]);
    await sub.cancel();
    c.dispose();
    await db.close();
  });

  test('calls during a sync share it; regained network or a new sign-in adds one more pass', () async {
    log.clear();
    final db = AppDatabase.memory();
    final store = OutboxStore(db);
    final reader = _GatedReader();
    final c = SyncCoordinator(
      engine: SyncEngine(store: store, remote: _Remote(), isOnline: () async => true, ensureSession: () async => true),
      pull: TripPullSync(db, store, reader),
      realtime: RealtimeManager(source: _Source(), db: db, onResync: (_) async {}),
    );
    final states = <bool>[];
    final sub = c.pullingChanges.listen(states.add);

    var all = Future.wait([c.syncNow(), c.onForeground(), c.syncNow()]);
    await pumpEventQueue();
    reader.gate.complete();
    await all;
    await pumpEventQueue();
    expect(log, ['pull']);
    expect(states, [true, false]);

    log.clear();
    reader.gate = Completer<void>();
    all = Future.wait([c.syncNow(), c.onConnectivityRegained(), c.onConnectivityRegained()]);
    await pumpEventQueue();
    reader.gate.complete();
    await all;
    expect(log, ['pull', 'pull']);
    await sub.cancel();
    c.dispose();
    await db.close();
  });

  test('a first pull that fails is retried once', () async {
    final db = AppDatabase.memory();
    final store = OutboxStore(db);
    final reader = _ThrowingReader();
    final c = SyncCoordinator(
      engine: SyncEngine(store: store, remote: _Remote(), isOnline: () async => true, ensureSession: () async => true),
      pull: TripPullSync(db, store, reader),
      realtime: RealtimeManager(source: _Source(), db: db, onResync: (_) async {}),
      retryEmptyAfter: const Duration(milliseconds: 20),
    );
    await c.start();
    await Future<void>.delayed(const Duration(milliseconds: 200));
    expect(reader.calls, 2);
    c.dispose();
    await db.close();
  });
}

class _GatedReader extends _Reader {
  Completer<void> gate = Completer<void>();
  @override
  Future<List<String>> myTripIds() async {
    log.add('pull');
    await gate.future;
    return [];
  }
}

class _ThrowingReader extends TripRemoteReader {
  var calls = 0;
  @override
  Future<List<String>> myTripIds() async {
    calls++;
    throw Exception('offline');
  }

  @override
  Future<Map<String, dynamic>> tripChanges(String tripId, DateTime? since) async => {};
}
