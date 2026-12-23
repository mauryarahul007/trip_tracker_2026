import 'dart:convert';

import 'package:drift/drift.dart' show Value;
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../domain/logic/sync_merge.dart';
import '../../domain/models/expense.dart';
import '../local/app_database.dart';
import '../local/entity_codec.dart';
import '../mappers/row_mappers.dart';
import 'outbox_store.dart';

/// Network side of pull sync; faked in tests.
abstract class TripRemoteReader {
  /// Ids of every trip the signed-in user can see (RLS-scoped).
  Future<List<String>> myTripIds();

  /// `get_trip_changes` payload (SYNC.md §8).
  Future<Map<String, dynamic>> tripChanges(String tripId, DateTime? since);

  /// Soft-deleted expenses still inside the recycle-bin window. `get_trip_changes`
  /// only returns their ids (as tombstones), so the bin needs its own read.
  Future<List<Map<String, dynamic>>> recycledExpenses(String tripId) async => const [];

  /// Messages posted in this trip's chat thread.
  Future<List<Map<String, dynamic>>> tripMessages(String tripId, {DateTime? since}) async => const [];

  /// Every itinerary stop of the trip, removed ones included.
  Future<List<Map<String, dynamic>>> itineraryItems(String tripId) async => const [];
}

class SupabaseTripReader implements TripRemoteReader {
  SupabaseTripReader(this._client);
  final SupabaseClient _client;

  @override
  Future<List<String>> myTripIds() async {
    final rows = await _client.from('trips').select('id');
    return [for (final r in rows) r['id'] as String];
  }

  @override
  Future<Map<String, dynamic>> tripChanges(String tripId, DateTime? since) async {
    final res = await _client.rpc<dynamic>(
      'get_trip_changes',
      params: {'p_trip_id': tripId, if (since != null) 'p_since': since.toUtc().toIso8601String()},
    );
    return Map<String, dynamic>.from(res as Map);
  }

  @override
  Future<List<Map<String, dynamic>>> recycledExpenses(String tripId) async {
    final rows = await _client.from('expenses').select().eq('trip_id', tripId).not('deleted_at', 'is', null);
    return [for (final r in rows) Map<String, dynamic>.from(r)];
  }

  @override
  Future<List<Map<String, dynamic>>> tripMessages(String tripId, {DateTime? since}) async {
    var query = _client.from('trip_messages').select().eq('trip_id', tripId);
    if (since != null) {
      query = query.gt('created_at', since.toUtc().toIso8601String());
    }
    final rows = await query.order('created_at', ascending: true);
    return [for (final r in rows) Map<String, dynamic>.from(r)];
  }

  @override
  Future<List<Map<String, dynamic>>> itineraryItems(String tripId) async {
    final rows = await _client.from('trip_itinerary_items').select().eq('trip_id', tripId);
    return [for (final r in rows) Map<String, dynamic>.from(r)];
  }
}

class PullResult {
  final List<ExpenseConflict> conflicts;
  const PullResult(this.conflicts);
}

/// Initial + incremental sync into Drift. Remote never overwrites entities
/// with pending outbox items ("dirty protection", SYNC.md §3).
class TripPullSync {
  TripPullSync(this._db, this._outbox, this._reader);

  final AppDatabase _db;
  final OutboxStore _outbox;
  final TripRemoteReader _reader;

  /// Clock-skew buffer subtracted from the stored cursor (SYNC.md §8).
  static const skew = Duration(seconds: 10);

  /// Home pull fetches several trips at once so all-settled totals are not stuck behind a serial chain.
  static const homePullConcurrency = 4;

  String _cursorKey(String tripId) => 'cursor:$tripId';

  Future<DateTime?> cursor(String tripId) async {
    final row = await (_db.select(_db.syncMetaTable)..where((t) => t.key.equals(_cursorKey(tripId)))).getSingleOrNull();
    return row == null ? null : DateTime.tryParse(row.value);
  }

  /// Syncs every visible trip; drops local trips the server no longer shows
  /// (left/removed) unless they have unsynced work. Per-trip failures are
  /// collected so one bad trip never blocks the rest.
  ///
  /// Money data (trip, members, expenses) lands first so the all-settled home
  /// can paint totals. Chat, itinerary and the recycle bin follow after that.
  Future<Map<String, PullResult>> syncAll() async {
    final ids = await _reader.myTripIds();
    final results = <String, PullResult>{};
    await _forEachTrip(ids, (id) async {
      results[id] = await syncTrip(id, extras: false);
    });
    final dirty = await _outbox.dirtyIds();
    final local = await _db.select(_db.tripsTable).get();
    for (final t in local) {
      if (!ids.contains(t.id) && !dirty.contains(t.id)) await _deleteTripLocal(t.id);
    }
    await _forEachTrip(ids, syncTripExtras);
    return results;
  }

  Future<void> _forEachTrip(List<String> ids, Future<void> Function(String id) run) async {
    for (var i = 0; i < ids.length; i += homePullConcurrency) {
      final end = i + homePullConcurrency < ids.length ? i + homePullConcurrency : ids.length;
      await Future.wait([for (final id in ids.sublist(i, end)) run(id)]);
    }
  }

