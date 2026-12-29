import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/domain/models/itinerary_item.dart';
import 'package:trip_tracker/data/mappers/row_mappers.dart';
import 'package:trip_tracker/data/local/app_database.dart';
import 'package:trip_tracker/data/repositories/drift_repositories.dart';
import 'package:trip_tracker/data/sync/outbox_store.dart';
import 'package:trip_tracker/data/sync/outbox_types.dart';
import 'package:trip_tracker/data/sync/trip_pull_sync.dart';
import 'package:trip_tracker/domain/models/checklist_item.dart';
import 'package:trip_tracker/domain/models/expense.dart';

class FakeReader extends TripRemoteReader {
  List<String> ids = [];
  final responses = <String, Map<String, dynamic>>{};
  final sinceCalls = <DateTime?>[];

  List<Map<String, dynamic>> recycled = [];
  List<Map<String, dynamic>> stops = [];
  List<Map<String, dynamic>> messages = [];
  var messageCalls = 0;
  var itineraryCalls = 0;
  var recycledCalls = 0;
  var changeCalls = 0;
  Completer<void>? extrasGate;

  /// When set, the server has `get_home_changes` and answers with [responses] in one go.
  bool homeRpc = false;
  final homeCursors = <Map<String, DateTime>>[];
  final messageSince = <DateTime?>[];

  @override
  Future<List<Map<String, dynamic>>?> homeChanges(Map<String, DateTime> cursors) async {
    if (!homeRpc) return null;
    homeCursors.add(cursors);
    final snapshot = [
      for (final id in ids) {...responses[id]!, 'trip_id': id, 'recycled': recycled},
    ];
    await gate?.future;
    return snapshot;
  }

  @override
  Future<List<Map<String, dynamic>>> itineraryItems(String tripId) async {
    itineraryCalls++;
    await extrasGate?.future;
    return stops;
  }

  @override
  Future<List<Map<String, dynamic>>> recycledExpenses(String tripId) async {
    recycledCalls++;
    await extrasGate?.future;
    return recycled;
  }

  @override
  Future<List<Map<String, dynamic>>> tripMessages(String tripId, {DateTime? since}) async {
    messageCalls++;
    messageSince.add(since);
    await extrasGate?.future;
    return messages;
  }

  @override
  Future<List<String>> myTripIds() async => ids;

  /// When set, a fetch takes its snapshot immediately but only returns once this completes (a slow network).
  Completer<void>? gate;

  @override
  Future<Map<String, dynamic>> tripChanges(String tripId, DateTime? since) async {
    changeCalls++;
    sinceCalls.add(since);
    final snapshot = responses[tripId]!;
    await gate?.future;
    return snapshot;
  }
}

Map<String, dynamic> tripRow(String id) => {
  'id': id,
  'name': 'Goa',
  'start_date': '2026-01-01',
  'end_date': '2026-01-05',
  'base_currency': 'INR',
  'owner_id': 'u1',
  'join_code': 'ABC123',
  'created_at': '2026-01-01T00:00:00Z',
  'updated_at': '2026-01-01T00:00:00Z',
};

Map<String, dynamic> expRow(String id, {double amount = 100, String? deletedAt}) => {
  'id': id,
  'trip_id': 't1',
  'title': 'Dinner',
  'amount': amount,
  'currency': 'INR',
  'category': 'Food',
  'date': '2026-01-02',
  'paid_by': 'm1',
  'split_mode': 'equal',
  'split_member_ids': ['m1', 'm2'],
  'resolved_shares': {'m1': 50, 'm2': 50},
  'is_settlement': false,
  'created_at': '2026-01-02T00:00:00Z',
  'updated_at': '2026-01-02T00:00:00Z',
};

