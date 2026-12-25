import 'dart:async';
import 'dart:ui' show lerpDouble;

import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';

import '../../../../core/platform/haptics.dart';
import '../../../../core/platform/motion.dart';
import '../../../../shared/theme/app_tokens.dart';

/// Draggable bottom content sheet over the continuous photo/map backdrop.
/// Parity with web `TripContentSheet` in `src/components/TripContentSheet.tsx`.
/// Default snap is half-screen (50vh) peeking the destination photo/route map;
/// swiping up expands to full screen, squeezing the header.
class TripContentSheet extends StatefulWidget {
  final Widget child;
  final ValueNotifier<double> progressNotifier;
  final double headerHeight;
  final double collapsedFraction;
  final ValueChanged<bool>? onFullChange;
  final bool startFull;

  /// Settle with a spring that carries the release velocity instead of a fixed 350ms curve.
  final bool spring;

  /// Horizon Home: no grabber, corners, or map-peek shadow — the page sits flush under the header.
  final bool hideHandle;

  const TripContentSheet({
    super.key,
    required this.child,
    required this.progressNotifier,
    this.headerHeight = 56.0,
    this.collapsedFraction = 0.50,
    this.onFullChange,
    this.startFull = false,
    this.spring = false,
    this.hideHandle = false,
  });

  @override
  State<TripContentSheet> createState() => TripContentSheetState();
}

class TripContentSheetState extends State<TripContentSheet> with TickerProviderStateMixin {
  late AnimationController _animController;
  late final AnimationController _springController = AnimationController.unbounded(vsync: this)
    ..addListener(() => _updateFraction(_springController.value));

  /// Slightly under-damped so the sheet settles with a small, quick give instead of stopping dead.
  static final SpringDescription _spring = SpringDescription.withDampingRatio(mass: 1, stiffness: 340, ratio: 0.88);
  double _usableRange = 1.0;
  Animation<double>? _springAnim;

  // topFraction: 0.0 means full screen (top of sheet is right below header);
  // 1.0 means collapsed (top of sheet is at collapsedFraction of screen height).
  double _fraction = 1.0;

  double _dragStartY = 0.0;
  double _dragStartFraction = 1.0;
  DateTime _lastMoveTime = DateTime.now();
  double _lastMoveFraction = 1.0;
  double _velocity = 0.0;

  /// Upward overscroll pixels (at the list's top edge only) after which a collapsed sheet snaps to full.
  static const double _expandScrollThreshold = 48.0;
  double _scrollUpAccum = 0.0;
  bool _autoExpanding = false;

  @override
  void initState() {
    super.initState();
    _fraction = widget.startFull ? 0.0 : 1.0;
    widget.progressNotifier.value = widget.startFull ? 1.0 : 0.0;
    _animController = AnimationController(vsync: this, duration: const Duration(milliseconds: 350))
      ..addListener(() {
        if (_springAnim != null) {
          _updateFraction(_springAnim!.value);
        }
      });
  }

