import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/platform/motion.dart';
import '../../data/providers.dart';

/// Superadmin `enableSmoothUi`, combined with the phone's and the app's reduce-motion settings.
bool smoothRowsOn(BuildContext context, WidgetRef ref) =>
    (ref.watch(flagProvider(('enableSmoothUi', null))).value ?? true) &&
    AppMotion.of(context, AppMotion.base) > Duration.zero;

/// A swipe already collapses its own row, so the list must not animate that removal a second time.
class RowMotion {
  static bool swiped = false;
}

/// [removing] is true for the fading copy of a deleted row: it must not carry a GlobalKey.
typedef SmoothRowBuilder<T> = Widget Function(BuildContext context, T item, int index, bool removing);

/// More changes than this at once is a filter or a reload, which redraws without animating.
const _maxAnimated = 3;

bool _isSmallEdit(List<String> before, List<String> after) {
  final a = before.toSet(), b = after.toSet();
  if (a.difference(b).length + b.difference(a).length > _maxAnimated) return false;
  final kept = [
    for (final id in before)
      if (b.contains(id)) id,
  ];
  final still = [
    for (final id in after)
      if (a.contains(id)) id,
  ];
  for (var i = 0; i < kept.length; i++) {
    if (kept[i] != still[i]) return false; // reordered
  }
  return true;
}

Widget _transition(Animation<double> animation, Widget child) => SizeTransition(
  // A leaving row holds for a moment (so a fresh tick can be seen), then collapses.
  sizeFactor: CurvedAnimation(parent: animation, curve: AppMotion.enter, reverseCurve: const Interval(0, 0.65)),
  alignment: Alignment.topCenter,
  child: FadeTransition(opacity: animation, child: child),
);

/// Lazy rows that slide in when added and collapse when removed.
class SmoothSliverRows<T> extends ConsumerStatefulWidget {
  const SmoothSliverRows({required this.items, required this.idOf, required this.builder, super.key});

  final List<T> items;
  final String Function(T) idOf;
  final SmoothRowBuilder<T> builder;

  @override
  ConsumerState<SmoothSliverRows<T>> createState() => _SmoothSliverRowsState<T>();
}

class _SmoothSliverRowsState<T> extends ConsumerState<SmoothSliverRows<T>> {
  var _list = GlobalKey<SliverAnimatedListState>();

  @override
  void didUpdateWidget(SmoothSliverRows<T> old) {
    super.didUpdateWidget(old);
    final before = [for (final i in old.items) old.idOf(i)];
    final after = [for (final i in widget.items) widget.idOf(i)];
    final swiped = RowMotion.swiped;
    final list = _list.currentState;
    if (list == null || !_isSmallEdit(before, after)) {
      _list = GlobalKey<SliverAnimatedListState>();
      return;
    }
    final keep = after.toSet(), had = before.toSet();
    for (var i = before.length - 1; i >= 0; i--) {
      if (keep.contains(before[i])) continue;
      final item = old.items[i];
      RowMotion.swiped = false;
      list.removeItem(
        i,
        (context, animation) => swiped
            ? const SizedBox.shrink()
            : IgnorePointer(child: _transition(animation, old.builder(context, item, i, true))),
        duration: swiped ? Duration.zero : AppMotion.base,
      );
    }
    for (var i = 0; i < after.length; i++) {
      if (!had.contains(after[i])) list.insertItem(i, duration: AppMotion.base);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!smoothRowsOn(context, ref)) {
      return SliverList.builder(
        itemCount: widget.items.length,
        itemBuilder: (context, i) => widget.builder(context, widget.items[i], i, false),
      );
    }
    return SliverAnimatedList(
      key: _list,
      initialItemCount: widget.items.length,
      itemBuilder: (context, i, animation) => i >= widget.items.length
          ? const SizedBox.shrink()
          : KeyedSubtree(
              key: ValueKey(widget.idOf(widget.items[i])),
              child: _transition(animation, widget.builder(context, widget.items[i], i, false)),
            ),
    );
  }
}

class _Row<T> {
  _Row(this.id, this.item, this.controller);
  final String id;
  T item;
  final AnimationController controller;
  bool leaving = false;
}

/// The same for a short, non-lazy group of rows inside a page that already scrolls.
class SmoothColumn<T> extends ConsumerStatefulWidget {
  const SmoothColumn({required this.items, required this.idOf, required this.builder, super.key});

  final List<T> items;
  final String Function(T) idOf;
  final SmoothRowBuilder<T> builder;

  @override
  ConsumerState<SmoothColumn<T>> createState() => _SmoothColumnState<T>();
}

class _SmoothColumnState<T> extends ConsumerState<SmoothColumn<T>> with TickerProviderStateMixin {
  final _rows = <_Row<T>>[];

  @override
  void initState() {
    super.initState();
    _reset();
  }

  _Row<T> _row(T item, double value) =>
      _Row(widget.idOf(item), item, AnimationController(vsync: this, duration: AppMotion.base, value: value));

  void _reset() {
    for (final r in _rows) {
      r.controller.dispose();
    }
    _rows
      ..clear()
      ..addAll([for (final i in widget.items) _row(i, 1)]);
  }

  @override
  void didUpdateWidget(SmoothColumn<T> old) {
    super.didUpdateWidget(old);
    final before = [
      for (final r in _rows)
        if (!r.leaving) r.id,
    ];
    final after = [for (final i in widget.items) widget.idOf(i)];
    if (!_isSmallEdit(before, after)) return _reset();
    final keep = after.toSet();
    for (final r in _rows.where((r) => !r.leaving && !keep.contains(r.id)).toList()) {
      r.leaving = true;
      r.controller.reverse().then((_) {
        if (!mounted || !_rows.contains(r)) return;
        setState(() => _rows.remove(r));
        r.controller.dispose();
      });
    }
    var at = 0;
    for (var i = 0; i < widget.items.length; i++) {
      while (at < _rows.length && _rows[at].leaving) {
        at++;
      }
      if (at < _rows.length && _rows[at].id == after[i]) {
        _rows[at].item = widget.items[i];
      } else {
        // A row ticked back before it finished leaving: drop the fading copy.
        for (final stale in _rows.where((r) => r.leaving && r.id == after[i]).toList()) {
          final index = _rows.indexOf(stale);
          _rows.removeAt(index);
          stale.controller.dispose();
          if (index < at) at--;
        }
        _rows.insert(at, _row(widget.items[i], 0)..controller.forward());
      }
      at++;
    }
  }

  @override
  void dispose() {
    for (final r in _rows) {
      r.controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final on = smoothRowsOn(context, ref);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: on
          ? [
              for (final (i, r) in _rows.indexed)
                KeyedSubtree(
                  key: ValueKey(r.id),
                  child: IgnorePointer(
                    ignoring: r.leaving,
                    child: _transition(r.controller, widget.builder(context, r.item, i, r.leaving)),
                  ),
                ),
            ]
          : [
              for (final (i, item) in widget.items.indexed)
                KeyedSubtree(key: ValueKey(widget.idOf(item)), child: widget.builder(context, item, i, false)),
            ],
    );
  }
}
