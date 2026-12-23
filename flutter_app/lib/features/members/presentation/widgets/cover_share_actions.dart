import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/clock.dart';
import '../../../../core/format/money.dart';
import '../../../../data/providers.dart';
import '../../../../domain/logic/cover_share.dart';
import '../../../../domain/logic/expense_form_logic.dart' show ExpenseSubmission, todayDateString;
import '../../../../domain/logic/settle_up.dart';
import '../../../../domain/logic/settlement.dart';
import '../../../../domain/models/member.dart';
import '../../../../domain/repositories/repositories.dart';
import '../../../expenses/application/expenses_providers.dart';
import 'cover_share_dialog.dart';

/// Name given to a deleted person who is put back so their balance can be settled.
const formerMemberName = 'Former member';

/// The entry for [from] paying [to], as Settle up would save it.
ExpenseSubmission? _payment(
  ({String id, String name}) from,
  ({String id, String name}) to,
  double amount, {
  required String currency,
  required String date,
  String note = '',
}) => planSettlement(
  Transfer(
    from: 'member:${from.id}',
    to: 'member:${to.id}',
    fromLabel: from.name,
    toLabel: to.name,
    fromMemberId: from.id,
    toMemberId: to.id,
    amount: amount,
  ),
  amount: amount,
  currency: currency,
  date: date,
  note: note,
)?.submission;

/// Saves the entries that move [leaver]'s [balance] to [takerIds]; false when one could not be saved.
Future<bool> recordCover(
  ExpenseRepository repo, {
  required String tripId,
  required String userId,
  required String currency,
  required String date,
  required ({String id, String name}) leaver,
  required double balance,
  required List<String> takerIds,
  required Map<String, String> names,
}) async {
  ({String id, String name}) person(String id) => (id: id, name: id == leaver.id ? leaver.name : names[id] ?? '');
  for (final move in planCover(leaver.id, balance, takerIds)) {
    final from = person(move.fromId);
    final to = person(move.toId);
    final taker = move.fromId == leaver.id ? to : from;
    final submission = _payment(
      from,
      to,
      move.amount,
      currency: currency,
      date: date,
      note: coverNote(balance, taker.name, leaver.name),
    );
    if (submission == null) continue;
    final result = await repo.submit(submission, tripId: tripId, userId: userId);
    if (!result.isOk) return false;
  }
  return true;
}

/// A payment with someone who was deleted (flag `enableCoverOnRemove`): mark it paid, or choose who covers it.
/// Offered to the person on the other side of the payment and to organizers. Null when not offered, false when
/// cancelled or not saved, true when recorded.
Future<bool?> settleRemovedMember(
  BuildContext context,
  WidgetRef ref, {
  required String tripId,
  required String currency,
  required Transfer transfer,
  required double amount,
}) async {
  if (!(ref.read(flagProvider(('enableCoverOnRemove', tripId))).value ?? false)) return null;
  final members = ref.read(tripMembersProvider(tripId)).value ?? const <Member>[];
  final goneIsPayer = transfer.fromLabel == removedMemberName;
  final goneId = goneIsPayer ? transfer.fromMemberId : transfer.toMemberId;
  final otherId = goneIsPayer ? transfer.toMemberId : transfer.fromMemberId;
  if (members.any((m) => m.id == goneId) || !members.any((m) => m.id == otherId)) return null;
  if (otherId != ref.read(myMemberIdProvider(tripId)) && !ref.read(isTripAdminProvider(tripId))) return null;
  final balance =
      ref.read(tripSettlementProvider(tripId))?.balances.where((b) => b.memberId == goneId).firstOrNull?.balance ?? 0;
  if (balance.abs() < 0.01) return null;

  final takers = [
    for (final m in members)
      if (!m.archived) m,
  ];
  final owes = balance < 0;
  final total = formatMoney(context, balance.abs(), currency);
  final messenger = ScaffoldMessenger.of(context);
  final date = todayDateString(ref.read(nowProvider)());
  final settle = ref.read(settleRemovedMemberProvider);
  final choice = await showCoverShareDialog(
    context,
    name: removedMemberName,
    amount: total,
    owes: owes,
    takers: takers,
    title: '$removedMemberName ${owes ? 'owes' : 'is owed'} $total',
    message: 'This person was removed from the trip. Your bills stay as they are.',
    keepLabel: 'Mark ${formatMoney(context, amount, currency)} as paid',
    confirmLabel: 'Confirm',
  );
  if (choice == null) return false;

  final names = {for (final m in members) m.id: m.name, goneId: formerMemberName};
  String title(String from, String to) => 'Settlement: ${names[from]} ➔ ${names[to]}';
  final entries = <RemovedEntry>[
    if (choice == coverKeep)
      (
        from: transfer.fromMemberId,
        to: transfer.toMemberId,
        amount: amount,
        title: title(transfer.fromMemberId, transfer.toMemberId),
      )
    else
      for (final move in planCover(goneId, balance, choice == coverSplit ? [for (final m in takers) m.id] : [choice]))
        (
          from: move.fromId,
          to: move.toId,
          amount: move.amount,
          title:
              '${title(move.fromId, move.toId)} — '
              '${coverNote(balance, names[move.fromId == goneId ? move.toId : move.fromId] ?? '', formerMemberName)}',
        ),
  ];
  var ok = true;
  try {
    await settle(tripId: tripId, memberId: goneId, date: date, entries: entries);
  } catch (e) {
    debugPrint('settle_removed_member failed: $e');
    ok = false;
  }
  messenger.showSnackBar(
    SnackBar(content: Text(ok ? 'Recorded' : 'Could not record it. Check your connection and try again.')),
  );
  return ok;
}
