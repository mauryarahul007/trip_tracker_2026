import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/format/money.dart';
import '../../../../core/platform/external_launcher.dart';
import '../../../../core/platform/haptics.dart';
import '../../../../core/platform/motion.dart';
import '../../../../domain/logic/itinerary_timeline_logic.dart';
import '../../../../domain/models/expense.dart';
import '../../../../domain/models/itinerary_item.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/confirm_dialog.dart';
import '../../../expenses/application/expenses_providers.dart';
import '../../application/itinerary_providers.dart';
import 'horizon_itinerary.dart' show ItineraryDayPill;
import 'itinerary_activity_sheet.dart';
import 'itinerary_expense_sync.dart';
import 'itinerary_stop_actions.dart';

const _headerHeight = 48.0;
const _stopHeight = 56.0;
const _emptyHeight = 60.0;

sealed class _Row {
  const _Row(this.day);
  final DayItineraryGroup day;
}

class _Header extends _Row {
  const _Header(super.day);
}

class _Stop extends _Row {
  const _Stop(super.day, this.item, {required this.first, required this.last});
  final ItineraryTimelineItem item;
  final bool first;
  final bool last;
}

class _Empty extends _Row {
  const _Empty(super.day);
}

String _time(ItineraryTimelineItem i) => (i.activityData != null ? i.activityData!.time : i.time)?.trim() ?? '';

/// The whole trip in one scroll, with the next stop pinned on top (flag `enableItineraryBoard`). Rows have fixed
/// heights: only those on screen are built, and a date pill can jump straight to its day.
class ItineraryBoard extends ConsumerStatefulWidget {
  const ItineraryBoard({
    required this.tripId,
    required this.days,
    required this.currency,
    this.tripStartDate,
    this.tripEndDate,
    this.now,
    super.key,
  });

  final String tripId;
  final List<DayItineraryGroup> days;
  final String currency;
  final String? tripStartDate;
  final String? tripEndDate;

  /// Test seam for "which stop is next".
  final DateTime? now;

  @override
  ConsumerState<ItineraryBoard> createState() => _ItineraryBoardState();
}

class _ItineraryBoardState extends ConsumerState<ItineraryBoard> {
  final _scroll = ScrollController();
  String? _selected;
  double _scale = 1;

