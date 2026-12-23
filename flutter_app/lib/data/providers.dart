import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/env/app_env.dart';
import '../core/flags/flag_overrides.dart';
import '../core/network/connectivity_provider.dart';
import '../core/storage/prefs.dart';
import '../domain/repositories/repositories.dart';
import 'local/app_database.dart';
import 'realtime/realtime_manager.dart';
import 'realtime/realtime_source.dart';
import 'repositories/drift_flags_repository.dart';
import 'repositories/drift_repositories.dart';
import 'repositories/supabase_auth_repository.dart';
import 'repositories/supabase_join_share_repository.dart';
import 'supabase/supabase_gateway.dart';
import 'remote/expense_online_api.dart';
import 'storage/receipt_store.dart';
import 'sync/expense_side_effects.dart';
import '../features/notifications/application/push_providers.dart';
import 'sync/conflict_store.dart';
import 'sync/outbox_store.dart';
import 'sync/supabase_outbox_remote.dart';
import 'sync/sync_coordinator.dart';
import 'sync/sync_engine.dart';
import 'sync/trip_pull_sync.dart';

final outboxStoreProvider = Provider<OutboxStore>((ref) => OutboxStore(ref.watch(appDatabaseProvider)));

final syncEngineProvider = Provider<SyncEngine>((ref) {
  final auth = ref.watch(supabaseGatewayProvider).auth;
  final engine = SyncEngine(
    store: ref.watch(outboxStoreProvider),
    remote: () {
      final client = ref.watch(supabaseGatewayProvider).client;
      return SupabaseOutboxRemote(
        client,
        effects: ExpenseSideEffects(
          receipts: SupabaseReceiptUploader(client, ref.watch(appDatabaseProvider)),
          chat: SupabaseChatEventSender(client),
          push: SupabaseExpensePushSender(client),
        ),
      );
    }(),
    isOnline: checkInitialConnection,
    ensureSession: () async {
      final s = auth.currentSession;
      if (s == null) return false;
      final exp = s.expiresAt;
      final nearExpiry =
          exp != null &&
          DateTime.fromMillisecondsSinceEpoch(exp * 1000).difference(DateTime.now()) < const Duration(seconds: 60);
      if (!nearExpiry) return true;
      try {
        await auth.refreshSession();
        return true;
      } catch (_) {
        return false; // pause; queued work is kept
      }
    },
  );
  ref.onDispose(engine.dispose);
  return engine;
});

final tripPullSyncProvider = Provider<TripPullSync>(
  (ref) => TripPullSync(
    ref.watch(appDatabaseProvider),
    ref.watch(outboxStoreProvider),
    SupabaseTripReader(ref.watch(supabaseGatewayProvider).client),
  ),
);

/// One entry of [SettleRemovedMember]: `from` pays `to`.
typedef RemovedEntry = ({String from, String to, double amount, String title});

typedef SettleRemovedMember = Future<void> Function({
  required String tripId,
  required String memberId,
  required String date,
  required List<RemovedEntry> entries,
});

/// Puts a deleted person back as "Former member" and records [RemovedEntry]s in one database step (migration 0129),
/// then pulls the trip. Online only.
final settleRemovedMemberProvider = Provider<SettleRemovedMember>(
  (ref) => ({required tripId, required memberId, required date, required entries}) async {
    final pull = ref.read(tripPullSyncProvider);
    await ref
        .read(supabaseGatewayProvider)
        .client
        .rpc<dynamic>(
          'settle_removed_member',
          params: {
            'p_trip_id': tripId,
            'p_member_id': memberId,
            'p_date': date,
            'p_entries': [
              for (final e in entries) {'from': e.from, 'to': e.to, 'amount': e.amount, 'title': e.title},
            ],
          },
        );
    await pull.syncTrip(tripId);
  },
);

final realtimeManagerProvider = Provider<RealtimeManager>((ref) {
  final pull = ref.watch(tripPullSyncProvider);
  final m = RealtimeManager(
    source: SupabaseRealtimeSource(ref.watch(supabaseGatewayProvider).client),
    db: ref.watch(appDatabaseProvider),
    onResync: (tripId) async {
      await pull.syncTrip(tripId);
    },
  );
  ref.onDispose(m.dispose);
  return m;
});

final syncCoordinatorProvider = Provider<SyncCoordinator>((ref) {
  final c = SyncCoordinator(
    engine: ref.watch(syncEngineProvider),
    pull: ref.watch(tripPullSyncProvider),
    realtime: ref.watch(realtimeManagerProvider),
    onPulled: (results) {
      final store = ref.read(conflictStoreProvider.notifier);
      results.forEach((tripId, r) => store.setForTrip(tripId, r.conflicts));
    },
    onSynced: () => ref.read(lastSyncedProvider.notifier).mark(),
  );
  ref.onDispose(c.dispose);
  return c;
});

