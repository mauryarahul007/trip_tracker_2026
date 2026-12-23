import '../models/expense.dart';
import '../models/group.dart';
import '../models/member.dart';
import '../models/trip.dart';
import 'refunds.dart';

class Transfer {
  final String from;
  final String to;
  final String fromLabel;
  final String toLabel;
  final String fromMemberId;
  final String toMemberId;
  final double amount;

  const Transfer({
    required this.from,
    required this.to,
    required this.fromLabel,
    required this.toLabel,
    required this.fromMemberId,
    required this.toMemberId,
    required this.amount,
  });

  Map<String, dynamic> toJson() => {
    'from': from,
    'to': to,
    'fromLabel': fromLabel,
    'toLabel': toLabel,
    'fromMemberId': fromMemberId,
    'toMemberId': toMemberId,
    'amount': amount,
  };

  factory Transfer.fromJson(Map<String, dynamic> json) => Transfer(
    from: json['from'] as String,
    to: json['to'] as String,
    fromLabel: json['fromLabel'] as String,
    toLabel: json['toLabel'] as String,
    fromMemberId: json['fromMemberId'] as String,
    toMemberId: json['toMemberId'] as String,
    amount: (json['amount'] as num).toDouble(),
  );
}

class PairSettlementGroup {
  final String fromMemberId;
  final String toMemberId;
  double totalPaid;
  final List<Expense> payments;

  PairSettlementGroup({
    required this.fromMemberId,
    required this.toMemberId,
    required this.totalPaid,
    required this.payments,
  });

  Map<String, dynamic> toJson() => {
    'fromMemberId': fromMemberId,
    'toMemberId': toMemberId,
    'totalPaid': totalPaid,
    'payments': payments.map((e) => e.toJson()).toList(),
  };
}

class MemberBalance {
  final String memberId;
  final String name;
  final double balance;

  const MemberBalance({required this.memberId, required this.name, required this.balance});

  Map<String, dynamic> toJson() => {'memberId': memberId, 'name': name, 'balance': balance};

  factory MemberBalance.fromJson(Map<String, dynamic> json) => MemberBalance(
    memberId: json['memberId'] as String,
    name: json['name'] as String,
    balance: (json['balance'] as num).toDouble(),
  );
}

class SettlementNode {
  final String id;
  final String name;
  final List<String> memberIds;
  double balance;

  SettlementNode({required this.id, required this.name, required this.memberIds, required this.balance});
}

class SettlementCloseoutSummary {
  final bool isFullySettled;
  final double totalOutstanding;
  final int transferCount;
  final int unsettledMemberCount;

  const SettlementCloseoutSummary({
    required this.isFullySettled,
    required this.totalOutstanding,
    required this.transferCount,
    required this.unsettledMemberCount,
  });

  Map<String, dynamic> toJson() => {
    'isFullySettled': isFullySettled,
    'totalOutstanding': totalOutstanding,
    'transferCount': transferCount,
    'unsettledMemberCount': unsettledMemberCount,
  };
}

class SettlementResult {
  final List<MemberBalance> balances;
  final List<Transfer> transfers;
  final bool isSimplified;

  const SettlementResult({required this.balances, required this.transfers, required this.isSimplified});

  Map<String, dynamic> toJson() => {
    'balances': balances.map((b) => b.toJson()).toList(),
    'transfers': transfers.map((t) => t.toJson()).toList(),
    'isSimplified': isSimplified,
  };
}

double _roundToTwo(double val) {
  return double.parse(val.toStringAsFixed(2));
}

List<PairSettlementGroup> groupSettlementsByPair(List<Expense> settlementExpenses) {
  final groups = <String, PairSettlementGroup>{};

  for (final expense in settlementExpenses) {
    final fromMemberId = expense.paidBy;
    if (expense.splitMemberIds.isEmpty) continue;
    final toMemberId = expense.splitMemberIds[0];
    if (toMemberId.isEmpty) continue;

    final key = '$fromMemberId:$toMemberId';
    final existing = groups[key];
    if (existing != null) {
      existing.totalPaid += expense.amount;
      existing.payments.add(expense);
    } else {
      groups[key] = PairSettlementGroup(
        fromMemberId: fromMemberId,
        toMemberId: toMemberId,
        totalPaid: expense.amount,
        payments: [expense],
      );
    }
  }

  final result = groups.values.map((group) {
    final sortedPayments = List<Expense>.from(group.payments)..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return PairSettlementGroup(
      fromMemberId: group.fromMemberId,
      toMemberId: group.toMemberId,
      totalPaid: group.totalPaid,
      payments: sortedPayments,
    );
  }).toList();

  result.sort((a, b) => b.totalPaid.compareTo(a.totalPaid));
  return result;
}