  @override
  void initState() {
    super.initState();
    // During the trip, open on today.
    final today = widget.days.where((d) => d.isToday).firstOrNull;
    if (today != null) {
      _selected = today.date;
      WidgetsBinding.instance.addPostFrameCallback((_) => _jump(today.date, animate: false));
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  List<_Row> get _rows {
    final rows = <_Row>[];
    for (final day in widget.days) {
      rows.add(_Header(day));
      final stops = day.items.where((i) => i.kind != ItineraryItemKind.expense).toList()
        ..sort((a, b) => _time(a).compareTo(_time(b))); // untimed first
      if (stops.isEmpty) rows.add(_Empty(day));
      for (var i = 0; i < stops.length; i++) {
        rows.add(_Stop(day, stops[i], first: i == 0, last: i == stops.length - 1));
      }
    }
    return rows;
  }

  double _extent(_Row r) =>
      _scale *
      switch (r) {
        _Header() => _headerHeight,
        _Stop() => _stopHeight,
        _Empty() => _emptyHeight,
      };

  void _jump(String date, {bool animate = true}) {
    if (!mounted || !_scroll.hasClients) return;
    var offset = 0.0;
    for (final r in _rows) {
      if (r.day.date == date) break;
      offset += _extent(r);
    }
    final to = offset.clamp(0.0, _scroll.position.maxScrollExtent);
    final duration = animate ? AppMotion.of(context, AppMotion.base) : Duration.zero;
    if (duration == Duration.zero) {
      _scroll.jumpTo(to);
    } else {
      unawaited(_scroll.animateTo(to, duration: duration, curve: AppMotion.enter));
    }
  }

  void _add(String date) => ItineraryActivitySheet.show(
    context,
    tripId: widget.tripId,
    initialDate: date,
    tripStartDate: widget.tripStartDate,
    tripEndDate: widget.tripEndDate,
    quick: true,
  );

  void _actions(ItineraryItem item) => unawaited(
    showItineraryStopActions(context, ref, item, tripStartDate: widget.tripStartDate, tripEndDate: widget.tripEndDate),
  );

  /// Confirms, removes for everyone, and offers Undo.
  Future<void> _bulk({
    required String title,
    required int count,
    required String confirm,
    required Future<List<ItineraryItem>> Function(TripItineraryNotifier) remove,
  }) async {
    final stops = count == 1 ? '1 stop' : '$count stops';
    final ok = await ConfirmDialog.show(
      context: context,
      title: title,
      message: '$stops will be removed for everyone on this trip. Your expenses are not changed.',
      confirmLabel: confirm,
      isDestructive: true,
    );
    if (!ok || !mounted) return;
    final notifier = ref.read(tripItineraryProvider(widget.tripId).notifier);
    final messenger = ScaffoldMessenger.of(context);
    final gone = await remove(notifier);
    messenger.showSnackBar(
      SnackBar(
        content: Text('Removed ${gone.length == 1 ? '1 stop' : '${gone.length} stops'}'),
        // A snackbar with an action stays until dismissed unless told otherwise.
        duration: const Duration(seconds: 3),
        persist: false,
        showCloseIcon: true,
        action: SnackBarAction(label: 'Undo', onPressed: () => unawaited(notifier.restore(gone))),
      ),
    );
  }

  Widget _menu(List<ItineraryItem> plan, bool canBuild) {
    final t = context.tokens;
    final linked = plan.where((i) => i.linkedExpenseId != null).length;
    if (plan.isEmpty && !canBuild) return const SizedBox.shrink();
    return PopupMenuButton<String>(
      key: const Key('itin-menu'),
      tooltip: 'Plan actions',
      icon: Icon(Icons.more_horiz_rounded, color: t.textPrimary),
      onSelected: (value) => unawaited(switch (value) {
        'sync' => syncItineraryFromTripExpenses(ref: ref, context: context, tripId: widget.tripId),
        'unlink' => _bulk(
          title: 'Remove stops made from expenses?',
          count: linked,
          confirm: 'Remove',
          remove: (n) => n.removeFromExpenses(),
        ),
        _ => _bulk(title: 'Clear the whole plan?', count: plan.length, confirm: 'Clear', remove: (n) => n.clearAll()),
      }),
      itemBuilder: (_) => [
        if (canBuild)
          PopupMenuItem(
            key: const Key('itin-menu-sync'),
            value: 'sync',
            child: Text(linked > 0 ? 'Refresh from expenses' : 'Build from expenses'),
          ),
        if (linked > 0)
          const PopupMenuItem(
            key: Key('itin-menu-unlink'),
            value: 'unlink',
            child: Text('Remove stops made from expenses'),
          ),
        if (plan.isNotEmpty)
          PopupMenuItem(
            key: const Key('itin-menu-clear'),
            value: 'clear',
            child: Text('Clear whole plan', style: TextStyle(color: t.colorDanger)),
          ),
      ],
    );
  }

  /// The first stop from now on that is not done, on today's date.
  ItineraryTimelineItem? get _next {
    final today = widget.days.where((d) => d.isToday).firstOrNull;
    if (today == null) return null;
    final now = widget.now ?? DateTime.now();
    final hm = '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
    final timed =
        today.items.where((i) => i.kind == ItineraryItemKind.activity && !i.completed && _time(i).isNotEmpty).toList()
          ..sort((a, b) => _time(a).compareTo(_time(b)));
    return timed.where((i) => _time(i).compareTo(hm) >= 0).firstOrNull;
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    _scale = (MediaQuery.textScalerOf(context).scale(14) / 14).clamp(1.0, 2.0);
    final rows = _rows;
    final next = _next;
    final plan = ref.watch(tripItineraryProvider(widget.tripId));
    final expenses = ref.watch(tripExpensesProvider(widget.tripId)).value ?? const <Expense>[];
    final canBuild = itineraryHasEligibleExpenses(expenses) || plan.any((i) => i.linkedExpenseId != null);
    final selected = _selected ?? widget.days.first.date;

    return Column(
      key: const Key('itinerary-board'),
      children: [
        SizedBox(
          height: 82,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 6),
            itemCount: widget.days.length,
            itemBuilder: (_, i) => ItineraryDayPill(
              group: widget.days[i],
              selected: widget.days[i].date == selected,
              onTap: () {
                unawaited(AppHaptics.selection());
                setState(() => _selected = widget.days[i].date);
                _jump(widget.days[i].date);
              },
            ),
          ),
        ),
        if (next != null) _NextBar(item: next, onTap: () => _actions(next.activityData!)),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 2, 8, 2),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  'Shared with everyone on this trip',
                  style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textSecondary),
                ),
              ),
              FilledButton.tonalIcon(
                key: const Key('itin-add'),
                style: FilledButton.styleFrom(backgroundColor: t.primaryAccentLight, foregroundColor: t.primaryAccent),
                onPressed: () => _add(selected),
                icon: const Icon(Icons.add_rounded, size: 18),
                label: const Text('Add'),
              ),
              _menu(plan, canBuild),
            ],
          ),
        ),
        Expanded(
          child: CustomScrollView(
            controller: _scroll,
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 96),
                sliver: SliverVariedExtentList.builder(
                  itemCount: rows.length,
                  itemExtentBuilder: (i, _) => i < rows.length ? _extent(rows[i]) : null,
                  itemBuilder: (_, i) => switch (rows[i]) {
                    _Header(:final day) => _DayHeader(day: day, currency: widget.currency),
                    _Empty(:final day) => _EmptyRow(day: day, onTap: () => _add(day.date)),
                    final _Stop s => _StopRow(
                      row: s,
                      next: s.item.id == next?.id,
                      currency: widget.currency,
                      onTap: s.item.activityData == null ? null : () => _actions(s.item.activityData!),
                    ),
                  },
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _NextBar extends ConsumerWidget {
  const _NextBar({required this.item, required this.onTap});
  final ItineraryTimelineItem item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.tokens;
    final place = item.location?.trim() ?? '';
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 2, 16, 6),
      child: Material(
        key: const Key('itin-next-bar'),
        color: t.ctaBg,
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'NEXT · ${_time(item)}',
                        style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11, color: t.ctaFg),
                      ),
                      Text(
                        item.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontFamily: AppTypography.fontBody,
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: t.ctaFg,
                        ),
                      ),
                    ],
                  ),
                ),
                if (place.isNotEmpty)
                  TextButton.icon(
                    key: const Key('itin-next-directions'),
                    style: TextButton.styleFrom(foregroundColor: t.ctaFg),
                    onPressed: () => unawaited(ref.read(externalLauncherProvider)(Uri.parse(getDirectionsUrl(place)))),
                    icon: const Icon(Icons.directions_outlined, size: 18),
                    label: const Text('Directions'),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DayHeader extends StatelessWidget {
  const _DayHeader({required this.day, required this.currency});
  final DayItineraryGroup day;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 0, 4, 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Text(
              [if (day.dayNumber != null) 'Day ${day.dayNumber}', day.dateLabel, if (day.isToday) 'Today'].join(' · '),
              key: Key('itin-head-${day.date}'),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: AppTypography.fontBody,
                fontSize: 14,
                fontWeight: FontWeight.w800,
                color: t.textPrimary,
              ),
            ),
          ),
          if (day.totalSpend > 0)
            Text(
              'Spent ${formatMoney(context, day.totalSpend, currency)}',
              style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textSecondary),
            ),
        ],
      ),
    );
  }
}

