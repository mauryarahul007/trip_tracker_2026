import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/models/admin.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_avatar.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';

/// The user directory: ban / unban, delete, and broadcast an in-app notification to everyone.
class UsersPage extends ConsumerStatefulWidget {
  const UsersPage({super.key});

  @override
  ConsumerState<UsersPage> createState() => _UsersPageState();
}

class _UsersPageState extends ConsumerState<UsersPage> {
  String _query = '';

  /// Non-null while picking users for a bulk suspend or restore.
  Set<String>? _picked;

  Future<void> _bulkBan(List<AdminUser> all, bool banned) async {
    final targets = [
      for (final u in all)
        if ((_picked?.contains(u.id) ?? false) && !u.isSuperadmin && u.banned != banned) u,
    ];
    if (targets.isEmpty) return adminToast(context, 'Nothing to change in this selection.');
    final verb = banned ? 'Suspend' : 'Restore';
    final ok = await ConfirmDialog.show(
      context: context,
      title: '$verb ${targets.length} user${targets.length == 1 ? '' : 's'}?',
      message: banned ? 'They lose access to every trip immediately.' : 'They get their access back.',
      confirmLabel: verb,
      isDestructive: banned,
    );
    if (!ok || !mounted) return;
    var done = 0;
    try {
      for (final u in targets) {
        await ref.read(adminRepositoryProvider).setUserBanned(u.id, banned);
        done++;
      }
      if (mounted) adminToast(context, '${banned ? 'Suspended' : 'Restored'} $done');
    } catch (e) {
      if (mounted) adminToast(context, 'Changed $done of ${targets.length}. $e');
    }
    if (!mounted) return;
    setState(() => _picked = null);
    ref.invalidate(adminUsersProvider);
  }

  Future<void> _refresh() async {
    ref.invalidate(adminUsersProvider);
    await ref.read(adminUsersProvider.future);
  }

  @override
  Widget build(BuildContext context) {
    final users = ref.watch(adminUsersProvider);
    final t = context.tokens;
    return AdminAsync<List<AdminUser>>(
      value: users,
      onRefresh: _refresh,
      builder: (context, all) {
        final q = _query.trim().toLowerCase();
        final shown = [
          for (final u in all)
            if (q.isEmpty || u.email.toLowerCase().contains(q) || (u.displayName ?? '').toLowerCase().contains(q)) u,
        ];
        final picked = _picked;
        return ListView(
          key: const Key('user-list'),
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
          children: [
            AdminSearchField(hint: 'Search ${all.length} users', onChanged: (v) => setState(() => _query = v)),
            const SizedBox(height: 10),
            Align(
              alignment: Alignment.centerLeft,
              child: AppButton(
                key: const Key('user-broadcast'),
                label: 'Broadcast notification',
                icon: Icons.campaign_rounded,
                variant: AppButtonVariant.secondary,
                onPressed: () => AppSheet.show<void>(
                  context: context,
                  title: 'Broadcast notification',
                  builder: (_) => const _BroadcastSheet(),
                ),
              ),
            ),
            Wrap(
              spacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                TextButton(
                  key: const Key('user-select'),
                  onPressed: () => setState(() => _picked = picked == null ? <String>{} : null),
                  child: Text(picked == null ? 'Select' : 'Cancel'),
                ),
                if (picked != null) ...[
                  Text('${picked.length} selected', style: TextStyle(color: t.textSecondary)),
                  TextButton(
                    key: const Key('user-select-all'),
                    onPressed: () => setState(
                      () => _picked = toggleAll(picked, shown.where((u) => !u.isSuperadmin).map((u) => u.id)),
                    ),
                    child: const Text('All'),
                  ),
                  TextButton(
                    key: const Key('user-bulk-ban'),
                    onPressed: picked.isEmpty ? null : () => _bulkBan(all, true),
                    child: const Text('Suspend'),
                  ),
                  TextButton(
                    key: const Key('user-bulk-unban'),
                    onPressed: picked.isEmpty ? null : () => _bulkBan(all, false),
                    child: const Text('Restore'),
                  ),
                ],
              ],
            ),
            const SizedBox(height: 4),
            if (shown.isEmpty)
              const EmptyState(
                icon: Icons.person_search_rounded,
                title: 'No users',
                subtitle: 'Nothing matches that search.',
              )
            else
              for (final u in shown)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Material(
                    key: Key('user-${u.id}'),
                    color: t.bgSurface,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                      side: BorderSide(color: t.borderColor),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: picked == null
                          ? () => _open(context, u)
                          : u.isSuperadmin
                          ? null
                          : () => setState(() => picked.contains(u.id) ? picked.remove(u.id) : picked.add(u.id)),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            if (picked != null) ...[
                              Icon(
                                picked.contains(u.id) ? Icons.check_box_rounded : Icons.check_box_outline_blank_rounded,
                                size: 18,
                                color: u.isSuperadmin ? t.textMuted : t.primaryAccent,
                              ),
                              const SizedBox(width: 8),
                            ],
                            AppAvatar(name: u.label, size: 40),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    u.label,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(fontWeight: FontWeight.w700, color: t.textPrimary),
                                  ),
                                  Text(
                                    u.email,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(fontSize: 12.5, color: t.textSecondary),
                                  ),
                                  Text(
                                    'Joined ${adminDate(u.createdAt)}${u.signupSource == null ? '' : ' · ${u.signupSource}'}',
                                    style: TextStyle(fontSize: 11.5, color: t.textMuted),
                                  ),
                                ],
                              ),
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                if (u.isSuperadmin) AdminPill('SUPERADMIN', color: t.primaryAccent, filled: true),
                                if (u.banned) ...[const SizedBox(height: 4), AdminPill('BANNED', color: t.colorDanger)],
                                Icon(Icons.chevron_right_rounded, size: 18, color: t.textMuted),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
          ],
        );
      },
    );
  }

  Future<void> _open(BuildContext context, AdminUser u) async {
    final changed = await AppSheet.show<bool>(
      context: context,
      title: u.label,
      builder: (_) => UserActionsSheet(user: u),
    );
    if (changed == true) ref.invalidate(adminUsersProvider);
  }
}