List<SettlementNode> buildSettlementNodes(List<MemberBalance> balances, List<Group> groups) {
  final groupOfMember = <String, Group>{};
  for (final g in groups) {
    for (final mid in g.memberIds) {
      groupOfMember.putIfAbsent(mid, () => g);
    }
  }

  final nodeMap = <String, SettlementNode>{};
  for (final b in balances) {
    final grp = groupOfMember[b.memberId];
    final key = grp != null ? 'group:${grp.id}' : 'member:${b.memberId}';
    final existing = nodeMap[key];
    if (existing == null) {
      nodeMap[key] = SettlementNode(
        id: key,
        name: grp != null ? grp.name : b.name,
        memberIds: [b.memberId],
        balance: b.balance,
      );
    } else {
      existing.memberIds.add(b.memberId);
      existing.balance = _roundToTwo(existing.balance + b.balance);
    }
  }

  return nodeMap.values.toList();
}

/// The member ids to record a settlement under when [recorderMemberId] taps
/// Settle (web: `settlementPartiesForRecorder`). The expenses insert policy
/// only lets a non-admin record a row where they are the payer or the
/// creditor, but [_pickRepresentative] can name a groupmate -- and a partial
/// payment can flip which groupmate it names -- so a recorder inside a merged
/// group node stands in for that side. First group wins, as in [buildSettlementNodes].
({String fromMemberId, String toMemberId}) settlementPartiesForRecorder(
  Transfer t,
  String? recorderMemberId,
  List<Group> groups,
) {
  final unchanged = (fromMemberId: t.fromMemberId, toMemberId: t.toMemberId);
  final me = recorderMemberId;
  if (me == null || me == t.fromMemberId || me == t.toMemberId) return unchanged;
  final recorderNode = groups.where((g) => g.memberIds.contains(me)).firstOrNull;
  if (recorderNode == null) return unchanged;
  if (t.from == 'group:${recorderNode.id}') return (fromMemberId: me, toMemberId: t.toMemberId);
  if (t.to == 'group:${recorderNode.id}') return (fromMemberId: t.fromMemberId, toMemberId: me);
  return unchanged;
}

String _pickRepresentative(List<String> memberIds, List<MemberBalance> balances, String direction) {
  if (memberIds.isEmpty) return '';
  var best = memberIds[0];
  var bestBal = balances
      .firstWhere(
        (b) => b.memberId == best,
        orElse: () => MemberBalance(memberId: best, name: '', balance: 0),
      )
      .balance;

  for (int i = 1; i < memberIds.length; i++) {
    final id = memberIds[i];
    final bal = balances
        .firstWhere(
          (b) => b.memberId == id,
          orElse: () => MemberBalance(memberId: id, name: '', balance: 0),
        )
        .balance;
    if (direction == 'debtor') {
      if (bal < bestBal) {
        best = id;
        bestBal = bal;
      }
    } else {
      if (bal > bestBal) {
        best = id;
        bestBal = bal;
      }
    }
  }
  return best;
}