Map<String, dynamic> changes({
  Map<String, dynamic>? trip,
  List<Map<String, dynamic>> expenses = const [],
  List<String> tombstones = const [],
  String time = '2026-01-03T00:00:00Z',
}) => {
  'server_time': time,
  'trip': trip,
  'members': [
    {'id': 'm1', 'trip_id': 't1', 'name': 'Asha', 'archived': false},
    {'id': 'm2', 'trip_id': 't1', 'name': 'Ben', 'archived': false},
  ],
  'groups': [
    {'id': 'g1', 'trip_id': 't1', 'name': 'Asha & Ben'},
  ],
  'group_members': [
    {'group_id': 'g1', 'member_id': 'm1'},
    {'group_id': 'g1', 'member_id': 'm2'},
  ],
  'categories': [
    {'id': 'c1', 'trip_id': 't1', 'name': 'Snacks', 'is_custom': true},
  ],
  'expenses': expenses,
  'tombstones': {'expenses': tombstones},
};

Expense localExpense(String id, {double amount = 10}) => Expense(
  id: id,
  tripId: 't1',
  title: 'Lunch',
  amount: amount,
  currency: 'INR',
  category: 'Food',
  date: '2026-01-02',
  paidBy: 'm1',
  splitMode: 'equal',
  splitMemberIds: const ['m1', 'm2'],
  resolvedShares: const {'m1': 5, 'm2': 5},
  createdAt: 0,
  updatedAt: 0,
);