  @override
  void didUpdateWidget(TripContentSheet oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.hideHandle && !oldWidget.hideHandle) {
      _updateFraction(0.0);
      return;
    }
    if (oldWidget.startFull != widget.startFull) {
      final target = widget.startFull ? 0.0 : 1.0;
      if (_fraction != target) {
        animateTo(target);
      }
    }
  }

  @override
  void dispose() {
    _animController.dispose();
    _springController.dispose();
    super.dispose();
  }

  void _updateFraction(double val) {
    setState(() {
      _fraction = val.clamp(0.0, 1.0);
    });
    // Progress: 0.0 at collapsed (_fraction == 1.0), 1.0 at full (_fraction == 0.0)
    final progress = (1.0 - _fraction).clamp(0.0, 1.0);
    widget.progressNotifier.value = progress;
    widget.onFullChange?.call(progress >= 0.95);
  }

  /// Toggle between collapsed peek and full screen
  void toggle() {
    final target = _fraction > 0.5 ? 0.0 : 1.0;
    animateTo(target);
  }

  /// Expand to full screen. [haptic] false for expansions the app starts on its own (flag `enableMapPeekThenExpand`).
  void expandFull({bool haptic = true}) {
    animateTo(0.0, haptic: haptic);
  }

  /// Collapse to peek map
  void collapseToPeek() {
    animateTo(1.0);
  }

  /// [velocity] is in sheet-fractions per second (positive = moving down), carried into the spring.
  void animateTo(double targetFraction, {double velocity = 0.0, bool haptic = true}) {
    if (haptic) unawaited(AppHaptics.light());
    if (widget.spring) {
      _animController.stop();
      if (AppMotion.of(context, AppMotion.fast) == Duration.zero) {
        _updateFraction(targetFraction);
        return;
      }
      _springController.stop();
      _springController.value = _fraction;
      // A stop() (new drag) cancels the ticker future, so this only runs when the spring really finished: land exactly.
      unawaited(
        _springController
            .animateWith(SpringSimulation(_spring, _fraction, targetFraction, velocity))
            .then((_) => _updateFraction(targetFraction)),
      );
      return;
    }
    _springAnim = Tween<double>(
      begin: _fraction,
      end: targetFraction,
    ).animate(CurvedAnimation(parent: _animController, curve: Curves.easeOutCubic));
    _animController.forward(from: 0.0);
  }

  void _onVerticalDragStart(DragStartDetails details) {
    _animController.stop();
    _springController.stop();
    _dragStartY = details.globalPosition.dy;
    _dragStartFraction = _fraction;
    _lastMoveTime = DateTime.now();
    _lastMoveFraction = _fraction;
    _velocity = 0.0;
  }

  void _onVerticalDragUpdate(DragUpdateDetails details, double totalUsableHeight) {
    if (totalUsableHeight <= 0) return;
    final dy = details.globalPosition.dy - _dragStartY;
    final deltaFraction = dy / totalUsableHeight;
    var next = _dragStartFraction + deltaFraction;

    // Soft rubber-band resistance beyond [0.0, 1.0]
    if (next < 0.0) {
      next = next * 0.35;
    } else if (next > 1.0) {
      next = 1.0 + (next - 1.0) * 0.35;
    }

    final now = DateTime.now();
    final dt = now.difference(_lastMoveTime).inMilliseconds;
    if (dt > 0) {
      _velocity = (next - _lastMoveFraction) / dt;
    }
    _lastMoveTime = now;
    _lastMoveFraction = next;

    _updateFraction(next);
  }

  void _onVerticalDragEnd(DragEndDetails details) {
    final v = details.primaryVelocity ?? 0.0;
    double target;

    // Fast or gentle flick in a direction (80 px/s is a light thumb flick)
    if (v < -80 || _velocity < -0.0005) {
      target = 0.0; // Swiped/flicked UP -> Expand to full
    } else if (v > 80 || _velocity > 0.0005) {
      target = 1.0; // Swiped/flicked DOWN -> Collapse to peek
    } else {
      // Position-based snapping
      if (_dragStartFraction > 0.8) {
        // Started from collapsed: even a small move upward (e.g. 20px / 8%) means the user intended to open it
        target = _fraction < 0.92 ? 0.0 : 1.0;
      } else if (_dragStartFraction < 0.2) {
        // Started from full screen: even a small move downward means the user intended to close it
        target = _fraction > 0.08 ? 1.0 : 0.0;
      } else {
        // From intermediate position: 50% threshold
        target = _fraction < 0.5 ? 0.0 : 1.0;
      }
    }
    animateTo(target, velocity: _usableRange > 0 ? v / _usableRange : 0.0);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final totalHeight = MediaQuery.sizeOf(context).height;
    final safeTop = MediaQuery.paddingOf(context).top;

    final fullTop = safeTop + widget.headerHeight;
    final peekTop = totalHeight * widget.collapsedFraction;
    final usableRange = (peekTop - fullTop).clamp(1.0, totalHeight);
    _usableRange = usableRange;

    // Horizon flush: sheet runs edge-to-edge under the floating header so the join never paints a hairline.
    final currentTop = widget.hideHandle ? 0.0 : lerpDouble(fullTop, peekTop, _fraction)!;
    final progress = widget.hideHandle ? 1.0 : (1.0 - _fraction).clamp(0.0, 1.0);
    final cornerRadius = widget.hideHandle ? 0.0 : lerpDouble(24.0, 0.0, progress)!;

    return Stack(
      fit: StackFit.expand,
      children: [
        // Darkening scrim over the map as the sheet pulls up. It always stays in the tree: inserting it mid-drag
        // shifted the sheet's slot in this Stack, rebuilt its handle and cancelled the drag, leaving it half open.
        Positioned.fill(
          child: IgnorePointer(
            ignoring: progress < 0.8 || widget.hideHandle,
            child: ColoredBox(
              color: widget.hideHandle
                  ? Colors.transparent
                  : Colors.black.withValues(alpha: progress > 0.01 ? progress * 0.45 : 0),
            ),
          ),
        ),

        // Draggable sheet card
        Positioned(
          top: currentTop,
          left: 0,
          right: 0,
          bottom: 0,
          child: ClipRRect(
            clipBehavior: widget.hideHandle ? Clip.none : Clip.antiAlias,
            borderRadius: BorderRadius.vertical(top: Radius.circular(cornerRadius)),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: t.bgPage,
                borderRadius: BorderRadius.vertical(top: Radius.circular(cornerRadius)),
                boxShadow: widget.hideHandle
                    ? const []
                    : [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.18),
                          blurRadius: 18,
                          offset: const Offset(0, -4),
                        ),
                      ],
              ),
              child: Column(
                children: [
                  if (widget.hideHandle) SizedBox(height: fullTop),
                  if (!widget.hideHandle)
                    Semantics(
                      button: true,
                      label: _fraction < 0.5 ? 'Collapse sheet' : 'Expand sheet',
                      child: GestureDetector(
                        key: const Key('trip_content_sheet_drag_handle'),
                        behavior: HitTestBehavior.opaque,
                        onTap: toggle,
                        onVerticalDragStart: _onVerticalDragStart,
                        onVerticalDragUpdate: (d) => _onVerticalDragUpdate(d, usableRange),
                        onVerticalDragEnd: _onVerticalDragEnd,
                        child: Container(
                          width: double.infinity,
                          padding: const EdgeInsets.fromLTRB(0, 12, 0, 14),
                          alignment: Alignment.center,
                          child: Container(
                            width: 44,
                            height: 5.0,
                            decoration: BoxDecoration(
                              color: t.textSecondary.withValues(alpha: 0.45),
                              borderRadius: BorderRadius.circular(99),
                            ),
                          ),
                        ),
                      ),
                    ),

                  // Main tab body with scroll gesture detection when collapsed
                  Expanded(
                    child: NotificationListener<ScrollNotification>(
                      onNotification: (notification) {
                        // Tab lists sit inside the tab pager, so they are not at depth 0: match on the axis instead, and
                        // ignore the pager's own horizontal swipes between tabs.
                        if (notification.metrics.axis != Axis.vertical) return false;
                        if (notification is ScrollStartNotification) {
                          _scrollUpAccum = 0.0;
                          _autoExpanding = false;
                        } else if (notification is OverscrollNotification) {
                          // Only a deliberate upward push while the list sits at its top edge (e.g. a short list that
                          // cannot scroll) expands the sheet. Normal browsing scrolls never move it.
                          final atTop = notification.metrics.pixels <= notification.metrics.minScrollExtent;
                          if (_fraction > 0.02 && atTop && notification.overscroll > 0 && !_autoExpanding) {
                            _scrollUpAccum += notification.overscroll;
                            if (_scrollUpAccum >= _expandScrollThreshold) {
                              _autoExpanding = true;
                              animateTo(0.0);
                            }
                          }
                        }
                        return false;
                      },
                      child: widget.child,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