List<Transfer> _matchDebtorsToCreditors(List<SettlementNode> nodes, List<MemberBalance> balances) {
  final debtors = nodes
      .where((n) => n.balance < -0.01)
      .map((n) => SettlementNode(id: n.id, name: n.name, memberIds: List.from(n.memberIds), balance: n.balance))
      .toList();

  final creditors = nodes
      .where((n) => n.balance > 0.01)
      .map((n) => SettlementNode(id: n.id, name: n.name, memberIds: List.from(n.memberIds), balance: n.balance))
      .toList();

  final transfers = <Transfer>[];

  while (debtors.isNotEmpty && creditors.isNotEmpty) {
    debtors.sort((a, b) => a.balance.compareTo(b.balance));
    creditors.sort((a, b) => b.balance.compareTo(a.balance));

    final debtor = debtors[0];
    final creditor = creditors[0];

    final amountToSettle = (-debtor.balance < creditor.balance) ? -debtor.balance : creditor.balance;

    if (amountToSettle > 0.005) {
      transfers.add(
        Transfer(
          from: debtor.id,
          to: creditor.id,
          fromLabel: debtor.name,
          toLabel: creditor.name,
          fromMemberId: _pickRepresentative(debtor.memberIds, balances, 'debtor'),
          toMemberId: _pickRepresentative(creditor.memberIds, balances, 'creditor'),
          amount: _roundToTwo(amountToSettle),
        ),
      );

      debtor.balance += amountToSettle;
      creditor.balance -= amountToSettle;
    }

    if (debtor.balance.abs() < 0.01) debtors.removeAt(0);
    if (creditor.balance.abs() < 0.01) creditors.removeAt(0);
  }

  return transfers;
}

List<Transfer> calculateGroupInternalTransfers(List<MemberBalance> balances, Group group) {
  final memberNodes = group.memberIds.map((mid) {
    final b = balances.firstWhere(
      (bal) => bal.memberId == mid,
      orElse: () => MemberBalance(memberId: mid, name: removedMemberName, balance: 0),
    );
    return SettlementNode(id: 'member:$mid', name: b.name, memberIds: [mid], balance: b.balance);
  }).toList();
  return _matchDebtorsToCreditors(memberNodes, balances);
}

const removedMemberName = 'Removed member';

/// Everyone the trip's money involves: its members, plus anyone a bill still names after being removed. Leaving them
/// out drops their share, so someone is owed money that nobody owes and the trip reads as settled.
List<String> _ledgerIds(Trip trip, List<Expense> expenses) {
  if (trip.memberIds.isEmpty) return const []; // members not loaded yet
  final known = trip.memberIds.toSet();
  final net = <String, double>{};
  void add(String id, double amount) {
    if (id.isNotEmpty && !known.contains(id)) net[id] = (net[id] ?? 0) + amount;
  }

  for (final e in expenses) {
    final paid = e.paidByShares;
    if (paid != null && paid.isNotEmpty) {
      paid.forEach(add);
    } else {
      add(e.paidBy, e.amount);
    }
    e.resolvedShares.forEach((id, share) => add(id, -share));
  }
  final removed = [
    for (final entry in net.entries)
      if (entry.value.abs() >= 0.01) entry.key,
  ]..sort();
  return [...trip.memberIds, ...removed];
}

