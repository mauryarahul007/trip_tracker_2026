import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/auth_state.dart';
import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/models/admin.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';
import 'bug_ledger_page.dart';
import 'controls_page.dart';
import 'flags_page.dart';
import 'more_page.dart';
import 'trips_page.dart';
import 'users_page.dart';

/// Command Center home: search, status, exception queue, shortcuts, quiet fleet counts.
class OverviewPage extends ConsumerStatefulWidget {
  const OverviewPage({required this.onGoTab, super.key});

  /// 0 home, 1 bugs, 2 run, 3 people, 4 system.
  final ValueChanged<int> onGoTab;

  @override
  ConsumerState<OverviewPage> createState() => _OverviewPageState();
}

class _OverviewPageState extends ConsumerState<OverviewPage> {
  String _query = '';

  Future<void> _refresh() async {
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

  Future<void> _startBug(AdminBug bug) async {
    final who = ref.read(authStateProvider).user?.email ?? 'superadmin';
    try {
      await ref.read(adminRepositoryProvider).updateBug(bug.id, status: 'in_progress', resolvedBy: who);
      ref.invalidate(adminBugsProvider);
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  Future<void> _fixBug(AdminBug bug) async {
    await AppSheet.show<bool>(
      context: context,
      title: bug.id,
      builder: (_) => BugDetailSheet(bug: bug),
    );
    ref.invalidate(adminBugsProvider);
  }

  Future<void> _unfreeze(AdminTrip trip) async {
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Unfreeze ${trip.name}?',
      message: 'Travelers will be able to add and edit expenses again.',
      confirmLabel: 'Unfreeze',
    );
    if (!ok) return;
    try {
      await ref.read(adminRepositoryProvider).setTripFrozen(trip, false);
      ref.invalidate(adminTripsProvider);
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final bugs = ref.watch(adminBugsProvider);
    final users = ref.watch(adminUsersProvider);
    final trips = ref.watch(adminTripsProvider);
    final flags = ref.watch(adminFlagOverridesProvider);
    final t = context.tokens;
    final q = _query.trim().toLowerCase();

    String v<T>(AsyncValue<T> a, String Function(T) f) => a.when(data: f, loading: () => '…', error: (_, _) => '—');

    final openBugs = bugs.value?.where((b) => b.isOpen).toList() ?? const <AdminBug>[];
    final urgent = openBugs.where((b) => b.severity == 'critical' || b.severity == 'high').toList();
    final grounded = trips.value?.where((x) => x.frozen).toList() ?? const <AdminTrip>[];
    final scoped = flags.value?.where((o) => o.scope != 'global').length ?? 0;
    final needs = urgent.length + grounded.length;
    final healthy = needs == 0 && bugs.hasValue && trips.hasValue;

    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(
        key: const Key('admin-overview'),
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 110),
        children: [
          AdminSearchField(
            key: const Key('admin-home-search'),
            hint: 'Search bugs, users, trips, flags',
            onChanged: (value) => setState(() => _query = value),
          ),
          const SizedBox(height: 12),
          if (q.isNotEmpty)
            ..._searchHits(context, q, bugs.value, users.value, trips.value)
          else ...[
            Container(
              key: const Key('ov-status'),
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
              decoration: BoxDecoration(
                color: t.bgSurface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: t.borderColor),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    margin: const EdgeInsets.only(top: 6),
                    decoration: BoxDecoration(
                      color: healthy ? t.colorSuccess : t.colorWarning,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          healthy
                              ? 'Fleet is quiet'
                              : '$needs item${needs == 1 ? '' : 's'} need${needs == 1 ? 's' : ''} you',
                          style: TextStyle(
                            fontFamily: AppTypography.fontTitle,
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: t.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          healthy
                              ? 'Search or open Run to inspect flags, trips, and features.'
                              : '${urgent.length} critical / high · ${grounded.length} grounded',
                          style: TextStyle(fontSize: 13, color: t.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const AdminSectionLabel('Queue'),
            if (urgent.isEmpty && grounded.isEmpty)
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: t.bgSurface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: t.borderColor),
                ),
                child: Text(
                  bugs.hasValue ? 'No open critical or high bugs.' : 'Checking fleet…',
                  style: TextStyle(color: t.textSecondary, fontSize: 13),
                ),
              )
            else ...[
              for (final b in urgent.take(5))
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: _QueueCard(
                    title: b.title,
                    sub: '${b.severity} · ${b.id}',
                    primary: 'Fix',
                    secondary: 'Start',
                    onOpen: () => widget.onGoTab(1),
                    onSecondary: () => _startBug(b),
                    onPrimary: () => _fixBug(b),
                  ),
                ),
              for (final trip in grounded.take(3))
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: _QueueCard(
                    title: trip.name,
                    sub: 'Grounded trip',
                    primary: 'Unfreeze',
                    secondary: 'Inspect',
                    onOpen: () => openAdminPage(context, 'Trips', const TripsPage()),
                    onSecondary: () => openAdminPage(context, 'Trips', const TripsPage()),
                    onPrimary: () => _unfreeze(trip),
                  ),
                ),
            ],
            if (scoped > 0)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Material(
                  color: t.bgSurface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                    side: BorderSide(color: t.borderColor),
                  ),
                  child: ListTile(
                    title: Text('$scoped scoped flag override${scoped == 1 ? '' : 's'}'),
                    subtitle: const Text('Review before the next release'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => openAdminPage(context, 'Flags', const FlagsPage()),
                  ),
                ),
              ),
            const AdminSectionLabel('Shortcuts'),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                AdminFilterChip(
                  label: 'Arm a flag',
                  selected: false,
                  onTap: () => openAdminPage(context, 'Flags', const FlagsPage()),
                ),
                AdminFilterChip(
                  label: 'Find a user',
                  selected: false,
                  onTap: () => openAdminPage(context, 'Users', const UsersPage()),
                ),
                AdminFilterChip(
                  label: 'Pause sign-in',
                  selected: false,
                  onTap: () => openAdminPage(context, 'Controls', const ControlsPage()),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                _QuietCount(
                  key: const Key('ov-bugs'),
                  label: 'Bugs',
                  value: v(bugs, (b) => '${b.where((x) => x.isOpen).length}'),
                  onTap: () => widget.onGoTab(1),
                ),
                _QuietCount(
                  key: const Key('ov-users'),
                  label: 'Users',
                  value: v(users, (u) => '${u.length}'),
                  onTap: () => openAdminPage(context, 'Users', const UsersPage()),
                ),
                _QuietCount(
                  key: const Key('ov-trips'),
                  label: 'Trips',
                  value: v(trips, (x) => '${x.length}'),
                  onTap: () => openAdminPage(context, 'Trips', const TripsPage()),
                ),
                _QuietCount(
                  key: const Key('ov-flags'),
                  label: 'Overrides',
                  value: v(flags, (f) => '${f.length}'),
                  onTap: () => openAdminPage(context, 'Flags', const FlagsPage()),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  List<Widget> _searchHits(
    BuildContext context,
    String q,
    List<AdminBug>? bugs,
    List<AdminUser>? users,
    List<AdminTrip>? trips,
  ) {
    final bugHits = [
      for (final b in bugs ?? const <AdminBug>[])
        if (b.id.toLowerCase().contains(q) || b.title.toLowerCase().contains(q)) b,
    ];
    final userHits = [
      for (final u in users ?? const <AdminUser>[])
        if (u.email.toLowerCase().contains(q) || u.label.toLowerCase().contains(q)) u,
    ];
    final tripHits = [
      for (final x in trips ?? const <AdminTrip>[])
        if (x.name.toLowerCase().contains(q) || (x.destination ?? '').toLowerCase().contains(q)) x,
    ];
    final flagHits = [
      for (final e in flagMeta.entries)
        if (e.key.toLowerCase().contains(q) || e.value.label.toLowerCase().contains(q)) e,
    ];
    if (bugHits.isEmpty && userHits.isEmpty && tripHits.isEmpty && flagHits.isEmpty) {
      return [
        Padding(
          padding: const EdgeInsets.only(top: 24),
          child: Text('No matching bugs, users, trips, or flags.', style: TextStyle(color: context.tokens.textSecondary)),
        ),
      ];
    }
    return [
      if (bugHits.isNotEmpty) const AdminSectionLabel('Bugs'),
      for (final b in bugHits.take(5))
        ListTile(
          title: Text(b.title),
          subtitle: Text(b.id),
          onTap: () => widget.onGoTab(1),
        ),
      if (userHits.isNotEmpty) const AdminSectionLabel('Users'),
      for (final u in userHits.take(5))
        ListTile(
          title: Text(u.label),
          subtitle: Text(u.email),
          onTap: () => openAdminPage(context, 'Users', const UsersPage()),
        ),
      if (tripHits.isNotEmpty) const AdminSectionLabel('Trips'),
      for (final x in tripHits.take(5))
        ListTile(
          title: Text(x.name),
          subtitle: Text(x.destination ?? x.status),
          onTap: () => openAdminPage(context, 'Trips', const TripsPage()),
        ),
      if (flagHits.isNotEmpty) const AdminSectionLabel('Flags'),
      for (final e in flagHits.take(5))
        ListTile(
          title: Text(e.value.label),
          subtitle: Text(e.key),
          onTap: () => openAdminPage(context, 'Flags', const FlagsPage()),
        ),
    ];
  }
}

class _QuietCount extends StatelessWidget {
  const _QuietCount({required this.label, required this.value, required this.onTap, super.key});

  final String label;
  final String value;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Expanded(
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Column(
            children: [
              Text(
                value,
                style: TextStyle(
                  fontFamily: AppTypography.fontMono,
                  fontFeatures: AppTypography.tabularFigures,
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: t.textPrimary,
                ),
              ),
              Text(label, style: TextStyle(fontSize: 11, color: t.textMuted)),
            ],
          ),
        ),
      ),
    );
  }
}

class _QueueCard extends StatelessWidget {
  const _QueueCard({
    required this.title,
    required this.sub,
    required this.primary,
    required this.secondary,
    required this.onOpen,
    required this.onSecondary,
    required this.onPrimary,
  });

  final String title;
  final String sub;
  final String primary;
  final String secondary;
  final VoidCallback onOpen;
  final VoidCallback onSecondary;
  final VoidCallback onPrimary;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Material(
      color: t.bgSurface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: t.borderColor),
      ),
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            InkWell(
              onTap: onOpen,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: TextStyle(fontWeight: FontWeight.w700, color: t.textPrimary)),
                  Text(sub, style: TextStyle(fontSize: 12, color: t.textSecondary)),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: AppButton(label: secondary, variant: AppButtonVariant.secondary, onPressed: onSecondary),
                ),
                const SizedBox(width: 8),
                Expanded(child: AppButton(label: primary, onPressed: onPrimary)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
