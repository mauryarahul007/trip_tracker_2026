import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/models/admin.dart';
import '../../../shared/theme/app_colors.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';
import 'bug_ledger_page.dart';

/// Executive Paper Console Overview (`node_1377708237677921558`):
/// Night-Green production masthead, monochrome hairline KPI grid with semantic status dots,
/// flag registry health banner, and triage queue.
class OverviewPage extends ConsumerWidget {
  const OverviewPage({required this.onGo, super.key});

  /// Switches the portal to a tab index (0 overview, 1 bugs, 2 users, 3 trips, 4 flags).
  final ValueChanged<int> onGo;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bugs = ref.watch(adminBugsProvider);
    final users = ref.watch(adminUsersProvider);
    final trips = ref.watch(adminTripsProvider);
    final flags = ref.watch(adminFlagOverridesProvider);
    final t = context.tokens;

    Future<void> refresh() async {
      ref.invalidate(adminBugsProvider);
      ref.invalidate(adminUsersProvider);
      ref.invalidate(adminTripsProvider);
      ref.invalidate(adminFlagOverridesProvider);
      await Future.wait([
        ref.read(adminBugsProvider.future),
        ref.read(adminUsersProvider.future),
        ref.read(adminTripsProvider.future),
        ref.read(adminFlagOverridesProvider.future),
      ]);
    }

    Widget kpiCard({
      required Key key,
      required String label,
      required String value,
      required String sub,
      required Color dotColor,
      required int tab,
    }) => Expanded(
      child: Material(
        key: key,
        color: t.bgSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: t.borderColor),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => onGo(tab),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 14, 13),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        label.toUpperCase(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.7,
                          color: t.textMuted,
                        ),
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 16, color: t.textMuted),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  value,
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontFeatures: AppTypography.tabularFigures,
                    fontSize: 28,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.6,
                    color: t.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  sub,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 11.5, color: t.textSecondary),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    String v<T>(AsyncValue<T> a, String Function(T) f) => a.when(data: f, loading: () => '…', error: (_, _) => '—');

    final openBugs = bugs.value?.where((b) => b.isOpen).toList() ?? const <AdminBug>[];
    final urgent = openBugs.where((b) => b.severity == 'critical' || b.severity == 'high').toList();
    final healthy = urgent.isEmpty;
    final defaultOnCount = defaultFeatureFlags.values.where((on) => on).length;
    final totalFlags = defaultFeatureFlags.length;

    return RefreshIndicator(
      onRefresh: refresh,
      child: ListView(
        key: const Key('admin-overview'),
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 110),
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(18, 16, 18, 16),
            decoration: BoxDecoration(
              color: AppColors.calmNight,
              borderRadius: BorderRadius.circular(22),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: healthy ? const Color(0xFF4ADE9A) : const Color(0xFFFF8A75),
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 7),
                    const Expanded(
                      child: Text(
                        'OPS DECK · PRODUCTION',
                        style: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.9,
                          color: Color(0xFFB8EBD8),
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: AppColors.calmPaper.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Text(
                        '$totalFlags flags',
                        style: const TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: AppColors.calmPaper,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  healthy ? 'All systems healthy' : '${urgent.length} urgent issue${urgent.length == 1 ? '' : 's'} open',
                  style: const TextStyle(
                    fontFamily: AppTypography.fontTitle,
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.4,
                    color: AppColors.calmPaper,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${v(bugs, (b) => '${b.where((x) => x.isOpen).length} open bugs')} · '
                  '${v(flags, (f) => '${f.where((o) => o.scope != 'global').length} scoped overrides')}',
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontFeatures: AppTypography.tabularFigures,
                    fontSize: 12,
                    color: AppColors.calmPaper.withValues(alpha: 0.78),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              kpiCard(
                key: const Key('ov-bugs'),
                label: 'Open bugs',
                value: v(bugs, (b) => '${b.where((x) => x.isOpen).length}'),
                sub: v(
                  bugs,
                  (b) =>
                      '${b.where((x) => x.isOpen && (x.severity == 'critical' || x.severity == 'high')).length} critical / high',
                ),
                dotColor: urgent.isNotEmpty ? t.colorDanger : t.colorSuccess,
                tab: 1,
              ),
              const SizedBox(width: 10),
              kpiCard(
                key: const Key('ov-users'),
                label: 'Users',
                value: v(users, (u) => '${u.length}'),
                sub: v(users, (u) => '${u.where((x) => x.banned).length} banned'),
                dotColor: t.primaryAccent,
                tab: 2,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              kpiCard(
                key: const Key('ov-trips'),
                label: 'Trips',
                value: v(trips, (x) => '${x.length}'),
                sub: v(
                  trips,
                  (x) =>
                      '${x.where((e) => e.status == 'active').length} active · ${x.where((e) => e.frozen).length} grounded',
                ),
                dotColor: t.colorSuccess,
                tab: 3,
              ),
              const SizedBox(width: 10),
              kpiCard(
                key: const Key('ov-flags'),
                label: 'Overrides',
                value: v(flags, (f) => '${f.length}'),
                sub: v(flags, (f) => '${f.where((o) => o.scope != 'global').length} scoped'),
                dotColor: t.colorWarning,
                tab: 4,
              ),
            ],
          ),
          const SizedBox(height: 12),
          Material(
            color: t.bgSurface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: BorderSide(color: t.borderColor),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => onGo(4),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
                child: Row(
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(color: t.colorWarning, shape: BoxShape.circle),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        '$defaultOnCount default-ON flags in registry · Review cleanup',
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: t.textPrimary),
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 18, color: t.textMuted),
                  ],
                ),
              ),
            ),
          ),
          const AdminSectionLabel('Triage queue'),
          if (urgent.isEmpty)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: t.bgSurface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: t.borderColor),
              ),
              child: Row(
                children: [
                  Icon(Icons.check_circle_outline_rounded, size: 18, color: t.colorSuccess),
                  const SizedBox(width: 8),
                  Text(
                    bugs.hasValue ? 'No open critical or high bugs.' : 'Checking fleet…',
                    style: TextStyle(color: t.textSecondary, fontSize: 13),
                  ),
                ],
              ),
            )
          else
            for (final b in urgent.take(5))
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: BugTicket(bug: b, onTap: () => onGo(1)),
              ),
        ],
      ),
    );
  }
}