class UserActionsSheet extends ConsumerStatefulWidget {
  const UserActionsSheet({required this.user, super.key});

  final AdminUser user;

  @override
  ConsumerState<UserActionsSheet> createState() => _UserActionsSheetState();
}

class _UserActionsSheetState extends ConsumerState<UserActionsSheet> {
  bool _busy = false;
  bool _addingOverride = false;
  String? _newFlagKey;
  bool _newFlagVal = true;
  String? _error;

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = '$e';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final u = widget.user;
    final t = context.tokens;
    final repo = ref.read(adminRepositoryProvider);
    final userOverrides = [
      for (final o in ref.watch(adminFlagOverridesProvider).value ?? const <FlagOverride>[])
        if (o.scope == 'user' && o.scopeId == u.id) o,
    ];
    Widget metric(String label, String value) => Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 6),
        decoration: BoxDecoration(
          color: t.bgSurfaceHover,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: t.borderColor),
        ),
        child: Column(
          children: [
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: AppTypography.fontMono,
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: t.textPrimary,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                fontFamily: AppTypography.fontMono,
                fontSize: 9.5,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.6,
                color: t.textMuted,
              ),
            ),
          ],
        ),
      ),
    );
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: t.bgSurface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: t.borderColor),
            ),
            child: Row(
              children: [
                AppAvatar(name: u.label, size: 46),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        u.email,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontWeight: FontWeight.w700, color: t.textPrimary),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'ID ${u.id}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 10.5, color: t.textMuted),
                      ),
                    ],
                  ),
                ),
                if (u.isSuperadmin)
                  AdminPill('STAFF', color: t.primaryAccent, filled: true)
                else if (u.banned)
                  AdminPill('BANNED', color: t.colorDanger),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              metric('JOINED', adminDate(u.createdAt)),
              const SizedBox(width: 8),
              metric('SOURCE', (u.signupSource ?? 'direct').toUpperCase()),
              const SizedBox(width: 8),
              metric('OVERRIDES', '${userOverrides.length}'),
            ],
          ),
          _UserTrips(userId: u.id),
          const AdminSectionLabel('Flag overrides'),
          if (userOverrides.isNotEmpty)
            for (final o in userOverrides)
              Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.fromLTRB(12, 6, 6, 6),
                decoration: BoxDecoration(
                  color: t.bgSurface,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: t.borderColor),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(
                        color: o.value ? t.colorSuccess : t.colorDanger,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        o.flagKey,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11.5, color: t.textPrimary),
                      ),
                    ),
                    AdminPill(o.value ? 'ON' : 'OFF', color: o.value ? t.colorSuccess : t.colorDanger),
                    IconButton(
                      tooltip: 'Reset override',
                      icon: const Icon(Icons.close_rounded, size: 17),
                      onPressed: _busy
                          ? null
                          : () async {
                              await repo.setFlagOverride('user', u.id, o.flagKey, null);
                              ref.invalidate(adminFlagOverridesProvider);
                            },
                    ),
                  ],
                ),
              ),
          if (!_addingOverride)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                key: const Key('user-add-override-toggle'),
                onPressed: _busy ? null : () => setState(() => _addingOverride = true),
                icon: const Icon(Icons.add_rounded, size: 17),
                label: const Text('Add flag override'),
              ),
            )
          else
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: t.bgSurfaceHover,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: t.borderColor),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  DropdownButtonFormField<String>(
                    key: const Key('user-override-flag-picker'),
                    initialValue: _newFlagKey,
                    isExpanded: true,
                    hint: const Text('Pick a flag'),
                    items: [
                      for (final k in (defaultFeatureFlags.keys.toList()..sort()))
                        DropdownMenuItem(
                          value: k,
                          child: Text(
                            k,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontFamily: AppTypography.fontMono, fontSize: 12),
                          ),
                        ),
                    ],
                    onChanged: (v) => setState(() => _newFlagKey = v),
                  ),
                  SwitchListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    title: Text(_newFlagVal ? 'Force ON for this person' : 'Force OFF for this person'),
                    value: _newFlagVal,
                    onChanged: (v) => setState(() => _newFlagVal = v),
                  ),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: _busy ? null : () => setState(() => _addingOverride = false),
                        child: const Text('Cancel'),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        key: const Key('user-override-save'),
                        onPressed: _busy || _newFlagKey == null
                            ? null
                            : () async {
                                setState(() {
                                  _busy = true;
                                  _error = null;
                                });
                                try {
                                  await repo.setFlagOverride('user', u.id, _newFlagKey!, _newFlagVal);
                                  ref.invalidate(adminFlagOverridesProvider);
                                  if (mounted) {
                                    setState(() {
                                      _busy = false;
                                      _addingOverride = false;
                                      _newFlagKey = null;
                                    });
                                  }
                                } catch (e) {
                                  if (mounted) {
                                    setState(() {
                                      _busy = false;
                                      _error = '$e';
                                    });
                                  }
                                }
                              },
                        child: const Text('Save override'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          const SizedBox(height: 14),
          if (u.isSuperadmin)
            Text('Superadmin accounts cannot be banned or deleted here.', style: TextStyle(color: t.textSecondary))
          else ...[
            Divider(height: 1, color: t.borderColor),
            const AdminSectionLabel('Account actions'),
            AppButton(
              key: const Key('user-ban'),
              label: u.banned ? 'Unban user' : 'Ban user',
              icon: u.banned ? Icons.lock_open_rounded : Icons.block_rounded,
              variant: AppButtonVariant.secondary,
              isLoading: _busy,
              onPressed: _busy
                  ? null
                  : () async {
                      if (!u.banned) {
                        final ok = await ConfirmDialog.show(
                          context: context,
                          title: 'Ban ${u.label}?',
                          message: 'They are signed out of every device and cannot sign in until unbanned.',
                          confirmLabel: 'Ban',
                          isDestructive: true,
                        );
                        if (!ok) return;
                      }
                      await _run(() => repo.setUserBanned(u.id, !u.banned));
                    },
            ),
            const SizedBox(height: 10),
            AppButton(
              key: const Key('user-delete'),
              label: 'Delete account',
              icon: Icons.delete_forever_rounded,
              variant: AppButtonVariant.secondary,
              onPressed: _busy
                  ? null
                  : () async {
                      final ok = await ConfirmDialog.show(
                        context: context,
                        title: 'Delete ${u.label}?',
                        message: 'This permanently removes the account and cannot be undone.',
                        confirmLabel: 'Delete',
                        isDestructive: true,
                      );
                      if (ok) await _run(() => repo.deleteUser(u.id));
                    },
            ),
          ],
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Text(
                _error!,
                key: const Key('user-error'),
                style: TextStyle(color: t.colorDanger),
              ),
            ),
        ],
      ),
    );
  }
}

