import 'package:flutter/material.dart';

import '../../../../core/platform/motion.dart';
import '../../../../l10n/l10n_ext.dart';
import '../../../../shared/theme/app_icons.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_button.dart';

/// The home when nothing is left to settle (flag `enableAllSettledHome`): the latest trips dealt like photo cards,
/// then the two ways to start the next one. The deal plays once, and not at all with reduced motion.
class AllSettledView extends StatefulWidget {
  const AllSettledView({
    required this.count,
    required this.memories,
    required this.onNewTrip,
    required this.onJoin,
    super.key,
  });

  final int count;

  /// Newest first, at most three.
  final List<String> memories;
  final VoidCallback onNewTrip;
  final VoidCallback onJoin;

  @override
  State<AllSettledView> createState() => _AllSettledViewState();
}

class _AllSettledViewState extends State<AllSettledView> with SingleTickerProviderStateMixin {
  static const _length = Duration(milliseconds: 900);
  late final AnimationController _deal = AnimationController(vsync: this);
  var _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    final duration = AppMotion.of(context, _length);
    if (duration == Duration.zero) {
      _deal.value = 1;
    } else {
      _deal
        ..duration = duration
        ..forward();
    }
  }

  @override
  void dispose() {
    _deal.dispose();
    super.dispose();
  }

  /// Offset from centre and tilt (radians) per card. The newest sits level, on top.
  static const _places = [(0.0, 0.0), (-81.0, -0.17), (81.0, 0.17)];

  /// One colour per place, so the three never match.
  static const _tones = [BentoTone.peach, BentoTone.mint, BentoTone.sky];

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l10n = context.l10n;
    final cards = widget.memories.take(3).toList();
    return Column(
      key: const Key('all-settled'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 24),
        // Decoration: the same trips are listed under "Past trips".
        ExcludeSemantics(
          child: SizedBox(
            height: 220,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: SizedBox(
                width: 326,
                height: 220,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    // Back to front, so the newest is drawn last.
                    for (var i = cards.length - 1; i >= 0; i--) _placed(i, cards[i]),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Text(
          l10n.allSettledTitle(widget.count),
          textAlign: TextAlign.center,
          style: TextStyle(
            fontFamily: AppTypography.fontTitle,
            fontSize: 26,
            fontWeight: FontWeight.w800,
            color: t.textPrimary,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          l10n.allSettledBody,
          textAlign: TextAlign.center,
          style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 15, height: 1.45, color: t.textSecondary),
        ),
        const SizedBox(height: 28),
        AppButton(
          key: const Key('all-settled-new'),
          label: l10n.horizonActionNewTrip,
          icon: AppIcons.add,
          onPressed: widget.onNewTrip,
        ),
        const SizedBox(height: 10),
        AppButton(
          key: const Key('all-settled-join'),
          label: l10n.horizonJoinWithCode,
          icon: Icons.confirmation_number_outlined,
          variant: AppButtonVariant.secondary,
          onPressed: widget.onJoin,
        ),
        const SizedBox(height: 20),
      ],
    );
  }

  Widget _placed(int i, String name) {
    final (dx, tilt) = _places[i];
    // Dealt oldest first, landing on the newest.
    final start = (2 - i) * 0.17;
    final curve = CurvedAnimation(
      parent: _deal,
      curve: Interval(start, start + 0.66, curve: Curves.easeOutBack),
    );
    return Positioned(
      left: 89 + dx,
      top: 20,
      child: AnimatedBuilder(
        animation: curve,
        builder: (context, child) => Opacity(
          opacity: curve.value.clamp(0, 1),
          child: Transform.translate(offset: Offset(0, 40 * (1 - curve.value)), child: child),
        ),
        child: Transform.rotate(angle: tilt, child: _card(context, name, _tones[i])),
      ),
    );
  }

  Widget _card(BuildContext context, String name, BentoTone tone) {
    final t = context.tokens;
    final tint = t.tones[tone];
    return SizedBox(
      key: Key('memory-$name'),
      width: 148,
      height: 180,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: t.bgSurface,
          borderRadius: BorderRadius.circular(16),
          boxShadow: const [BoxShadow(color: Color(0x24000000), blurRadius: 20, offset: Offset(0, 8))],
        ),
        child: Padding(
          padding: const EdgeInsets.all(10),
          // Card art keeps its size; the headline below follows the text setting.
          child: MediaQuery.withNoTextScaling(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Container(
                    width: double.infinity,
                    decoration: BoxDecoration(color: tint.bg, borderRadius: BorderRadius.circular(10)),
                    child: Icon(Icons.luggage_rounded, size: 40, color: tint.accent),
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: AppTypography.fontBody,
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: t.textPrimary,
                  ),
                ),
                Text(
                  context.l10n.horizonSettled,
                  style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 11, color: t.textSecondary),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
