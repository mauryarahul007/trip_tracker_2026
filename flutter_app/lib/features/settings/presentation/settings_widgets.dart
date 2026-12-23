import 'package:flutter/material.dart';

import '../../../shared/theme/app_typography.dart';
import '../../../l10n/l10n_ext.dart';

import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_avatar.dart';
import '../../../shared/widgets/section_label.dart';

/// Tinted rounded icon tile shown at the start of a settings row (Horizon `.tile.sm`).
class SettingsIcon extends StatelessWidget {
  const SettingsIcon(this.icon, {this.color, super.key});

  final IconData icon;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = color ?? context.tokens.primaryAccent;
    return Container(
      width: 38,
      height: 38,
      decoration: BoxDecoration(color: c.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(13)),
      child: Icon(icon, size: 20, color: c),
    );
  }
}

/// Section heading above a grouped settings card.
class SettingsHeader extends StatelessWidget {
  const SettingsHeader(this.label, {super.key});
  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 6),
      child: Text(label.toUpperCase(), style: sectionLabelStyle(context)),
    );
  }
}

/// WhatsApp / M3-style grouped card. When [segmented] is true,
/// first/last rows clip to matching corner radii so ink highlights match WhatsApp settings.
class SettingsSection extends StatelessWidget {
  const SettingsSection({required this.title, required this.children, this.segmented = true, super.key});

  final String title;
  final List<Widget> children;
  final bool segmented;

  @override
  Widget build(BuildContext context) {
    if (children.isEmpty) return const SizedBox.shrink();
    final tokens = context.tokens;
    final radius = tokens.radiusMd;

    final body = Column(
      children: [
        for (var i = 0; i < children.length; i++) ...[
          if (i > 0) Divider(height: 1, indent: 68, color: tokens.borderColor.withValues(alpha: 0.6)),
          if (segmented)
            _SegmentedRowShell(isFirst: i == 0, isLast: i == children.length - 1, radius: radius, child: children[i])
          else
            children[i],
        ],
      ],
    );

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title.isNotEmpty) SettingsHeader(title),
          Material(
            color: tokens.bgSurface,
            clipBehavior: Clip.antiAlias,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(radius),
              side: BorderSide(color: tokens.borderColor),
            ),
            child: body,
          ),
        ],
      ),
    );
  }
}

class _SegmentedRowShell extends StatelessWidget {
  const _SegmentedRowShell({required this.isFirst, required this.isLast, required this.radius, required this.child});
  final bool isFirst;
  final bool isLast;
  final double radius;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final r = Radius.circular(radius);
    return ClipRRect(
      borderRadius: BorderRadius.only(
        topLeft: isFirst ? r : Radius.zero,
        topRight: isFirst ? r : Radius.zero,
        bottomLeft: isLast ? r : Radius.zero,
        bottomRight: isLast ? r : Radius.zero,
      ),
      child: child,
    );
  }
}

/// Profile strip at the top of Settings / You — avatar, name, quiet status line, and optional storage/sync pills.
class SettingsProfileHeader extends StatelessWidget {
  const SettingsProfileHeader({
    required this.name,
    required this.subtitle,
    required this.onTap,
    this.storageLabel,
    this.syncLabel,
    super.key,
  });