List<Transfer> calculateDirectSettlements(
  Trip trip,
  Map<String, Member> members,
  List<Expense> expenses, [
  List<Group> groups = const [],
]) {
  final activeTripExpenses = applyRefunds(
    expenses
        .where(
          (e) =>
              e.tripId == trip.id &&
              e.deletedAt == null &&
              e.approvalStatus != 'pending_approval' &&
              !e.excludeFromTotals,
        )
        .toList(),
  );

  final groupOfMember = <String, String>{};
  for (final g in groups) {
    for (final mid in g.memberIds) {
      groupOfMember.putIfAbsent(mid, () => g.id);
    }
  }

  final pairwise = <String, Map<String, double>>{};

  void addDebt(String debtor, String creditor, double amount) {
    if (debtor.isEmpty || creditor.isEmpty || debtor == creditor || amount <= 0.005) return;
    if (groupOfMember[debtor] != null && groupOfMember[debtor] == groupOfMember[creditor]) {
      return;
    }
    final debtorMap = pairwise.putIfAbsent(debtor, () => <String, double>{});
    debtorMap[creditor] = (debtorMap[creditor] ?? 0.0) + amount;
  }

  for (final exp in activeTripExpenses) {
    if (exp.isSettlementEntry) {
      final debtor = exp.paidBy;
      if (exp.splitMemberIds.isNotEmpty) {
        final creditor = exp.splitMemberIds[0];
        if (creditor.isNotEmpty) {
          addDebt(creditor, debtor, exp.amount);
        }
      }
    } else {
      final hasMultiPayers = exp.paidByShares != null && exp.paidByShares!.length > 1;
      if (hasMultiPayers && exp.amount > 0) {
        final payers = exp.paidByShares!.entries.toList();
        for (final borrowerEntry in exp.resolvedShares.entries) {
          final borrower = borrowerEntry.key;
          final share = borrowerEntry.value;
          if (share <= 0.005) continue;
          for (final payerEntry in payers) {
            final payer = payerEntry.key;
            final paidAmount = payerEntry.value;
            if (borrower != payer && paidAmount > 0.005) {
              final payerPortion = (paidAmount / exp.amount) * share;
              addDebt(borrower, payer, payerPortion);
            }
          }
        }
      } else {
        final payer = exp.paidBy;
        for (final borrowerEntry in exp.resolvedShares.entries) {
          final borrower = borrowerEntry.key;
          final share = borrowerEntry.value;
          if (borrower != payer && share > 0.005) {
            addDebt(borrower, payer, share);
          }
        }
      }
    }
  }

  final transfers = <Transfer>[];
  final processedPairs = <String>{};

  final ids = _ledgerIds(trip, activeTripExpenses);
  for (final idA in ids) {
    for (final idB in ids) {
      if (idA == idB) continue;
      final pairKey = idA.compareTo(idB) < 0 ? '$idA:$idB' : '$idB:$idA';
      if (processedPairs.contains(pairKey)) continue;
      processedPairs.add(pairKey);

      final debtAtoB = pairwise[idA]?[idB] ?? 0.0;
      final debtBtoA = pairwise[idB]?[idA] ?? 0.0;
      final net = _roundToTwo(debtAtoB - debtBtoA);

      if (net > 0.005) {
        final memA = members[idA];
        final memB = members[idB];
        transfers.add(
          Transfer(
            from: 'member:$idA',
            to: 'member:$idB',
            fromLabel: memA != null ? memA.name : removedMemberName,
            toLabel: memB != null ? memB.name : removedMemberName,
            fromMemberId: idA,
            toMemberId: idB,
            amount: net,
          ),
        );
      } else if (net < -0.005) {
        final memA = members[idA];
        final memB = members[idB];
        transfers.add(
          Transfer(
            from: 'member:$idB',
            to: 'member:$idA',
            fromLabel: memB != null ? memB.name : removedMemberName,
            toLabel: memA != null ? memA.name : removedMemberName,
            fromMemberId: idB,
            toMemberId: idA,
            amount: _roundToTwo(-net),
          ),
        );
      }
    }
  }

  transfers.sort((a, b) => b.amount.compareTo(a.amount));
  return transfers;
}

/// Each member's balance for display. A member of a group whose group is square (nobody in it owes or is owed
/// once the group is counted as one party) shows 0: inside a settled group the members' offsetting amounts are
/// the group's own business, so the Members page agrees with the Summary pass.
Map<String, double> memberBalancesForDisplay(List<MemberBalance> balances, List<Group> groups) {
  final out = {for (final b in balances) b.memberId: b.balance};
  for (final n in buildSettlementNodes(balances, groups)) {
    if (n.id.startsWith('group:') && n.balance.abs() < 0.01) {
      for (final m in n.memberIds) {
        out[m] = 0.0;
      }
    }
  }
  return out;
}

