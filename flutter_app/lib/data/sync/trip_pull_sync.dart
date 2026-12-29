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

  /// Everything the home needs for all of the user's own trips in one request (`get_home_changes`, migration 0130):
  /// one [tripChanges] payload per trip, each with its `trip_id` and `recycled` rows. [cursors] holds the trips
  /// already on this phone; the rest come back in full. Null when the server cannot answer, so the caller reads
  /// trip by trip instead.
  Future<List<Map<String, dynamic>>?> homeChanges(Map<String, DateTime> cursors) async => null;

  /// This trip's chat messages: all of them, or with [since] those added or changed from then on.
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

  /// Set once the server says it has no `get_home_changes`, so later pulls do not ask again.
  bool _homeMissing = false;

  @override
  Future<List<Map<String, dynamic>>?> homeChanges(Map<String, DateTime> cursors) async {
    if (_homeMissing) return null;
    try {
      final res = await _client.rpc<dynamic>(
        'get_home_changes',
        params: {
          'p_cursors': {for (final e in cursors.entries) e.key: e.value.toUtc().toIso8601String()},
        },
      );
      return [for (final t in (res as Map)['trips'] as List) Map<String, dynamic>.from(t as Map)];
    } on PostgrestException catch (e) {
      if (e.code == 'PGRST202') {
        _homeMissing = true; // migration 0130 is not on this server
        return null;
      }
      if (e.code == '57014') return null; // too much for one request (statement timeout): go trip by trip
      rethrow;
    }
  }

  /// PostgREST returns at most this many rows per request (`max_rows`).
  static const _page = 1000;

  @override
  Future<List<Map<String, dynamic>>> tripMessages(String tripId, {DateTime? since}) async {
    try {
      return await _messagePages(tripId, 'updated_at', since);
    } on PostgrestException catch (e) {
      if (e.code != '42703') rethrow; // no updated_at column before migration 0130: read the whole thread
      return _messagePages(tripId, 'created_at', null);
    }
  }

  Future<List<Map<String, dynamic>>> _messagePages(String tripId, String order, DateTime? since) async {
    final out = <Map<String, dynamic>>[];
    while (true) {
      var query = _client.from('trip_messages').select().eq('trip_id', tripId);
      if (since != null) query = query.gte(order, since.toUtc().toIso8601String());
      final rows = await query.order(order, ascending: true).order('id').range(out.length, out.length + _page - 1);
      out.addAll([for (final r in rows) Map<String, dynamic>.from(r)]);
      if (rows.length < _page) return out;
    }
  }

  @override
  Future<List<Map<String, dynamic>>> itineraryItems(String tripId) async {
    final rows = await _client.from('trip_itinerary_items').select().eq('trip_id', tripId);
    return [for (final r in rows) Map<String, dynamic>.from(r)];
  }
}

