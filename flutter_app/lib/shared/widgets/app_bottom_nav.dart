import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';

import '../../core/platform/motion.dart';
import '../theme/app_tokens.dart';

class AppNavItem {
  const AppNavItem({
    required this.icon,
    required this.label,
    this.selectedIcon,
    this.badge = false,
    this.count = 0,
    this.badgeKey,
  });

  final IconData icon;
  final String label;

  /// Filled variant shown while selected. Falls back to [icon].
  final IconData? selectedIcon;

  /// Shows a small dot on the icon (e.g. unread chat).
  final bool badge;

  /// Shows a number on the icon instead of the dot (capped at 99+). 0 means no count.
  final int count;
  final Key? badgeKey;
}

/// Trip and home bottom navigation: a floating, blurred dock where every item keeps its label. The selected item gets
/// a soft pill behind its icon that slides between tabs, a filled icon and a press-down scale.
/// [forceDock]: false selects the plain Material 3 [NavigationBar] (tests and previews).
class AppBottomNav extends StatelessWidget {
  const AppBottomNav({
    required this.items,
    required this.currentIndex,
    required this.onTap,
    this.forceDock,
    this.centerAction,
    this.centerLabel,
    this.compressed = false,
    super.key,
  });

  final List<AppNavItem> items;
  final int currentIndex;
  final ValueChanged<int> onTap;
  final bool? forceDock;

  /// Round button between the two halves of the dock (e.g. New trip). Not drawn in the Calm theme, where the
  /// screen's primary action floats over the content ([CalmAddButton]).
  final VoidCallback? centerAction;
  final String? centerLabel;

  /// Flag `enableScrollCompressDock`: shrink the floating dock slightly while the user scrolls down.
  final bool compressed;

  /// The dock is used on every platform.
  static bool get dockByDefault => true;

  bool get _useDock => forceDock ?? dockByDefault;

  @override
  Widget build(BuildContext context) {
    if (!_useDock) return _M3Bar(this);
    final t = context.tokens;
    // Horizon (enableHorizonUi) draws the centre Add button inside the dock; Calm floats it over the content.
    final drawCenter = centerAction != null && (!t.calm || t.horizon);
    final Widget dock = _Dock(
      items: items,
      currentIndex: currentIndex,
      onTap: onTap,
      centerAction: drawCenter ? centerAction : null,
      centerLabel: centerLabel,
    );
    if (!compressed) return dock;
    final reduce = MediaQuery.disableAnimationsOf(context);
    // Scale only: fading the dock as well dropped the idle labels under WCAG AA contrast (4.17:1).
    return AnimatedScale(
      scale: 0.92,
      alignment: Alignment.bottomCenter,
      duration: reduce ? Duration.zero : const Duration(milliseconds: 180),
      curve: Curves.easeOutCubic,
      child: dock,
    );
  }
}

/// Updates [compressed] from scroll notifications for `enableScrollCompressDock`.
bool updateDockCompress({
  required ScrollNotification n,
  required bool compressed,
  required ValueChanged<bool> setCompressed,
}) {
  if (n is! ScrollUpdateNotification) return false;
  final dy = n.scrollDelta ?? 0;
  if (dy > 2 && !compressed) {
    setCompressed(true);
    return true;
  }
  if (dy < -2 && compressed) {
    setCompressed(false);
    return true;
  }
  return false;
}

Widget _icon(AppNavItem it, {Color? color, IconData? icon}) {
  final glyph = Icon(icon ?? it.icon, color: color);
  if (it.count > 0) {
    return Badge(key: it.badgeKey, label: Text(it.count > 99 ? '99+' : '${it.count}'), child: glyph);
  }
  return it.badge ? Badge(key: it.badgeKey, child: glyph) : glyph;
}

class _M3Bar extends StatelessWidget {
  const _M3Bar(this.nav);
  final AppBottomNav nav;

  @override
  Widget build(BuildContext context) {
    return NavigationBar(
      selectedIndex: nav.currentIndex,
      onDestinationSelected: nav.onTap,
      destinations: [for (final it in nav.items) NavigationDestination(icon: _icon(it), label: it.label)],
    );
  }
}

