import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/platform/share_service.dart';
import '../../../domain/logic/ops_exports.dart';
import '../../../domain/models/admin.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';

/// Security and operations audit trail, with the same retention purge as the web portal.
class AuditPage extends ConsumerStatefulWidget {
  const AuditPage({super.key});

  @override
  ConsumerState<AuditPage> createState() => _AuditPageState();
}

class _AuditPageState extends ConsumerState<AuditPage> {
  String _filter = 'all';

  /// Days back to show; 0 is all time.
  int _days = 0;

  Future<void> _refresh() async {
    ref.invalidate(adminAuditProvider);
    await ref.read(adminAuditProvider.future);
  }

  bool _inRange(AuditEntry e) =>
      _days == 0 ||
      (e.createdAt?.millisecondsSinceEpoch ?? 0) >= ref.read(adminNowProvider)() - Duration(days: _days).inMilliseconds;

  Future<void> _export(List<AuditEntry> shown, Map<String, String> users) async {
    try {
      await ref
          .read(shareServiceProvider)
          .shareFile(utf8.encode(auditCsv(shown, users)), fileName: 'audit-trail.csv', mimeType: 'text/csv');
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  void _inspect(AuditEntry e, String actor) {
    final text = [
      'Event ID: ${e.id}',
      'Action: ${e.action}',
      'Actor: $actor (${e.actorUserId ?? 'unknown'})',
      'Trip: ${e.tripId ?? 'none'}',
      'Time: ${e.createdAt?.toIso8601String() ?? 'unknown'}',
      for (final d in e.details.entries) '${d.key}: ${d.value}',
    ].join('\n');
    AppSheet.show<void>(
      context: context,
      title: _title(e.action),
      builder: (_) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SelectableText(text, key: const Key('audit-detail')),
            const SizedBox(height: 12),
            AppButton(
              label: 'Copy',
              variant: AppButtonVariant.secondary,
              onPressed: () async {
                await ref.read(shareServiceProvider).copy(text);
                if (mounted) adminToast(context, 'Copied');
              },
            ),
          ],
        ),
      ),
    );
  }

  bool _matches(AuditEntry e) {
    final a = e.action;
    return switch (_filter) {
      'security' => ['auth', 'admin', 'wipe', 'purge', 'suspend'].any(a.contains),
      'trip' => a.contains('trip') || e.tripId != null,
      'user' => ['user', 'ban', 'broadcast'].any(a.contains),
      'flag' => a.contains('flag') || a.contains('config'),
      _ => true,
    };
  }

  Future<void> _purge() async {
    final days = ref.read(adminConfigProvider).value?.number('audit_log_retention_days')?.toInt() ?? 90;
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Purge old audit entries?',
      message: 'Deletes every audit log older than $days days (the retention setting). This cannot be undone.',
      confirmLabel: 'Purge',
      isDestructive: true,
    );
    if (!ok) return;
    try {
      final n = await ref.read(adminRepositoryProvider).purgeAuditLogs(days);
      ref.invalidate(adminAuditProvider);
      if (mounted) adminToast(context, 'Purged $n entries');
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final users = {for (final u in ref.watch(adminUsersProvider).value ?? const <AdminUser>[]) u.id: u.label};
    final trips = {for (final x in ref.watch(adminTripsProvider).value ?? const <AdminTrip>[]) x.id: x.name};
    return AdminAsync<List<AuditEntry>>(
      value: ref.watch(adminAuditProvider),
      onRefresh: _refresh,
      builder: (context, all) {
        final shown = all.where((e) => _matches(e) && _inRange(e)).toList();
        final security = all.where((e) => ['auth', 'admin', 'wipe', 'purge', 'suspend'].any(e.action.contains)).length;
        final config = all.where((e) => e.action.contains('flag') || e.action.contains('config')).length;
        final actors = {for (final e in all) e.actorUserId}.length;
        return ListView(
          key: const Key('audit-list'),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 60),
          children: [
            Text(
              '${all.length} events · $security security · $config flag/config · $actors admin${actors == 1 ? '' : 's'}',
              style: TextStyle(color: t.textSecondary, fontSize: 12.5),
            ),
            const SizedBox(height: 8),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final (d, label) in const [(0, 'All time'), (1, '24h'), (7, '7 days'), (30, '30 days')])
                    AdminFilterChip(
                      key: Key('audit-range-$d'),
                      label: label,
                      selected: _days == d,
                      onTap: () => setState(() => _days = d),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final (k, label) in const [
                    ('all', 'All'),
                    ('security', 'Security'),
                    ('trip', 'Trips'),
                    ('user', 'Users'),
                    ('flag', 'Flags & config'),
                  ])
                    AdminFilterChip(
                      key: Key('audit-filter-$k'),
                      label: label,
                      selected: _filter == k,
                      onTap: () => setState(() => _filter = k),
                    ),
                ],
              ),
            ),
            Align(
              alignment: Alignment.centerLeft,
              child: AppButton(
                key: const Key('audit-purge'),
                label: 'Purge old entries',
                icon: Icons.cleaning_services_rounded,
                variant: AppButtonVariant.secondary,
                onPressed: _purge,
              ),
            ),
            TextButton.icon(
              key: const Key('audit-export'),
              onPressed: shown.isEmpty ? null : () => _export(shown, users),
              icon: const Icon(Icons.download_rounded, size: 16),
              label: const Text('Export CSV'),
            ),
            if (shown.isEmpty)
              const EmptyState(
                icon: Icons.fact_check_outlined,
                title: 'No entries',
                subtitle: 'Nothing matches this filter.',
              )
            else
              for (final e in shown)
                ListTile(
                  key: Key('audit-${e.id}'),
                  contentPadding: EdgeInsets.zero,
                  onTap: () => _inspect(e, users[e.actorUserId] ?? 'Superadmin'),
                  leading: Icon(_icon(e.action), color: t.primaryAccent),
                  title: Text(_title(e.action), style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                    [
                      users[e.actorUserId] ?? e.actorUserId ?? 'Superadmin',
                      trips[e.tripId] ?? e.details['tripName'] ?? e.details['targetEmail'],
                    ].where((s) => s != null && '$s'.isNotEmpty).join(' · '),
                  ),
                  trailing: Text(
                    adminDate(e.createdAt),
                    style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11, color: t.textSecondary),
                  ),
                ),
          ],
        );
      },
    );
  }

  static String _title(String action) {
    final words = action.replaceAll('_', ' ').trim();
    return words.isEmpty ? 'Activity' : words[0].toUpperCase() + words.substring(1);
  }

  static IconData _icon(String a) {
    if (a.contains('ban') || a.contains('suspend')) return Icons.block_rounded;
    if (a.contains('delete') || a.contains('purge') || a.contains('wipe')) return Icons.delete_outline_rounded;
    if (a.contains('flag') || a.contains('config')) return Icons.flag_outlined;
    if (a.contains('trip')) return Icons.luggage_outlined;
    if (a.contains('user') || a.contains('broadcast')) return Icons.people_outline_rounded;
    return Icons.bolt_rounded;
  }
}