class _EmptyRow extends StatelessWidget {
  const _EmptyRow({required this.day, required this.onTap});
  final DayItineraryGroup day;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: OutlinedButton.icon(
        key: Key('itin-gap-${day.date}'),
        style: OutlinedButton.styleFrom(
          foregroundColor: t.textSecondary,
          side: BorderSide(color: t.borderColor),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
        onPressed: onTap,
        icon: const Icon(Icons.add_rounded, size: 17),
        label: const Text('Nothing yet · add a stop'),
      ),
    );
  }
}

/// One line per stop; the rows of a day join into one card.
class _StopRow extends StatelessWidget {
  const _StopRow({required this.row, required this.next, required this.currency, this.onTap});
  final _Stop row;
  final bool next;
  final String currency;
  final VoidCallback? onTap;

  static (BentoTone, IconData) _look(ItineraryTimelineItem i) => switch (i.passData?.type ?? i.category) {
    'flight' => (BentoTone.sky, Icons.flight_rounded),
    'stay' || 'lodging' => (BentoTone.sky, Icons.hotel_outlined),
    'train' || 'transit' => (BentoTone.mint, Icons.train_outlined),
    'food' => (BentoTone.peach, Icons.restaurant_rounded),
    'sightseeing' => (BentoTone.lilac, Icons.account_balance_outlined),
    'transport' => (BentoTone.mint, Icons.directions_car_outlined),
    'other' => (BentoTone.butter, Icons.auto_awesome_outlined),
    _ => (BentoTone.butter, Icons.local_activity_outlined),
  };

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final item = row.item;
    final (tone, icon) = _look(item);
    final tint = t.tones[tone];
    final done = item.completed;
    final cost = item.activityData?.costEstimate ?? item.amount;
    const radius = Radius.circular(16);
    return Material(
      color: next ? t.primaryAccentLight : t.bgSurface,
      borderRadius: BorderRadius.vertical(
        top: row.first ? radius : Radius.zero,
        bottom: row.last ? radius : Radius.zero,
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: Key('itin-stop-${item.id}'),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(
            children: [
              SizedBox(
                width: 44,
                child: Text(
                  _time(item),
                  maxLines: 1,
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontFeatures: AppTypography.tabularFigures,
                    fontSize: 12,
                    color: t.textSecondary,
                  ),
                ),
              ),
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(color: tint.bg, borderRadius: BorderRadius.circular(10)),
                child: Icon(done ? Icons.check_rounded : icon, size: 17, color: tint.accent),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  item.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: AppTypography.fontBody,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: done ? t.textSecondary : t.textPrimary,
                    decoration: done ? TextDecoration.lineThrough : null,
                  ),
                ),
              ),
              if (cost != null && cost > 0) ...[
                const SizedBox(width: 8),
                Text(
                  formatMoney(context, cost, item.currency ?? currency),
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontFeatures: AppTypography.tabularFigures,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: t.textPrimary,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