typedef _Extras = ({
  List<Map<String, dynamic>> recycled,
  List<Map<String, dynamic>> messages,
  List<Map<String, dynamic>> stops,
});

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

  static String _cursorKey(String tripId) => 'cursor:$tripId';
  static String _chatCursorKey(String tripId) => 'chat_cursor:$tripId';

  /// Every `sync_meta` key this class keeps for a trip; they go when the trip's rows go.
  static List<String> cursorKeys(String tripId) => [_cursorKey(tripId), _chatCursorKey(tripId)];

  Future<DateTime?> cursor(String tripId) => _readCursor(_cursorKey(tripId));

  Future<DateTime?> _readCursor(String key) async {
    final row = await (_db.select(_db.syncMetaTable)..where((t) => t.key.equals(key))).getSingleOrNull();
    return row == null ? null : DateTime.tryParse(row.value);
  }

  Future<void> _writeCursor(String key, String value) => _db
      .into(_db.syncMetaTable)
      .insertOnConflictUpdate(
        SyncMetaTableCompanion.insert(key: key, value: value, updatedAt: DateTime.now().toUtc().toIso8601String()),
      );

  /// Syncs what the home shows for every visible trip (trip, members, expenses, recycle bin) and drops local trips
  /// the server no longer shows (left/removed) unless they have unsynced work. Chat and itinerary are not read
  /// here: [syncTrip] brings them when a trip opens.
  Future<Map<String, PullResult>> syncAll() async {
    final home = await _fetchHome();
    final results = home == null ? await _pullTripByTrip() : await _applyHome(home);
    final dirty = await _outbox.dirtyIds();
    final local = await _db.select(_db.tripsTable).get();
    for (final t in local) {
      if (!results.containsKey(t.id) && !dirty.contains(t.id)) await _deleteTripLocal(t.id);
    }
    return results;
  }

  /// The one-request home read. Like [syncTrip], reads again when the user wrote something meanwhile.
  Future<List<Map<String, dynamic>>?> _fetchHome() async {
    List<Map<String, dynamic>>? home;
    for (var attempt = 1; attempt <= 3; attempt++) {
      final epoch = _outbox.epoch;
      final cursors = <String, DateTime>{};
      for (final t in await _db.select(_db.tripsTable).get()) {
        final since = await cursor(t.id);
        if (since != null) cursors[t.id] = since.subtract(skew);
      }
      home = await _reader.homeChanges(cursors);
      if (home == null || _outbox.epoch == epoch) break;
    }
    return home;
  }

  /// Saves the whole home in one transaction, so its lists reload once and not once per trip. A trip that cannot be
  /// saved is rolled back alone; the others stay, and its error is thrown at the end.
  Future<Map<String, PullResult>> _applyHome(List<Map<String, dynamic>> home) async {
    final queue = (await _outbox.all()).map((i) => i.toQueuedOp()).toList();
    final results = <String, PullResult>{};
    (Object, StackTrace)? failed;
    await _db.transaction(() async {
      for (final res in home) {
        final id = res['trip_id'] as String;
        try {
          results[id] = await _db.transaction(() => _applyChanges(id, res, _rowsOf(res, 'recycled'), queue));
        } catch (e, st) {
          failed ??= (e, st);
        }
      }
    });
    if (failed case (final e, final st)) Error.throwWithStackTrace(e, st);
    return results;
  }

  /// For servers without `get_home_changes`: the trip ids, then one request per trip.
  Future<Map<String, PullResult>> _pullTripByTrip() async {
    final ids = await _reader.myTripIds();
    final results = <String, PullResult>{};
    for (var i = 0; i < ids.length; i += homePullConcurrency) {
      final end = i + homePullConcurrency < ids.length ? i + homePullConcurrency : ids.length;
      await Future.wait([
        for (final id in ids.sublist(i, end)) syncTrip(id, extras: false).then((r) => results[id] = r),
      ]);
    }
    return results;
  }

  /// Chat, itinerary stops, and recycle-bin rows. Safe to call when a trip opens.
  Future<void> syncTripExtras(String tripId) async {
    late _Extras extras;
    for (var attempt = 1; attempt <= 3; attempt++) {
      final epoch = _outbox.epoch;
      extras = await _fetchExtras(tripId);
      if (_outbox.epoch == epoch) break;
    }
    final dirty = collectDirtyIds((await _outbox.all()).map((i) => i.toQueuedOp()).toList());
    await _db.transaction(() async {
      await _saveRecycled(extras.recycled, dirty);
      await _saveExtras(tripId, extras, dirty);
    });
  }

  /// Reads the three at the same time. Each is best effort: one that fails comes back empty.
  Future<_Extras> _fetchExtras(String tripId) async {
    Future<List<Map<String, dynamic>>> attempt(Future<List<Map<String, dynamic>>> Function() read) async {
      try {
        return await read();
      } catch (_) {
        return const [];
      }
    }

    final since = await _readCursor(_chatCursorKey(tripId));
    final [recycled, messages, stops] = await Future.wait([
      attempt(() => _reader.recycledExpenses(tripId)),
      attempt(() => _reader.tripMessages(tripId, since: since?.subtract(skew))),
      attempt(() => _reader.itineraryItems(tripId)),
    ]);
    return (recycled: recycled, messages: messages, stops: stops);
  }

  Future<PullResult> syncTrip(String tripId, {bool extras = true}) async {
    // A fetch takes a while. If the user writes (and the push even finishes) while it is in flight, the
    // snapshot is older than local state and applying it would silently undo that write, e.g. a checklist
    // tick that flicks back. So when the queue moved during the fetch, fetch again (a few times at most).
    late Map<String, dynamic> res;
    _Extras? more;
    var recycled = const <Map<String, dynamic>>[];
    for (var attempt = 1; attempt <= 3; attempt++) {
      final epoch = _outbox.epoch;
      // A cursor without its trip row would only ever fetch changes, so the trip could never come back.
      // A trip with unsynced work (a delete waiting to be pushed) keeps its cursor.
      final held = await (_db.select(_db.tripsTable)..where((t) => t.id.equals(tripId))).getSingleOrNull();
      final lost = held == null && !(await _outbox.dirtyIds()).contains(tripId);
      final since = lost ? null : await cursor(tripId);
      final changes = _reader.tripChanges(tripId, since?.subtract(skew));
      if (extras) {
        final reading = _fetchExtras(tripId); // alongside the changes, not after them
        res = await changes;
        more = await reading;
        recycled = more.recycled;
      } else {
        res = await changes;
        // The delta feed names expenses in the recycle bin only as deleted; without their rows they would vanish.
        recycled = const [];
        if (_tombstones(res).isNotEmpty) {
          try {
            recycled = await _reader.recycledExpenses(tripId);
          } catch (_) {}
        }
      }
      if (_outbox.epoch == epoch) break;
    }
    final queue = (await _outbox.all()).map((i) => i.toQueuedOp()).toList();
    return _db.transaction(() async {
      final result = await _applyChanges(tripId, res, recycled, queue);
      if (more != null) await _saveExtras(tripId, more, collectDirtyIds(queue));
      return result;
    });
  }

  static List<Map<String, dynamic>> _rowsOf(Map<String, dynamic> res, String k) => [
    for (final r in (res[k] as List? ?? const <dynamic>[])) Map<String, dynamic>.from(r as Map),
  ];

  static List<String> _tombstones(Map<String, dynamic> res) =>
      ((res['tombstones'] as Map?)?['expenses'] as List?)?.cast<String>() ?? const <String>[];

  /// Writes one trip's `get_trip_changes` payload and moves its cursor. Runs inside the caller's transaction.
  Future<PullResult> _applyChanges(
    String tripId,
    Map<String, dynamic> res,
    List<Map<String, dynamic>> recycled,
    List<QueuedOp> queue,
  ) async {
    final dirty = collectDirtyIds(queue);
    final conflicts = <ExpenseConflict>[];
    final trip = res['trip'];
    if (trip is Map && !dirty.contains(trip['id'])) {
      await _db
          .into(_db.tripsTable)
          .insertOnConflictUpdate(tripToCompanion(tripFromRow(Map<String, dynamic>.from(trip))));
    }
    for (final r in _rowsOf(res, 'members')) {
      if (dirty.contains(r['id'])) continue;
      await _db.into(_db.membersTable).insertOnConflictUpdate(memberToCompanion(memberFromRow(r), tripId));
    }
    for (final r in _rowsOf(res, 'groups')) {
      if (dirty.contains(r['id'])) continue;
      await _db.into(_db.groupsTable).insertOnConflictUpdate(groupToCompanion(groupFromRow(r, const []), tripId));
    }
    // group_members arrives as a full snapshot: replace for clean groups.
    final mappings = _rowsOf(res, 'group_members');
    if (mappings.isNotEmpty || _rowsOf(res, 'groups').isNotEmpty) {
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
    for (final r in _rowsOf(res, 'categories')) {
      if (dirty.contains(r['id'])) continue;
      await _db.into(_db.categoriesTable).insertOnConflictUpdate(categoryToCompanion(categoryFromRow(r), tripId));
    }

    final serverExpenses = <Expense>[];
    for (final r in _rowsOf(res, 'expenses')) {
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

    final deletable = _tombstones(res).where((id) => !dirty.contains(id)).toList();
    await (_db.delete(_db.expensesTable)..where((x) => x.id.isIn(deletable))).go();
    // Re-add the ones still in the bin (they are tombstones to the delta feed
    // but must stay restorable for 24 h).
    await _saveRecycled(recycled, dirty);
    await _writeCursor(_cursorKey(tripId), res['server_time'] as String);
    return PullResult(conflicts);
  }

  Future<void> _saveRecycled(List<Map<String, dynamic>> recycled, Set<String> dirty) async {
    for (final r in recycled) {
      if (dirty.contains(r['id'])) continue;
      await _db.into(_db.expensesTable).insertOnConflictUpdate(expenseToCompanion(expenseFromRow(r)));
    }
  }

  /// Itinerary stops and chat. The chat cursor moves to the newest change read, unless a row was held back because
  /// of an unsent local change: that row must come back on the next read.
  Future<void> _saveExtras(String tripId, _Extras extras, Set<String> dirty) async {
    for (final r in extras.stops) {
      final item = itineraryFromRow(r);
      if (dirty.contains(item.id)) continue;
      await _db
          .into(_db.itineraryTable)
          .insertOnConflictUpdate(
            ItineraryTableCompanion.insert(id: item.id, tripId: tripId, domainJson: jsonEncode(item.toJson())),
          );
    }
    DateTime? newest;
    var heldBack = false;
    for (final r in extras.messages) {
      final id = r['id'] as String?;
      if (id == null) continue;
      if (dirty.contains(id)) {
        heldBack = true;
        continue;
      }
      final changed = DateTime.tryParse(r['updated_at'] as String? ?? '');
      if (changed != null && (newest == null || changed.isAfter(newest))) newest = changed;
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
    if (newest != null && !heldBack) await _writeCursor(_chatCursorKey(tripId), newest.toUtc().toIso8601String());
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
      await (_db.delete(_db.syncMetaTable)..where((t) => t.key.isIn(cursorKeys(tripId)))).go();
      await (_db.delete(_db.tripsTable)..where((t) => t.id.equals(tripId))).go();
    });
  }
}