/// The floating dock. Its height is just the bar: the screen's primary action floats over the content
/// ([CalmAddButton]).
class _Dock extends StatelessWidget {
  const _Dock({
    required this.items,
    required this.currentIndex,
    required this.onTap,
    this.centerAction,
    this.centerLabel,
  });

  final List<AppNavItem> items;
  final int currentIndex;
  final ValueChanged<int> onTap;
  final VoidCallback? centerAction;
  final String? centerLabel;

  static const double _radius = 26;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final center = centerAction == null ? null : _DockCenter(label: centerLabel, onTap: centerAction!);
    final bar = Padding(
      padding: const EdgeInsets.all(8),
      child: _PolishRow(items: items, currentIndex: currentIndex, onTap: onTap, center: center),
    );
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
        child: DecoratedBox(
          key: const Key('calm-dock'),
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(_radius), boxShadow: t.shadowLg),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(_radius),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: t.bgSurface.withValues(alpha: 0.88),
                  borderRadius: BorderRadius.circular(_radius),
                  border: Border.all(color: t.borderColor),
                ),
                child: bar,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DockCenter extends StatelessWidget {
  const _DockCenter({required this.onTap, this.label});

  static const double width = 62; // 54 button + 4 margin each side

  final VoidCallback onTap;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    if (t.horizon) {
      // Flush-integrated 48px pill button sitting symmetrically inside the floating dock bar.
      return Semantics(
        button: true,
        label: label,
        child: Container(
          width: 48,
          height: 48,
          margin: const EdgeInsets.symmetric(horizontal: 6),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            boxShadow: t.calmTeal
                ? null
                : [
                    BoxShadow(
                      color: t.primaryAccent.withValues(alpha: 0.3),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
          ),
          child: Material(
            color: t.ctaBg,
            borderRadius: BorderRadius.circular(16),
            child: InkWell(
              key: const Key('dock-center'),
              onTap: onTap,
              borderRadius: BorderRadius.circular(16),
              child: ExcludeSemantics(child: Icon(Icons.add_rounded, color: t.ctaFg, size: 26)),
            ),
          ),
        ),
      );
    }
    return Semantics(
      button: true,
      label: label,
      child: InkWell(
        key: const Key('dock-center'),
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Container(
          width: 54,
          height: 54,
          margin: const EdgeInsets.symmetric(horizontal: 4),
          decoration: BoxDecoration(shape: BoxShape.circle, color: t.ctaBg),
          child: Icon(Icons.add_rounded, color: t.ctaFg, size: 28),
        ),
      ),
    );
  }
}

/// Polished items: an accent-tinted pill sits behind the selected icon and slides to the next one.
class _PolishRow extends StatelessWidget {
  const _PolishRow({required this.items, required this.currentIndex, required this.onTap, this.center});

  final List<AppNavItem> items;
  final int currentIndex;
  final ValueChanged<int> onTap;
  final Widget? center;

  static const double _pillWidth = 56;
  static const double _pillHeight = 32;
  static const double _pillTop = 4;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final reduce = MediaQuery.disableAnimationsOf(context);
    return LayoutBuilder(
      builder: (context, box) {
        final centerW = center == null ? 0.0 : _DockCenter.width;
        final slot = (box.maxWidth - centerW) / items.length;
        final afterCenter = center != null && currentIndex >= items.length ~/ 2 ? centerW : 0.0;
        final left = currentIndex * slot + afterCenter + slot / 2 - _pillWidth / 2;
        return Stack(
          children: [
            if (currentIndex >= 0)
              AnimatedPositioned(
                key: const Key('dock-pill'),
                duration: reduce ? Duration.zero : t.durationNormal,
                curve: t.easeSpring,
                top: _pillTop,
                left: left,
                width: _pillWidth,
                height: _pillHeight,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: t.primaryAccent.withValues(alpha: dark ? 0.24 : 0.14),
                    borderRadius: BorderRadius.circular(_pillHeight),
                  ),
                ),
              ),
            Row(
              children: [
                for (var i = 0; i < items.length; i++) ...[
                  if (center != null && i == items.length ~/ 2) center!,
                  Expanded(
                    child: _PolishItem(item: items[i], selected: i == currentIndex, onTap: () => onTap(i)),
                  ),
                ],
              ],
            ),
          ],
        );
      },
    );
  }
}

class _PolishItem extends StatefulWidget {
  const _PolishItem({required this.item, required this.selected, required this.onTap});