/// Guests/demo and no-backend builds are local-only: nothing to flush.
void Function() _requestSync(Ref ref) => () {
  final u = ref.read(authRepositoryProvider).currentUser;
  if (!AppEnv.current.hasBackend || u == null || u.isLocalOnly) return;
  ref.read(syncCoordinatorProvider).requestFlush();
};

/// The same guarded "flush now" the repositories call after a local write.
final requestSyncProvider = Provider<void Function()>(_requestSync);

final tripRepositoryProvider = Provider<TripRepository>(
  (ref) => DriftTripRepository(ref.watch(appDatabaseProvider), ref.watch(outboxStoreProvider), _requestSync(ref)),
);
final expenseRepositoryProvider = Provider<ExpenseRepository>(
  (ref) => DriftExpenseRepository(
    ref.watch(appDatabaseProvider),
    ref.watch(outboxStoreProvider),
    _requestSync(ref),
    api: AppEnv.current.hasBackend ? SupabaseExpenseOnlineApi(ref.watch(supabaseGatewayProvider).client) : null,
  ),
);

/// Receipt photos waiting to upload (file copies + bookkeeping).
final receiptStoreProvider = Provider<ReceiptStore>((ref) => ReceiptStore(ref.watch(appDatabaseProvider)));
final memberRepositoryProvider = Provider<MemberRepository>(
  (ref) => DriftMemberRepository(ref.watch(appDatabaseProvider), ref.watch(outboxStoreProvider), _requestSync(ref)),
);
final messageRepositoryProvider = Provider<MessageRepository>(
  (ref) => DriftMessageRepository(ref.watch(appDatabaseProvider), ref.watch(outboxStoreProvider), _requestSync(ref)),
);
final categoryRepositoryProvider = Provider<CategoryRepository>(
  (ref) => DriftCategoryRepository(ref.watch(appDatabaseProvider), ref.watch(outboxStoreProvider), _requestSync(ref)),
);

final itineraryRepositoryProvider = Provider<DriftItineraryRepository>(
  (ref) => DriftItineraryRepository(ref.watch(appDatabaseProvider), ref.watch(outboxStoreProvider), _requestSync(ref)),
);

final flagOverrideStoreProvider = Provider<FlagOverrideStore>(
  (ref) => FlagOverrideStore(ref.watch(sharedPreferencesProvider)),
);

final flagsRepositoryProvider = Provider<FlagsRepository>((ref) {
  final client = AppEnv.current.hasBackend ? ref.watch(supabaseGatewayProvider).client : null;
  final inner = DriftFlagsRepository(ref.watch(appDatabaseProvider), (tripId) async {
    if (client == null) return null; // local-only: registry defaults apply
    final res = await client.rpc<dynamic>('get_resolved_feature_flags', params: {'p_trip_id': tripId});
    if (res is! Map) return null;
    Map<String, bool> layer(Object? m) =>
        m is Map ? {for (final e in m.entries) e.key as String: e.value == true} : const {};
    return ResolvedFlags(global: layer(res['global']), trip: layer(res['trip']), user: layer(res['user']));
  });
  // QA overrides exist only outside prod, so a shipped build can never be flipped locally.
  return AppEnv.current.isProd ? inner : OverridableFlagsRepository(inner, ref.watch(flagOverrideStoreProvider));
});

/// Convenience: `ref.watch(flagProvider(('enableAchievements', null)))`.
final flagProvider = StreamProvider.family<bool, (String, String?)>(
  (ref, a) => ref.watch(flagsRepositoryProvider).watch(a.$1, tripId: a.$2),
);

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  final repo = SupabaseAuthRepository(
    AppEnv.current.hasBackend ? ref.watch(supabaseGatewayProvider).client : null,
    ref.watch(appDatabaseProvider),
    unregisterPush: (userId) => ref.read(pushServiceProvider).unregister(userId),
    beforeWipe: () async {
      await clearDrafts(ref.read(sharedPreferencesProvider));
      await ref.read(syncEngineProvider).flush(); // best effort; offline = no-op
    },
  );
  ref.onDispose(repo.dispose);
  return repo;
});

final joinRepositoryProvider = Provider<JoinRepository>(
  (ref) => SupabaseJoinRepository(ref.watch(supabaseGatewayProvider).client),
);
final shareRepositoryProvider = Provider<ShareRepository>(
  (ref) => SupabaseShareRepository(ref.watch(supabaseGatewayProvider).client),
);

/// When the app last finished a pull from the server (remembered on the device). Null until the first one.
class LastSynced extends Notifier<DateTime?> {
  static const _key = 'sync.last_at';

  @override
  DateTime? build() {
    final ms = ref.read(sharedPreferencesProvider).getInt(_key);
    return ms == null ? null : DateTime.fromMillisecondsSinceEpoch(ms);
  }

  void mark() {
    final now = DateTime.now();
    state = now;
    unawaited(ref.read(sharedPreferencesProvider).setInt(_key, now.millisecondsSinceEpoch));
  }
}

final lastSyncedProvider = NotifierProvider<LastSynced, DateTime?>(LastSynced.new);
