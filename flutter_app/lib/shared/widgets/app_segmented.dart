import 'package:flutter/material.dart';

import '../theme/app_tokens.dart';
import '../theme/app_typography.dart';

/// One choice in an [AppSegmented] switcher.
class AppSegment<T> {
  const AppSegment(this.value, this.label, {this.key});
  final T value;
  final Widget label;
  final Key? key;
}

/// The app's one tab switcher: a soft track with a raised tile on the selected choice.
class AppSegmented<T> extends StatelessWidget {
  const AppSegmented({
    super.key,
    required this.segments,
    required this.selected,
    required this.onChanged,
    this.expand = true,
  });

  final List<AppSegment<T>> segments;
  final T selected;
  final ValueChanged<T> onChanged;

  /// False sizes the switcher to its labels, for use beside other content in a row.
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    Widget tile(AppSegment<T> s) {
      final on = s.value == selected;
      return Semantics(
        button: true,
        selected: on,
        inMutuallyExclusiveGroup: true,
        child: Material(
          color: on ? t.bgSurface : Colors.transparent,
          borderRadius: BorderRadius.circular(11),
          child: InkWell(
            key: s.key,
            borderRadius: BorderRadius.circular(11),
            onTap: () => onChanged(s.value),
            child: Container(
              constraints: const BoxConstraints(minHeight: 48),
              padding: EdgeInsets.symmetric(horizontal: expand ? 6 : 14),
              alignment: expand ? Alignment.center : null,
              child: Center(
                widthFactor: 1,
                heightFactor: 1,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: DefaultTextStyle.merge(
                    maxLines: 1,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontFamily: AppTypography.fontBody,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: on ? t.primaryAccent : t.textSecondary,
                    ),
                    child: s.label,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(color: t.bgSurfaceHover, borderRadius: BorderRadius.circular(14)),
      child: Row(
        mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
        children: [for (final s in segments) expand ? Expanded(child: tile(s)) : tile(s)],
      ),
    );
  }
}
