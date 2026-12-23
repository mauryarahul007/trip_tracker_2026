/// Moving a leaving member's balance to other people (flag `enableCoverOnRemove`). Old bills stay as they are: each
/// move is recorded as a settlement entry. Mirrors web utils/coverShare.ts.
library;

/// One entry to record; [fromId] is its payer.
typedef CoverMove = ({String fromId, String toId, double amount});

/// The entries that bring [leaverId]'s [balance] to zero. Negative balance: they owe, and each taker takes on part of
/// that debt. Positive: they are owed, and each taker takes over part of it.
List<CoverMove> planCover(String leaverId, double balance, List<String> takerIds) {
  final total = (balance.abs() * 100).round();
  final takers = [
    for (final id in takerIds)
      if (id != leaverId) id,
  ];
  if (total == 0 || takers.isEmpty) return const [];
  final each = total ~/ takers.length;
  final spare = total - each * takers.length;
  return [
    for (final (i, id) in takers.indexed)
      if (each + (i < spare ? 1 : 0) > 0)
        (
          fromId: balance < 0 ? leaverId : id,
          toId: balance < 0 ? id : leaverId,
          amount: (each + (i < spare ? 1 : 0)) / 100,
        ),
  ];
}

String coverNote(double balance, String takerName, String leaverName) =>
    balance < 0 ? "$takerName covers $leaverName's share" : '$takerName takes over what $leaverName is owed';