void main() {
  late AppDatabase db;
  late OutboxStore outbox;
  late FakeReader reader;
  late TripPullSync pull;
  late DriftExpenseRepository expenses;
  late DriftMemberRepository members;
  late DriftTripRepository trips;
  late DriftCategoryRepository cats;
  var syncRequests = 0;

  setUp(() {
    db = AppDatabase.memory();
    outbox = OutboxStore(db);
    reader = FakeReader();
    pull = TripPullSync(db, outbox, reader);
    void req() => syncRequests++;
    expenses = DriftExpenseRepository(db, outbox, req);
    members = DriftMemberRepository(db, outbox, req);
    trips = DriftTripRepository(db, outbox, req);
    cats = DriftCategoryRepository(db, outbox, req);
    syncRequests = 0;
  });
  tearDown(() => db.close());

  group('a trip the server still has but this phone lost', () {
    setUp(() {
      reader
        ..ids = ['t1']
        ..responses['t1'] = changes(trip: tripRow('t1'));
    });

    test('is fetched in full, even though a sync cursor is left over', () async {
      await pull.syncAll();
      await db.delete(db.tripsTable).go();
      reader.sinceCalls.clear();
      await pull.syncAll();
      expect(reader.sinceCalls.single, isNull);
      expect((await db.select(db.tripsTable).get()).single.id, 't1');
    });

    test('stays gone while its delete is still waiting to be pushed', () async {
      await pull.syncAll();
      await trips.deleteTrip('t1');
      reader.sinceCalls.clear();
      reader.responses['t1'] = changes();
      await pull.syncAll();
      expect(await db.select(db.tripsTable).get(), isEmpty);
    });

    test('deleting a trip forgets its sync cursor', () async {
      await pull.syncAll();
      expect(await pull.cursor('t1'), isNotNull);
      await trips.deleteTrip('t1');
      expect(await pull.cursor('t1'), isNull);
    });
  });

  group('repositories (optimistic local write + outbox)', () {
    test('createTrip writes trip + owner member and enqueues one createTrip', () async {
      final id = await trips.createTrip(
        name: 'Goa',
        startDate: '2026-01-01',
        endDate: '2026-01-05',
        baseCurrency: 'INR',
        ownerId: 'u1',
        creatorName: 'Asha',
      );
      final trip = await trips.watchTrip(id).first;
      expect(trip!.name, 'Goa');
      expect(trip.memberIds, hasLength(1));
      final q = await outbox.all();
      expect(q.single.type, OutboxType.createTrip);
      expect(q.single.tripId, id);
      expect(syncRequests, 1);
    });

    test('expense add -> edit -> delete -> restore, offline', () async {
      await expenses.add(localExpense('e1'));
      expect((await expenses.watchActive('t1').first).single.amount, 10);
      await expenses.update(localExpense('e1', amount: 20));
      expect((await expenses.watchActive('t1').first).single.amount, 20);
      await expenses.delete('e1', userId: 'u1');
      expect(await expenses.watchActive('t1').first, isEmpty);
      expect((await expenses.watchRecycled('t1').first).single.id, 'e1');
      await expenses.restore('e1');
      expect((await expenses.watchActive('t1').first).single.deletedAt, isNull);
      expect((await outbox.all()).map((i) => i.type), [
        OutboxType.addExpense,
        OutboxType.updateExpense,
        OutboxType.deleteExpense,
        OutboxType.restoreExpense,
      ]);
    });

    test('upsert args carry the real RPC parameter names', () async {
      await expenses.add(localExpense('e1'));
      final args = (await outbox.all()).single.payload['args'] as Map;
      expect(args['p_id'], 'e1');
      expect(args['p_split_member_ids'], ['m1', 'm2']);
      expect(args['p_paid_by'], 'm1');
    });

    test('permanent delete and empty bin remove local rows', () async {
      await expenses.add(localExpense('e1'));
      await expenses.add(localExpense('e2'));
      await expenses.delete('e1', userId: 'u1');
      await expenses.emptyRecycleBin('t1');
      expect(await expenses.watchRecycled('t1').first, isEmpty);
      await expenses.permanentlyDelete('e2');
      expect(await expenses.watchActive('t1').first, isEmpty);
    });

    test('deleteMember dissolves small groups, renames auto-named ones', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      await pull.syncAll();
      final m3 = await members.addMember('t1', 'Cara');
      await members.updateGroup('g1', 'Asha & Ben', ['m1', 'm2']); // auto-named
      final g2 = await members.createGroup('t1', 'Goa Squad', ['m1', m3]); // custom-named
      await members.deleteMember('m2');
      final groups = await members.watchGroups('t1').first;
      expect(groups.map((g) => g.id), [g2]); // g1 left with 1 member -> dissolved
      final payload = (await outbox.all()).last.payload;
      expect(payload['groupsToDissolve'], ['g1']);
    });

    test('categories add/delete', () async {
      final id = await cats.add('t1', 'Fuel', icon: 'fuel');
      expect((await cats.watch('t1').first).single.name, 'Fuel');
      await cats.delete(id);
      expect(await cats.watch('t1').first, isEmpty);
      expect((await outbox.all()).map((i) => i.type), [OutboxType.addCategory, OutboxType.deleteCategory]);
    });
  });

  group('pull sync', () {
    test('initial sync hydrates trip, members, groups, categories, expenses', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      await pull.syncAll();
      final trip = await trips.watchTrip('t1').first;
      expect(trip!.joinCode, 'ABC123');
      expect(trip.memberIds, ['m1', 'm2']);
      expect(trip.groupIds, ['g1']);
      expect((await members.watchGroups('t1').first).single.memberIds, ['m1', 'm2']);
      final e = (await expenses.watchActive('t1').first).single;
      expect(e.splitMemberIds, ['m1', 'm2']);
      expect(e.resolvedShares, {'m1': 50.0, 'm2': 50.0});
      expect(reader.sinceCalls.single, isNull);
    });

    test('a stale fetch must not undo a checklist tick that was made and pushed while it was in flight', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      await pull.syncAll(); // hydrate: server has no checklist items

      // A slow fetch starts: it holds the OLD server snapshot.
      reader.gate = Completer<void>();
      final slow = pull.syncTrip('t1');
      await Future<void>.delayed(Duration.zero);

      // Meanwhile the user ticks an item. The write is queued, then the push succeeds and the queue empties.
      await trips.setChecklist('t1', [
        const ChecklistItem(id: 'c1', text: 'Card reader dongle', completed: true, createdAt: 1, updatedAt: 2),
      ]);
      for (final o in await outbox.all()) {
        await outbox.markDone(o.id);
      }
      // The server now has the tick (that is what the push did).
      reader.responses['t1'] = changes(
        trip: {
          ...tripRow('t1'),
          'checklist': [
            {'id': 'c1', 'text': 'Card reader dongle', 'completed': true, 'createdAt': 1, 'updatedAt': 2},
          ],
        },
      );

      reader.gate!.complete(); // the stale snapshot lands
      await slow;

      final item = (await trips.watchTrip('t1').first)!.checklist.single;
      expect((item.text, item.completed), ('Card reader dongle', true));
    });

    test('home pull leaves chat and itinerary for when a trip opens', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      await pull.syncAll();
      expect((await expenses.watchActive('t1').first).single.id, 'e1');
      expect((reader.messageCalls, reader.itineraryCalls, reader.recycledCalls), (0, 0, 0));
      await pull.syncTrip('t1');
      expect((reader.messageCalls, reader.itineraryCalls, reader.recycledCalls), (1, 1, 1));
    });

    test('opening a trip reads chat, itinerary, recycle bin and changes at the same time', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      reader
        ..gate = Completer<void>()
        ..extrasGate = Completer<void>();
      final done = pull.syncTrip('t1');
      await pumpEventQueue();
      expect((reader.changeCalls, reader.messageCalls, reader.itineraryCalls, reader.recycledCalls), (1, 1, 1, 1));
      reader.gate!.complete();
      reader.extrasGate!.complete();
      await done;
    });

    test('home pull fetches several trips at once', () async {
      reader.ids = ['t1', 't2'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      reader.responses['t2'] = changes(trip: tripRow('t2'));
      reader.gate = Completer<void>();
      final done = pull.syncAll();
      await Future<void>.delayed(Duration.zero);
      for (var i = 0; i < 20 && reader.changeCalls < 2; i++) {
        await Future<void>.delayed(const Duration(milliseconds: 10));
      }
      expect(reader.changeCalls, 2);
      reader.gate!.complete();
      await done;
    });

    test('incremental sync uses cursor minus skew', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      await pull.syncAll();
      await pull.syncAll();
      expect(reader.sinceCalls.last, DateTime.utc(2026, 1, 3).subtract(TripPullSync.skew));
    });

    test('tombstones hard-delete clean expenses', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      await pull.syncAll();
      reader.responses['t1'] = changes(tombstones: ['e1']);
      await pull.syncAll();
      expect(await expenses.watchActive('t1').first, isEmpty);
    });

    test('recycle bin: tombstoned expenses still inside the bin window stay restorable', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1'), expRow('e2')]);
      await pull.syncAll();
      // e1 is soft-deleted on the server: the delta feed reports a tombstone, the bin read returns the row.
      reader.responses['t1'] = changes(tombstones: ['e1']);
      reader.recycled = [
        {...expRow('e1'), 'deleted_at': '2026-01-02T10:00:00Z'},
      ];
      await pull.syncAll();
      expect((await expenses.watchActive('t1').first).map((e) => e.id), ['e2']);
      final bin = await expenses.watchRecycled('t1').first;
      expect(bin.single.id, 'e1');
      expect(bin.single.deletedAt, isNotNull);
      // Purged from the bin server-side: tombstone with nothing recycled removes it for good.
      reader.responses['t1'] = changes(tombstones: ['e1']);
      reader.recycled = [];
      await pull.syncAll();
      expect(await expenses.watchRecycled('t1').first, isEmpty);
    });

    test('dirty protection: pending local edit survives a pull and surfaces a conflict', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      await pull.syncAll();
      final local = (await expenses.watchActive('t1').first).single;
      await expenses.update(local.copyWith(amount: 999)); // unsynced edit
      reader.responses['t1'] = changes(expenses: [expRow('e1', amount: 200)]);
      final res = await pull.syncAll();
      expect((await expenses.watchActive('t1').first).single.amount, 999);
      final c = res['t1']!.conflicts.single;
      expect(c.local.amount, 999);
      expect(c.server.amount, 200);
      expect(c.queuedOp, OutboxType.updateExpense);
    });

    test('trip removed on server is dropped locally unless dirty', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      await pull.syncAll();
      reader.ids = [];
      await pull.syncAll();
      expect(await trips.watchTrips().first, isEmpty);
      expect(await expenses.watchActive('t1').first, isEmpty);
      expect(await pull.cursor('t1'), isNull);

      // A trip created offline (pending createTrip) must survive.
      final id = await trips.createTrip(
        name: 'New',
        startDate: '2026-02-01',
        endDate: '2026-02-02',
        baseCurrency: 'INR',
        ownerId: 'u1',
        creatorName: 'Asha',
      );
      await pull.syncAll();
      expect((await trips.watchTrips().first).single.id, id);
    });
  });

  group('one-request home (get_home_changes)', () {
    setUp(() => reader.homeRpc = true);

    Map<String, dynamic> trip2({Object? serverTime = '2026-01-03T00:00:00Z'}) => {
      'server_time': serverTime,
      'trip': tripRow('t2'),
      'members': [
        {'id': 'n1', 'trip_id': 't2', 'name': 'Cara', 'archived': false},
      ],
    };

    test('saves every trip from one request, in one go', () async {
      reader.ids = ['t1', 't2'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      reader.responses['t2'] = trip2();
      final seen = <int>[];
      final sub = trips.watchTrips().listen((t) => seen.add(t.length));
      await pumpEventQueue();
      final results = await pull.syncAll();
      await pumpEventQueue();
      expect(results.keys, ['t1', 't2']);
      expect(reader.homeCursors, hasLength(1));
      expect((reader.changeCalls, reader.messageCalls, reader.itineraryCalls, reader.recycledCalls), (0, 0, 0, 0));
      expect((await expenses.watchActive('t1').first).single.id, 'e1');
      expect(seen, [0, 2]); // the list never paints half a home
      await sub.cancel();
    });

    test('sends a cursor per held trip; a trip whose row was lost is asked for in full', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      await pull.syncAll();
      expect(reader.homeCursors.last, isEmpty);
      await pull.syncAll();
      expect(reader.homeCursors.last, {'t1': DateTime.utc(2026, 1, 3).subtract(TripPullSync.skew)});
      await db.delete(db.tripsTable).go();
      await pull.syncAll();
      expect(reader.homeCursors.last, isEmpty);
    });

    test('a removed trip goes; a deleted expense stays restorable without another request', () async {
      reader.ids = ['t1', 't2'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      reader.responses['t2'] = trip2();
      await pull.syncAll();
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(tombstones: ['e1']);
      reader.recycled = [
        {...expRow('e1'), 'deleted_at': '2026-01-02T10:00:00Z'},
      ];
      await pull.syncAll();
      expect((await trips.watchTrips().first).map((t) => t.id), ['t1']);
      expect(await expenses.watchActive('t1').first, isEmpty);
      expect((await expenses.watchRecycled('t1').first).single.id, 'e1');
      expect(reader.recycledCalls, 0);
    });

    test('an unsent edit survives and is reported as a conflict', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      await pull.syncAll();
      await expenses.update((await expenses.watchActive('t1').first).single.copyWith(amount: 999));
      reader.responses['t1'] = changes(expenses: [expRow('e1', amount: 200)]);
      final res = await pull.syncAll();
      expect((await expenses.watchActive('t1').first).single.amount, 999);
      expect(res['t1']!.conflicts.single.server.amount, 200);
    });

    test('a write made while the request is in flight makes it ask again', () async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      await pull.syncAll();
      reader.gate = Completer<void>();
      final slow = pull.syncAll();
      await pumpEventQueue();
      await expenses.add(localExpense('e9'));
      reader.gate!.complete();
      await slow;
      expect(reader.homeCursors, hasLength(3));
      expect((await expenses.watchActive('t1').first).single.id, 'e9');
    });

    test('one trip that cannot be saved does not take the others down', () async {
      reader.ids = ['t2', 't1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'), expenses: [expRow('e1')]);
      reader.responses['t2'] = trip2(serverTime: null);
      await expectLater(pull.syncAll(), throwsA(anything));
      expect((await trips.watchTrips().first).map((t) => t.id), ['t1']);
      expect(await pull.cursor('t2'), isNull);
    });
  });

  group('chat is read from where it left off', () {
    Map<String, dynamic> msg(String id, String updatedAt, {String body = 'hi'}) => {
      'id': id,
      'trip_id': 't1',
      'member_id': 'm1',
      'body': body,
      'kind': 'text',
      'created_at': '2026-01-02T00:00:00Z',
      'updated_at': updatedAt,
    };

    setUp(() {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
    });

    test('the next read starts at the newest change, and earlier messages stay', () async {
      reader.messages = [msg('a', '2026-01-02T00:00:00Z'), msg('b', '2026-01-02T09:00:00Z')];
      await pull.syncTrip('t1');
      reader.messages = [msg('a', '2026-01-02T10:00:00Z', body: 'edited')];
      await pull.syncTrip('t1');
      expect(reader.messageSince, [null, DateTime.utc(2026, 1, 2, 9).subtract(TripPullSync.skew)]);
      final rows = {for (final r in await db.select(db.tripMessagesTable).get()) r.id: r.message};
      expect(rows, {'a': 'edited', 'b': 'hi'});
    });

    test('a server without updated_at keeps sending the whole thread', () async {
      reader.messages = [msg('a', '')..remove('updated_at')];
      await pull.syncTrip('t1');
      await pull.syncTrip('t1');
      expect(reader.messageSince, [null, null]);
    });

    test('a message held back by an unsent local change is read again', () async {
      await outbox.enqueue(OutboxType.deleteMessage, {'id': 'a', 'deleted_at': 'x'}, tripId: 't1');
      reader.messages = [msg('a', '2026-01-02T00:00:00Z')];
      await pull.syncTrip('t1');
      await pull.syncTrip('t1');
      expect(reader.messageSince, [null, null]);
    });

    test('deleting the trip forgets the chat cursor too', () async {
      reader.messages = [msg('a', '2026-01-02T00:00:00Z')];
      await pull.syncTrip('t1');
      await trips.deleteTrip('t1');
      expect(await db.select(db.syncMetaTable).get(), isEmpty);
    });
  });

  group('shared itinerary', () {
    ItineraryItem stop(String id, {String title = 'Fort', String? link, int? deletedAt}) => ItineraryItem(
      id: id,
      tripId: 't1',
      date: '2026-01-02',
      title: title,
      linkedExpenseId: link,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: deletedAt,
    );

    Future<void> seedTrip() async {
      reader.ids = ['t1'];
      reader.responses['t1'] = changes(trip: tripRow('t1'));
      await pull.syncAll();
    }

    test('saving a stop queues one row for the server', () async {
      final repo = DriftItineraryRepository(db, outbox, () {});
      await repo.save([stop('s1', deletedAt: 5)]);
      final item = (await outbox.all()).single;
      expect(item.type, OutboxType.upsertItineraryItem);
      expect(item.payload['row']['trip_id'], 't1');
      expect(item.payload['row']['deleted_at'], 5);
      expect(await outbox.dirtyIds(), {'s1'});
    });

    test('pull brings in others\' stops and keeps an unsent local change', () async {
      await seedTrip();
      final repo = DriftItineraryRepository(db, outbox, () {});
      await repo.save([stop('mine', title: 'My edit')]);
      reader.stops = [itineraryToRow(stop('mine', title: 'Old')), itineraryToRow(stop('theirs', title: 'Beach'))];
      await pull.syncTrip('t1');
      final titles = {for (final i in await repo.all('t1')) i.id: i.title};
      expect(titles, {'mine': 'My edit', 'theirs': 'Beach'});
    });

    test('stops saved by an earlier version are shared once without overwriting the server', () async {
      await seedTrip();
      reader.stops = [itineraryToRow(stop('x-e1', title: 'Shared lunch', link: 'e1'))];
      await pull.syncTrip('t1');
      final repo = DriftItineraryRepository(db, outbox, () {});
      await repo.importLegacy('t1', [stop('old-random', title: 'My lunch', link: 'e1'), stop('s2')]);
      expect({for (final i in await repo.all('t1')) i.id: i.title}, {'x-e1': 'Shared lunch', 's2': 'Fort'});
      final queued = (await outbox.all()).single;
      expect(queued.payload['insertOnly'], isTrue);
      expect(queued.payload['row']['id'], 's2');
    });
  });
}