class _BroadcastSheet extends ConsumerStatefulWidget {
  const _BroadcastSheet();

  @override
  ConsumerState<_BroadcastSheet> createState() => _BroadcastSheetState();
}

class _BroadcastSheetState extends ConsumerState<_BroadcastSheet> {
  final _title = TextEditingController();
  final _body = TextEditingController();
  String? _tripId;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_title.text.trim().isEmpty || _body.text.trim().isEmpty) {
      setState(() => _error = 'Add a title and a message.');
      return;
    }
    final ok = await ConfirmDialog.show(
      context: context,
      title: _tripId == null ? 'Send to every user?' : "Send to this trip's members?",
      message: _tripId == null
          ? 'This notification goes to everyone and cannot be recalled.'
          : 'This notification cannot be recalled.',
      confirmLabel: 'Send',
    );
    if (!ok) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final n = await ref
          .read(adminRepositoryProvider)
          .broadcast(_title.text.trim(), _body.text.trim(), tripId: _tripId);
      if (!mounted) return;
      Navigator.of(context).pop();
      adminToast(context, 'Sent to $n users');
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = '$e';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    padding: EdgeInsets.fromLTRB(16, 0, 16, 16 + MediaQuery.viewInsetsOf(context).bottom),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        DropdownButtonFormField<String?>(
          key: const Key('broadcast-trip'),
          isExpanded: true,
          initialValue: _tripId,
          decoration: const InputDecoration(labelText: 'Send to', isDense: true),
          items: [
            const DropdownMenuItem(value: null, child: Text('Everyone (all trips)')),
            for (final x in ref.watch(adminTripsProvider).value ?? const <AdminTrip>[])
              DropdownMenuItem(
                value: x.id,
                child: Text(x.name, overflow: TextOverflow.ellipsis),
              ),
          ],
          onChanged: (v) => setState(() => _tripId = v),
        ),
        const SizedBox(height: 10),
        AppTextField(key: const Key('broadcast-title'), controller: _title, label: 'Title'),
        const SizedBox(height: 10),
        AppTextField(key: const Key('broadcast-body'), controller: _body, label: 'Message', maxLines: 3),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              _error!,
              key: const Key('broadcast-error'),
              style: TextStyle(color: context.tokens.colorDanger),
            ),
          ),
        const SizedBox(height: 14),
        AppButton(key: const Key('broadcast-send'), label: 'Send', isLoading: _busy, onPressed: _busy ? null : _send),
      ],
    ),
  );
}

/// Trips where this account is a linked member.
class _UserTrips extends ConsumerWidget {
  const _UserTrips({required this.userId});

  final String userId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(adminFleetProvider).value;
    final names = data == null
        ? null
        : [
            for (final f in data.trips)
              if (f.trip.memberIds.any((m) => data.members[m]?.linkedUserId == userId)) f.trip.name,
          ];
    return Column(
      key: const Key('user-trips'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AdminSectionLabel(names == null ? 'Trips' : 'Trips (${names.length})'),
        Text(
          names == null
              ? 'Loading…'
              : names.isEmpty
              ? 'Not on any trip.'
              : names.join(', '),
          style: TextStyle(color: context.tokens.textSecondary),
        ),
      ],
    );
  }
}