  final String name;
  final String subtitle;
  final VoidCallback onTap;
  final String? storageLabel;
  final String? syncLabel;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final hasPills = (storageLabel != null && storageLabel!.isNotEmpty) || (syncLabel != null && syncLabel!.isNotEmpty);
    Widget pill(IconData icon, String label, {Color? dot}) => Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: t.bgSurfaceHover,
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: t.borderColor),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (dot != null) ...[
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
            ),
            const SizedBox(width: 5),
          ] else ...[
            Icon(icon, size: 12.5, color: t.textMuted),
            const SizedBox(width: 5),
          ],
          Text(
            label,
            style: TextStyle(
              fontFamily: AppTypography.fontMono,
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              color: t.textSecondary,
            ),
          ),
        ],
      ),
    );
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
      child: Material(
        color: t.bgSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(t.radiusMd),
          side: BorderSide(color: t.borderColor),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: const Key('settings-profile'),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    AppAvatar(name: name, size: 56),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: t.textPrimary),
                          ),
                          if (subtitle.isNotEmpty) ...[
                            const SizedBox(height: 2),
                            Text(
                              subtitle,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(fontSize: 13, color: t.textSecondary),
                            ),
                          ],
                        ],
                      ),
                    ),
                    // Horizon ("Me" mockup): a small Edit pill instead of the chevron.
                    if (t.horizon)
                      Container(
                        key: const Key('settings-profile-edit'),
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(color: t.primaryAccentLight, borderRadius: BorderRadius.circular(99)),
                        child: Text(
                          context.l10n.horizonEdit,
                          style: TextStyle(
                            fontFamily: AppTypography.fontBody,
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: t.primaryAccent,
                          ),
                        ),
                      )
                    else
                      Icon(Icons.chevron_right_rounded, color: t.textMuted),
                  ],
                ),
                if (hasPills) ...[
                  const SizedBox(height: 12),
                  Divider(height: 1, color: t.borderColor),
                  const SizedBox(height: 10),
                  Wrap(
                    key: const Key('settings-profile-pills'),
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      if (storageLabel != null && storageLabel!.isNotEmpty) pill(Icons.storage_rounded, storageLabel!),
                      if (syncLabel != null && syncLabel!.isNotEmpty)
                        pill(Icons.sync_rounded, syncLabel!, dot: t.colorSuccess),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class SettingsTile extends StatelessWidget {
  const SettingsTile({
    required this.title,
    this.subtitle,
    this.trailing,
    this.onTap,
    this.danger = false,
    this.icon,
    super.key,
  });

  final IconData? icon;
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    return ListTile(
      minTileHeight: 48,
      onTap: onTap,
      leading: icon == null ? null : SettingsIcon(icon!, color: danger ? tokens.dangerColor : null),
      title: Text(
        title,
        style: TextStyle(color: danger ? tokens.dangerColor : tokens.textPrimary, fontWeight: FontWeight.w600),
      ),
      subtitle: subtitle == null ? null : Text(subtitle!),
      trailing: trailing ?? (onTap == null ? null : const Icon(Icons.chevron_right_rounded)),
    );
  }
}

class SettingsSwitchTile extends StatelessWidget {
  const SettingsSwitchTile({
    required this.title,
    required this.value,
    required this.onChanged,
    this.subtitle,
    this.icon,
    super.key,
  });

  final IconData? icon;
  final String title;
  final String? subtitle;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) => SwitchListTile.adaptive(
    secondary: icon == null ? null : SettingsIcon(icon!),
    title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
    subtitle: subtitle == null ? null : Text(subtitle!),
    value: value,
    onChanged: onChanged,
  );
}

/// Row with a title/subtitle on the left and a compact segmented control on the right.
class SettingsSegmentedTile<T> extends StatelessWidget {
  const SettingsSegmentedTile({
    required this.title,
    required this.options,
    required this.value,
    required this.onChanged,
    this.subtitle,
    this.icon,
    super.key,
  });