  /// Chat, itinerary stops, and recycle-bin rows. Safe to call when a trip opens.
  Future<void> syncTripExtras(String tripId) async {
    var recycled = const <Map<String, dynamic>>[];
    try {
      recycled = await _reader.recycledExpenses(tripId);
    } catch (_) {}
    var remoteMessages = const <Map<String, dynamic>>[];
    try {
      remoteMessages = await _reader.tripMessages(tripId);
    } catch (_) {}
    var remoteStops = const <Map<String, dynamic>>[];
    try {
      remoteStops = await _reader.itineraryItems(tripId);
    } catch (_) {}
    final dirty = collectDirtyIds((await _outbox.all()).map((i) => i.toQueuedOp()).toList());
    await _db.transaction(() async {
      for (final r in recycled) {
        if (dirty.contains(r['id'])) continue;
        await _db.into(_db.expensesTable).insertOnConflictUpdate(expenseToCompanion(expenseFromRow(r)));
      }
      for (final r in remoteStops) {
        final item = itineraryFromRow(r);
        if (dirty.contains(item.id)) continue;
        await _db
            .into(_db.itineraryTable)
            .insertOnConflictUpdate(
              ItineraryTableCompanion.insert(id: item.id, tripId: tripId, domainJson: jsonEncode(item.toJson())),
            );
      }
      for (final r in remoteMessages) {
        final id = r['id'] as String?;
        if (id == null || dirty.contains(id)) continue;
        final m = messageFromRow(r);
        await _db
            .into(_db.tripMessagesTable)
            .insertOnConflictUpdate(
              TripMessagesTableCompanion.insert(
                id: m.id,
                tripId: m.tripId,
                userId: m.memberId,
                senderName: (r['sender_name'] as String?) ?? '',
                kind: m.eventKind ?? 'text',
                message: m.body,
                createdAt: DateTime.fromMillisecondsSinceEpoch(m.createdAt, isUtc: true).toIso8601String(),
                domainJson: Value(jsonEncode(m.toJson())),
              ),
            );
      }
    });
  }