  final AppNavItem item;
  final bool selected;
  final VoidCallback onTap;

  @override
  State<_PolishItem> createState() => _PolishItemState();
}

class _PolishItemState extends State<_PolishItem> {
  bool _pressed = false;

  void _press(bool down) {
    if (_pressed != down) setState(() => _pressed = down);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final item = widget.item;
    final selected = widget.selected;
    final color = selected ? t.primaryAccent : t.textMuted;
    final animate = AppMotion.shouldAnimate(context);
    final glyph = selected ? (item.selectedIcon ?? item.icon) : item.icon;
    return Semantics(
      button: true,
      selected: selected,
      label: item.label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: widget.onTap,
        onTapDown: animate ? (_) => _press(true) : null,
        onTapUp: animate ? (_) => _press(false) : null,
        onTapCancel: animate ? () => _press(false) : null,
        child: AnimatedScale(
          scale: _pressed && animate ? AppMotion.pressScale : 1,
          duration: AppMotion.of(context, const Duration(milliseconds: 90)),
          child: ExcludeSemantics(
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 56),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const SizedBox(height: _PolishRow._pillTop),
                  SizedBox(
                    height: _PolishRow._pillHeight,
                    child: Center(
                      child: IconTheme(
                        data: IconThemeData(color: color, size: 24),
                        child: AnimatedSwitcher(
                          duration: animate ? const Duration(milliseconds: 180) : Duration.zero,
                          transitionBuilder: (child, anim) => ScaleTransition(
                            scale: Tween<double>(begin: 0.8, end: 1).animate(anim),
                            child: FadeTransition(opacity: anim, child: child),
                          ),
                          child: KeyedSubtree(
                            key: ValueKey(selected),
                            child: _icon(item, color: color, icon: glyph),
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    item.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: color),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Calm Passport floating primary action (ink in light, teal in dark). Hand it to a Scaffold's
/// `floatingActionButton` so it hovers over the content and reserves no space.
class CalmAddButton extends StatelessWidget {
  const CalmAddButton({required this.onTap, this.extended = false, this.label, super.key});

  final VoidCallback onTap;
  final bool extended;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final showLabel = extended && label != null;
    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: t.ctaBg,
        elevation: 6,
        shadowColor: t.shadowBase.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(20),
        child: InkWell(
          key: const Key('dock-center'),
          onTap: onTap,
          borderRadius: BorderRadius.circular(20),
          child: SizedBox(
            height: 60,
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: showLabel ? 22 : 18),
              child: ExcludeSemantics(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.add_rounded, color: t.ctaFg, size: 28),
                    if (showLabel) ...[
                      const SizedBox(width: 8),
                      Text(
                        label!,
                        style: TextStyle(color: t.ctaFg, fontSize: 16, fontWeight: FontWeight.w700),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Window width at which the trip chrome swaps the bottom bar for a side rail.
const double kSideNavBreakpoint = 900;

/// Width at which the side rail extends to show labels beside the icons.
const double kSideNavExtendedBreakpoint = 1200;

/// Desktop / tablet navigation (web `.rail` / `.side`): a vertical rail with the same items as
/// [AppBottomNav]. Extended (icon + label) on wide windows, icons with labels below otherwise.
class AppSideNav extends StatelessWidget {
  const AppSideNav({
    required this.items,
    required this.currentIndex,
    required this.onTap,
    this.header,
    this.extended = false,
    super.key,
  });

  final List<AppNavItem> items;
  final int currentIndex;
  final ValueChanged<int> onTap;
  final Widget? header;
  final bool extended;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: t.bgSurface,
        border: Border(right: BorderSide(color: t.borderColor.withValues(alpha: 0.6))),
      ),
      child: NavigationRail(
        backgroundColor: Colors.transparent,
        extended: extended,
        minExtendedWidth: 220,
        selectedIndex: currentIndex < 0 ? null : currentIndex,
        onDestinationSelected: onTap,
        labelType: extended ? NavigationRailLabelType.none : NavigationRailLabelType.all,
        leading: header,
        destinations: [
          for (final it in items)
            NavigationRailDestination(
              icon: _icon(it),
              label: Text(it.label),
              padding: const EdgeInsets.symmetric(vertical: 2),
            ),
        ],
      ),
    );
  }
}
