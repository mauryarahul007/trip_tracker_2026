import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

QueryExecutor openAppConnection() {
  return LazyDatabase(() async {
    final dbFolder = await getApplicationDocumentsDirectory();
    final file = File(p.join(dbFolder.path, 'trip_tracker.sqlite'));
    return NativeDatabase.createInBackground(
      file,
      // Wait out transient lock contention (e.g. two writers racing at cold
      // start) instead of throwing SqliteException(5) "database is locked"
      // immediately.
      setup: (db) => db.execute('PRAGMA busy_timeout = 5000;'),
    );
  });
}

QueryExecutor openMemoryConnection({bool logStatements = false}) => NativeDatabase.memory(logStatements: logStatements);