  final IconData? icon;
  final String title;
  final String? subtitle;
  final List<(T, String?, IconData?)> options;
  final T value;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      child: Row(
        children: [
          if (icon != null) ...[SettingsIcon(icon!), const SizedBox(width: 14)],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
                if (subtitle != null) Text(subtitle!, style: TextStyle(color: t.textSecondary, fontSize: 13)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.all(2),
            decoration: BoxDecoration(color: t.bgSurfaceHover, borderRadius: BorderRadius.circular(14)),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final o in options)
                  Semantics(
                    button: true,
                    selected: o.$1 == value,
                    label: o.$2 ?? '',
                    child: InkWell(
                      key: Key('segment-${o.$1 is Enum ? (o.$1 as Enum).name : o.$1}'),
                      borderRadius: BorderRadius.circular(9),
                      onTap: () => onChanged(o.$1),
                      child: Container(
                        constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: o.$1 == value ? t.bgSurface : Colors.transparent,
                          borderRadius: BorderRadius.circular(9),
                          border: o.$1 == value ? Border.all(color: t.primaryAccent.withValues(alpha: 0.5)) : null,
                        ),
                        child: o.$3 != null
                            ? Icon(o.$3, size: 18, color: o.$1 == value ? t.primaryAccent : t.textSecondary)
                            : Text(
                                o.$2 ?? '',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: o.$1 == value ? FontWeight.w700 : FontWeight.w500,
                                  color: o.$1 == value ? t.primaryAccent : t.textSecondary,
                                ),
                              ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Small pill shown at the right of a row (web "3.5 MB" badge).
class SettingsBadge extends StatelessWidget {
  const SettingsBadge(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: t.primaryAccent.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Text(
        text,
        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: t.primaryAccent),
      ),
    );
  }
}

/// Horizon appearance picker (flag `enableHorizonUi`): three visual swatch tiles for Light (Paper),
/// Dark (Pine) and System, the chosen one outlined in the action colour.
class HorizonThemePicker extends StatelessWidget {
  const HorizonThemePicker({super.key, required this.value, required this.onChanged});
  final String value;
  final ValueChanged<String> onChanged;

  Widget _swatch(String mode, bool selected, AppTokens t) {
    Widget dot(Color c) => Container(
      width: 6,
      height: 6,
      decoration: BoxDecoration(color: c, shape: BoxShape.circle),
    );
    if (mode == 'system') {
      return Container(
        width: 44,
        height: 28,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: selected ? t.primaryAccent : t.borderColor),
        ),
        child: Row(
          children: [
            Expanded(child: Container(color: const Color(0xFFF5F6F2))),
            Expanded(child: Container(color: const Color(0xFF0D1311))),
          ],
        ),
      );
    }
    final isDark = mode == 'dark';
    return Container(
      width: 44,
      height: 28,
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF0D1311) : const Color(0xFFF5F6F2),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: selected ? t.primaryAccent : t.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              dot(isDark ? const Color(0xFF4FD1C1) : const Color(0xFF1F7A6F)),
              const SizedBox(width: 4),
              Expanded(
                child: Container(
                  height: 3,
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF26322E) : const Color(0xFFD6DDD8),
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
            ],
          ),
          Container(
            height: 4,
            width: 22,
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF17201D) : const Color(0xFFFFFFFF),
              borderRadius: BorderRadius.circular(99),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    const options = [('light', 'Paper', 'Light'), ('dark', 'Pine', 'Dark'), ('system', 'Auto', 'System')];
    return Padding(
      key: const Key('settings-theme'),
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      child: Row(
        children: [
          for (final (i, (v, sub, label)) in options.indexed) ...[
            if (i > 0) const SizedBox(width: 10),
            Expanded(
              child: Semantics(
                selected: v == value,
                button: true,
                label: label,
                excludeSemantics: true,
                child: Material(
                  color: v == value ? t.primaryAccent.withValues(alpha: 0.06) : t.bgSurface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                    side: BorderSide(color: v == value ? t.primaryAccent : t.borderColor, width: v == value ? 2 : 1),
                  ),
                  child: InkWell(
                    key: Key('theme-$v'),
                    borderRadius: BorderRadius.circular(14),
                    onTap: () => onChanged(v),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
                      child: Column(
                        children: [
                          _swatch(v, v == value, t),
                          const SizedBox(height: 8),
                          Text(
                            label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: v == value ? t.actionInk : t.textPrimary,
                            ),
                          ),
                          Text(sub, maxLines: 1, style: TextStyle(fontSize: 10.5, color: t.textMuted)),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Flag `enableTabbedSettings`: the segmented tabs at the top of Me and Trip settings.
class SettingsTabs extends StatelessWidget {
  const SettingsTabs({required this.labels, required this.selected, required this.onChanged, super.key});

  final List<String> labels;
  final int selected;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(color: t.bgSurfaceHover, borderRadius: BorderRadius.circular(14)),
        child: Row(
          children: [
            for (final (i, label) in labels.indexed)
              Expanded(
                child: Semantics(
                  button: true,
                  selected: i == selected,
                  child: Material(
                    color: i == selected ? t.bgSurface : Colors.transparent,
                    borderRadius: BorderRadius.circular(11),
                    child: InkWell(
                      key: Key('settings-tab-$i'),
                      borderRadius: BorderRadius.circular(11),
                      onTap: () => onChanged(i),
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 48),
                        child: Center(
                          child: Text(
                            label,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: i == selected ? t.primaryAccent : t.textSecondary,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
