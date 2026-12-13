import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/flags/compass_flags.dart';
import '../../expenses/application/expenses_providers.dart';
import '../../expenses/presentation/expenses_tab.dart';
import '../../expenses/presentation/ledger_tab.dart';
import '../application/trip_nav.dart';
import 'widgets/trip_get_started.dart';

/// Horizon Home: one scroll — balances hero, fold tiles, then truncated Spend.
class TripHomeTab extends ConsumerStatefulWidget {
  const TripHomeTab({required this.tripId, super.key});
  final String tripId;

  @override
  ConsumerState<TripHomeTab> createState() => _TripHomeTabState();
}

class _TripHomeTabState extends ConsumerState<TripHomeTab> {
  final _scroll = ScrollController();

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _runJump(TripHomeJump jump) async {
    if (jump == TripHomeJump.settlements) {
      final target = GlobalObjectKey('home-settlements-${widget.tripId}').currentContext;
      if (target != null) {
        await Scrollable.ensureVisible(
          target,
          alignment: 0.06,
          duration: const Duration(milliseconds: 420),
          curve: Curves.easeOutCubic,
        );
      } else if (_scroll.hasClients) {
        await _scroll.animateTo(
          _scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 420),
          curve: Curves.easeOutCubic,
        );
      }
    } else if (jump == TripHomeJump.top && _scroll.hasClients) {
      await _scroll.animateTo(0, duration: const Duration(milliseconds: 350), curve: Curves.easeOutCubic);
    }
    if (mounted) ref.read(tripHomeJumpProvider(widget.tripId).notifier).clear();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(tripHomeJumpProvider(widget.tripId), (prev, next) {
      if (next == TripHomeJump.none) return;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) unawaited(_runJump(next));
      });
    });
    if (!ref.watch(compassFlagProvider((horizonUiFlag, widget.tripId)))) {
      return LedgerTab(tripId: widget.tripId);
    }
    final loaded = ref.watch(tripExpensesProvider(widget.tripId)).value;
    final hasSpend = loaded != null && loaded.any((e) => e.deletedAt == null && !e.isSettlement);
    final Widget body;
    if (loaded == null) {
      body = LedgerTab(tripId: widget.tripId, embedded: true);
    } else if (!hasSpend) {
      body = TripGetStarted(tripId: widget.tripId);
    } else {
      body = ListView(
        key: const Key('trip-home-scroll'),
        controller: _scroll,
        padding: EdgeInsets.zero,
        children: [
          LedgerTab(tripId: widget.tripId, embedded: true),
          ExpensesTab(tripId: widget.tripId, embedded: true, homePreview: true),
        ],
      );
    }
    return KeyedSubtree(key: const Key('trip-home'), child: body);
  }
}