  Future<PullResult> syncTrip(String tripId, {bool extras = true}) async {
    // A fetch takes a while. If the user writes (and the push even finishes) while it is in flight, the
    // snapshot is older than local state and applying it would silently undo that write, e.g. a checklist
    // tick that flicks back. So when the queue moved during the fetch, fetch again (a few times at most).
    late Map<String, dynamic> res;
    var recycled = const <Map<String, dynamic>>[];
    for (var attempt = 1; attempt <= 3; attempt++) {
      final epoch = _outbox.epoch;
      // A cursor without its trip row would only ever fetch changes, so the trip could never come back.
      // A trip with unsynced work (a delete waiting to be pushed) keeps its cursor.
      final held = await (_db.select(_db.tripsTable)..where((t) => t.id.equals(tripId))).getSingleOrNull();
      final lost = held == null && !(await _outbox.dirtyIds()).contains(tripId);
      final since = lost ? null : await cursor(tripId);
      res = await _reader.tripChanges(tripId, since?.subtract(skew));
      // Recycle bin: fetched best-effort; a failure must not block the main sync.
      recycled = const <Map<String, dynamic>>[];
      if (extras) {
        try {
          recycled = await _reader.recycledExpenses(tripId);
        } catch (_) {}
      }
      if (_outbox.epoch == epoch) break;
    }
    var remoteMessages = const <Map<String, dynamic>>[];
    var remoteStops = const <Map<String, dynamic>>[];
    if (extras) {
      try {
        remoteMessages = await _reader.tripMessages(tripId);
      } catch (_) {}
      try {
        remoteStops = await _reader.itineraryItems(tripId);
      } catch (_) {}
    }
    final queue = (await _outbox.all()).map((i) => i.toQueuedOp()).toList();
    final dirty = collectDirtyIds(queue);

    final conflicts = <ExpenseConflict>[];
    await _db.transaction(() async {
      List<Map<String, dynamic>> rows(String k) => [
        for (final r in (res[k] as List? ?? const <dynamic>[])) Map<String, dynamic>.from(r as Map),
      ];

      final trip = res['trip'];
      if (trip is Map && !dirty.contains(trip['id'])) {
        await _db
            .into(_db.tripsTable)
            .insertOnConflictUpdate(tripToCompanion(tripFromRow(Map<String, dynamic>.from(trip))));
      }
      for (final r in rows('members')) {
        if (dirty.contains(r['id'])) continue;
        await _db.into(_db.membersTable).insertOnConflictUpdate(memberToCompanion(memberFromRow(r), tripId));
      }
      for (final r in rows('groups')) {
        if (dirty.contains(r['id'])) continue;
        await _db.into(_db.groupsTable).insertOnConflictUpdate(groupToCompanion(groupFromRow(r, const []), tripId));
      }
      // group_members arrives as a full snapshot: replace for clean groups.
      final mappings = rows('group_members');
      if (mappings.isNotEmpty || rows('groups').isNotEmpty) {
        final groupIds = (await (_db.select(
          _db.groupsTable,
        )..where((g) => g.tripId.equals(tripId))).get()).map((g) => g.id).where((id) => !dirty.contains(id)).toList();
        await (_db.delete(_db.groupMembersTable)..where((g) => g.groupId.isIn(groupIds))).go();
        for (final m in mappings) {
          if (!groupIds.contains(m['group_id'])) continue;
          await _db
              .into(_db.groupMembersTable)
              .insertOnConflictUpdate(
                GroupMembersTableCompanion.insert(groupId: m['group_id'] as String, memberId: m['member_id'] as String),
              );
        }
      }
      for (final r in rows('categories')) {
        if (dirty.contains(r['id'])) continue;
        await _db.into(_db.categoriesTable).insertOnConflictUpdate(categoryToCompanion(categoryFromRow(r), tripId));
      }

      final serverExpenses = <Expense>[];
      for (final r in rows('expenses')) {
        serverExpenses.add(expenseFromRow(r));
      }
      final localDirty = <Expense>[];
      for (final s in serverExpenses) {
        if (dirty.contains(s.id)) {
          final e = await (_db.select(_db.expensesTable)..where((x) => x.id.equals(s.id))).getSingleOrNull();
          final local = e == null ? null : entryToExpense(e);
          if (local != null) localDirty.add(local);
          continue;
        }
        await _db.into(_db.expensesTable).insertOnConflictUpdate(expenseToCompanion(s));
      }
      conflicts.addAll(detectExpenseConflicts(localDirty, serverExpenses, dirty, queue));

      final tombstones = ((res['tombstones'] as Map?)?['expenses'] as List?)?.cast<String>() ?? const <String>[];
      final deletable = tombstones.where((id) => !dirty.contains(id)).toList();
      await (_db.delete(_db.expensesTable)..where((x) => x.id.isIn(deletable))).go();
      // Re-add the ones still in the bin (they are tombstones to the delta feed
      // but must stay restorable for 24 h).
      for (final r in recycled) {
        if (dirty.contains(r['id'])) continue;
        await _db.into(_db.expensesTable).insertOnConflictUpdate(expenseToCompanion(expenseFromRow(r)));
      }

      for (final r in remoteStops) {
        final item = itineraryFromRow(r);
        if (dirty.contains(item.id)) continue;
        await _db
            .into(_db.itineraryTable)
            .insertOnConflictUpdate(
              ItineraryTableCompanion.insert(id: item.id, tripId: tripId, domainJson: jsonEncode(item.toJson())),
            );
      }

      for (final r in remoteMessages) {
        final id = r['id'] as String?;
        if (id == null || dirty.contains(id)) continue;
        final m = messageFromRow(r);
        await _db
            .into(_db.tripMessagesTable)
            .insertOnConflictUpdate(
              TripMessagesTableCompanion.insert(
                id: m.id,
                tripId: m.tripId,
                userId: m.memberId,
                senderName: (r['sender_name'] as String?) ?? '',
                kind: m.eventKind ?? 'text',
                message: m.body,
                createdAt: DateTime.fromMillisecondsSinceEpoch(m.createdAt, isUtc: true).toIso8601String(),
                domainJson: Value(jsonEncode(m.toJson())),
              ),
            );
      }

      await _db
          .into(_db.syncMetaTable)
          .insertOnConflictUpdate(
            SyncMetaTableCompanion.insert(
              key: _cursorKey(tripId),
              value: res['server_time'] as String,
              updatedAt: DateTime.now().toUtc().toIso8601String(),
            ),
          );
    });
    return PullResult(conflicts);
  }

  Future<void> _deleteTripLocal(String tripId) async {
    await _db.transaction(() async {
      final groupIds = (await (_db.select(
        _db.groupsTable,
      )..where((g) => g.tripId.equals(tripId))).get()).map((g) => g.id);
      await (_db.delete(_db.groupMembersTable)..where((g) => g.groupId.isIn(groupIds))).go();
      await (_db.delete(_db.groupsTable)..where((t) => t.tripId.equals(tripId))).go();
      await (_db.delete(_db.membersTable)..where((t) => t.tripId.equals(tripId))).go();
      await (_db.delete(_db.categoriesTable)..where((t) => t.tripId.equals(tripId))).go();
      await (_db.delete(_db.expensesTable)..where((t) => t.tripId.equals(tripId))).go();
      await (_db.delete(_db.tripMessagesTable)..where((t) => t.tripId.equals(tripId))).go();
      await (_db.delete(_db.itineraryTable)..where((t) => t.tripId.equals(tripId))).go();
      await (_db.delete(_db.syncMetaTable)..where((t) => t.key.equals(_cursorKey(tripId)))).go();
      await (_db.delete(_db.tripsTable)..where((t) => t.id.equals(tripId))).go();
    });
  }
}