SettlementResult calculateSettlements(
  Trip trip,
  Map<String, Member> members,
  List<Expense> expenses, [
  List<Group> groups = const [],
  bool? simplifyDebts,
]) {
  final activeTripExpenses = applyRefunds(
    expenses
        .where(
          (e) =>
              e.tripId == trip.id &&
              e.deletedAt == null &&
              e.approvalStatus != 'pending_approval' &&
              !e.excludeFromTotals,
        )
        .toList(),
  );

  final netBalances = <String, double>{};
  final ids = _ledgerIds(trip, activeTripExpenses);
  for (final id in ids) {
    netBalances[id] = 0.0;
  }

  for (final exp in activeTripExpenses) {
    if (exp.paidByShares != null && exp.paidByShares!.isNotEmpty) {
      for (final entry in exp.paidByShares!.entries) {
        if (netBalances.containsKey(entry.key)) {
          netBalances[entry.key] = netBalances[entry.key]! + entry.value;
        }
      }
    } else if (netBalances.containsKey(exp.paidBy)) {
      netBalances[exp.paidBy] = netBalances[exp.paidBy]! + exp.amount;
    }

    for (final entry in exp.resolvedShares.entries) {
      if (netBalances.containsKey(entry.key)) {
        netBalances[entry.key] = netBalances[entry.key]! - entry.value;
      }
    }
  }

  final balances = ids.map((id) {
    final member = members[id];
    return MemberBalance(
      memberId: id,
      name: member != null ? member.name : removedMemberName,
      balance: _roundToTwo(netBalances[id] ?? 0.0),
    );
  }).toList();

  final shouldSimplify = simplifyDebts ?? trip.simplifyDebts;

  if (!shouldSimplify) {
    final directTransfers = calculateDirectSettlements(trip, members, expenses, groups);
    // A recorded settlement only cancels the exact pair it names. Paid to someone else (as "Fewest payments" does),
    // the pair debts stay and per-person shows money owed while every real balance is square. Settled is a fact
    // about the balances (a group counts as one party), so: all square means nothing is owed, and a list that does
    // not add up to the real balances falls back to one that does.
    final nodes = buildSettlementNodes(balances, groups);
    if (nodes.every((n) => n.balance.abs() < 0.01)) {
      return SettlementResult(balances: balances, transfers: const [], isSimplified: false);
    }
    final nodeOf = {
      for (final n in nodes)
        for (final m in n.memberIds) m: n.id,
    };
    final implied = <String, double>{};
    final flows = <String>{};
    for (final t in directTransfers) {
      final f = nodeOf[t.fromMemberId], to = nodeOf[t.toMemberId];
      if (f != null) implied[f] = (implied[f] ?? 0) - t.amount;
      if (to != null) implied[to] = (implied[to] ?? 0) + t.amount;
      flows.add('$f>$to');
    }
    // Money going both ways between the same two parties (a group is one party) is not a payable list: the pass
    // says one side owes the net while the per-person rows tell the other side to pay. Settle the net instead.
    final crossing = flows.any((k) {
      final i = k.indexOf('>');
      return flows.contains('${k.substring(i + 1)}>${k.substring(0, i)}');
    });
    if (crossing || nodes.any((n) => ((implied[n.id] ?? 0) - n.balance).abs() > 0.02)) {
      return SettlementResult(
        balances: balances,
        transfers: _matchDebtorsToCreditors(nodes, balances),
        isSimplified: false,
      );
    }
    return SettlementResult(balances: balances, transfers: directTransfers, isSimplified: false);
  }

  final nodes = buildSettlementNodes(balances, groups);
  final transfers = _matchDebtorsToCreditors(nodes, balances);

  return SettlementResult(balances: balances, transfers: transfers, isSimplified: true);
}

SettlementCloseoutSummary summarizeSettlement(List<dynamic> balances, List<dynamic> transfers) {
  double totalOutstanding = 0.0;
  for (final t in transfers) {
    if (t is Transfer) {
      totalOutstanding += t.amount;
    } else if (t is Map<String, dynamic>) {
      totalOutstanding += (t['amount'] as num).toDouble();
    }
  }

  int unsettledCount = 0;
  for (final b in balances) {
    double bal = 0.0;
    if (b is MemberBalance) {
      bal = b.balance;
    } else if (b is Map<String, dynamic>) {
      bal = (b['balance'] as num).toDouble();
    }
    if (bal.abs() >= 0.01) {
      unsettledCount++;
    }
  }

  return SettlementCloseoutSummary(
    isFullySettled: transfers.isEmpty || totalOutstanding < 0.01,
    totalOutstanding: totalOutstanding,
    transferCount: transfers.length,
    unsettledMemberCount: unsettledCount,
  );
}

/// Balances by group and who pays whom between groups. Members in no group stay their own node, so
/// the flows always cover everyone; money moving inside one group nets out and never appears.
class GroupLedger {
  const GroupLedger({required this.nodes, required this.flows});
  final List<SettlementNode> nodes;
  final List<Transfer> flows;

  bool get hasGroups => nodes.any((n) => n.id.startsWith('group:'));
}

GroupLedger calculateGroupLedger(List<MemberBalance> balances, List<Group> groups) {
  final nodes = buildSettlementNodes(balances, groups);
  return GroupLedger(nodes: nodes, flows: _matchDebtorsToCreditors(nodes, balances));
}
