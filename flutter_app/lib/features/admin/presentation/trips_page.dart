import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/platform/share_service.dart';
import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/models/admin.dart';
import '../../../domain/models/expense.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';
import 'trip_inspector.dart';

/// Every trip on the platform. "Ground" freezes a trip (nobody can add or edit expenses); archive hides it.
class TripsPage extends ConsumerStatefulWidget {
  const TripsPage({super.key});

  @override
  ConsumerState<TripsPage> createState() => _TripsPageState();
}

class _TripsPageState extends ConsumerState<TripsPage> {
  String _query = '';
  String _status = 'all';
  String _sort = 'newest';

  /// Non-null while picking trips for a bulk action.
  Set<String>? _picked;

  Future<void> _bulkArchive(List<AdminTrip> all) async {
    final targets = [
      for (final x in all)
        if ((_picked?.contains(x.id) ?? false) && !x.archived) x,
    ];
    if (targets.isEmpty) return adminToast(context, 'Nothing to archive in this selection.');
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Archive ${targets.length} trip${targets.length == 1 ? '' : 's'}?',
      message: 'Archived trips are hidden from their members until restored.',
      confirmLabel: 'Archive',
    );
    if (!ok || !mounted) return;
    var done = 0;
    try {
      for (final x in targets) {
        await ref.read(adminRepositoryProvider).setTripArchived(x, true);
        done++;
      }
      if (mounted) adminToast(context, 'Archived $done trip${done == 1 ? '' : 's'}');
    } catch (e) {
      if (mounted) adminToast(context, 'Archived $done of ${targets.length}. $e');
    }
    if (!mounted) return;
    setState(() => _picked = null);
    ref.invalidate(adminTripsProvider);
  }

  Future<void> _bulkExport(List<AdminTrip> all) async {
    try {
      final fleet = await ref.read(adminFleetProvider.future);
      final currency = {for (final f in fleet.trips) f.id: f.trip.baseCurrency};
      final volume = _volumes(fleet.expenses);
      final rows = [
        for (final x in all)
          if (_picked?.contains(x.id) ?? false)
            {
              'id': x.id,
              'name': x.name,
              'currency': currency[x.id],
              'startDate': x.startDate,
              'endDate': x.endDate,
              'membersCount': x.memberCount,
              'volume': volume[x.id] ?? 0,
              'status': x.status,
            },
      ];
      await ref
          .read(shareServiceProvider)
          .shareFile(
            utf8.encode(const JsonEncoder.withIndent('  ').convert(rows)),
            fileName: 'trips-export.json',
            mimeType: 'application/json',
          );
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  Map<String, double> _volumes(List<Expense> expenses) {
    final out = <String, double>{};
    for (final e in expenses) {
      if (!e.isSettlement) out[e.tripId] = (out[e.tripId] ?? 0) + e.amount;
    }
    return out;
  }

  Future<void> _refresh() async {
    ref.invalidate(adminTripsProvider);
    await ref.read(adminTripsProvider.future);
  }

  @override
  Widget build(BuildContext context) {
    final trips = ref.watch(adminTripsProvider);
    final overrides = ref.watch(adminFlagOverridesProvider).value ?? const <FlagOverride>[];
    final overrideCounts = <String, int>{};
    for (final o in overrides) {
      if (o.scope == 'trip') overrideCounts[o.scopeId] = (overrideCounts[o.scopeId] ?? 0) + 1;
    }
    final t = context.tokens;
    return AdminAsync<List<AdminTrip>>(
      value: trips,
      onRefresh: _refresh,
      builder: (context, all) {
        final q = _query.trim().toLowerCase();
        final activeCount = all.where((x) => x.status == 'active').length;
        final groundedCount = all.where((x) => x.frozen).length;
        final shown = [
          for (final x in all)
            if ((_status == 'all' || x.status == _status) &&
                (q.isEmpty || x.name.toLowerCase().contains(q) || (x.destination ?? '').toLowerCase().contains(q)))
              x,
        ];
        // Volume needs every expense, so it is only loaded when asked for.
        final volume = _sort == 'volume'
            ? _volumes(ref.watch(adminFleetProvider).value?.expenses ?? const [])
            : const <String, double>{};
        if (_sort == 'name') shown.sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
        if (_sort == 'members') shown.sort((a, b) => b.memberCount.compareTo(a.memberCount));
        if (_sort == 'volume') shown.sort((a, b) => (volume[b.id] ?? 0).compareTo(volume[a.id] ?? 0));
        final picked = _picked;
        return ListView(
          key: const Key('trip-list'),
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(2, 0, 2, 10),
              child: Row(
                children: [
                  Container(
                    width: 7,
                    height: 7,
                    decoration: BoxDecoration(color: t.colorSuccess, shape: BoxShape.circle),
                  ),
                  const SizedBox(width: 7),
                  Text(
                    '$activeCount ACTIVE',
                    style: TextStyle(
                      fontFamily: AppTypography.fontMono,
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.7,
                      color: t.textPrimary,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    '·',
                    style: TextStyle(color: t.textMuted, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    '$groundedCount GROUNDED · ${all.length} TOTAL',
                    style: TextStyle(
                      fontFamily: AppTypography.fontMono,
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.6,
                      color: t.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            AdminSearchField(hint: 'Search ${all.length} trips', onChanged: (v) => setState(() => _query = v)),
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final s in const ['all', 'active', 'grounded', 'closed', 'archived'])
                    AdminFilterChip(
                      key: Key('trip-status-$s'),
                      label: s[0].toUpperCase() + s.substring(1),
                      selected: _status == s,
                      onTap: () => setState(() => _status = s),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                PopupMenuButton<String>(
                  key: const Key('trip-sort'),
                  onSelected: (v) => setState(() => _sort = v),
                  itemBuilder: (_) => [
                    for (final v in const ['newest', 'name', 'members', 'volume'])
                      PopupMenuItem(value: v, child: Text(v)),
                  ],
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [Text('Sort: $_sort'), const Icon(Icons.arrow_drop_down_rounded)],
                    ),
                  ),
                ),
                TextButton(
                  key: const Key('trip-select'),
                  onPressed: () => setState(() => _picked = picked == null ? <String>{} : null),
                  child: Text(picked == null ? 'Select' : 'Cancel'),
                ),
                if (picked != null) ...[
                  Text('${picked.length} selected', style: TextStyle(color: t.textSecondary)),
                  TextButton(
                    key: const Key('trip-bulk-archive'),
                    onPressed: picked.isEmpty ? null : () => _bulkArchive(all),
                    child: const Text('Archive'),
                  ),
                  TextButton(
                    key: const Key('trip-bulk-export'),
                    onPressed: picked.isEmpty ? null : () => _bulkExport(all),
                    child: const Text('Export'),
                  ),
                ],
              ],
            ),
            const SizedBox(height: 8),
            if (shown.isEmpty)
              const EmptyState(
                icon: Icons.luggage_rounded,
                title: 'No trips',
                subtitle: 'Nothing matches these filters.',
              )
            else
              for (final x in shown)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Material(
                    key: Key('trip-${x.id}'),
                    color: t.bgSurface,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                      side: BorderSide(color: t.borderColor),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: picked == null
                          ? () => _open(context, x)
                          : () => setState(() => picked.contains(x.id) ? picked.remove(x.id) : picked.add(x.id)),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Padding(
                            padding: const EdgeInsets.fromLTRB(14, 12, 14, 10),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    if (picked != null) ...[
                                      Icon(
                                        picked.contains(x.id)
                                            ? Icons.check_box_rounded
                                            : Icons.check_box_outline_blank_rounded,
                                        size: 18,
                                        color: t.primaryAccent,
                                      ),
                                      const SizedBox(width: 8),
                                    ],
                                    Container(
                                      width: 7,
                                      height: 7,
                                      decoration: BoxDecoration(
                                        color: adminStatusColor(t, x.status),
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                    const SizedBox(width: 7),
                                    Expanded(
                                      child: Text(
                                        x.name,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 15,
                                          fontWeight: FontWeight.w800,
                                          color: t.textPrimary,
                                        ),
                                      ),
                                    ),
                                    if ((overrideCounts[x.id] ?? 0) > 0)
                                      AdminPill('${overrideCounts[x.id]} OVR', color: t.primaryAccent),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  [
                                    if ((x.destination ?? '').isNotEmpty) x.destination!,
                                    if (x.startDate.isNotEmpty) '${x.startDate} → ${x.endDate}',
                                  ].join(' · '),
                                  style: TextStyle(fontSize: 12.5, color: t.textSecondary),
                                ),
                              ],
                            ),
                          ),
                          Divider(height: 1, color: t.borderColor),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(14, 8, 12, 9),
                            child: Row(
                              children: [
                                AdminPill(x.status.toUpperCase(), color: adminStatusColor(t, x.status)),
                                const Spacer(),
                                Text(
                                  '${x.memberCount} members · ${adminDate(x.createdAt)}',
                                  style: TextStyle(
                                    fontFamily: AppTypography.fontMono,
                                    fontSize: 11,
                                    color: t.textSecondary,
                                  ),
                                ),
                                const SizedBox(width: 4),
                                Icon(Icons.chevron_right_rounded, size: 16, color: t.textMuted),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
          ],
        );
      },
    );
  }

  Future<void> _open(BuildContext context, AdminTrip trip) async {
    final changed = await AppSheet.show<bool>(
      context: context,
      title: trip.name,
      builder: (_) => TripActionsSheet(trip: trip),
    );
    if (changed == true) ref.invalidate(adminTripsProvider);
  }
}

class TripActionsSheet extends ConsumerStatefulWidget {
  const TripActionsSheet({required this.trip, super.key});

  final AdminTrip trip;

  @override
  ConsumerState<TripActionsSheet> createState() => _TripActionsSheetState();
}

class _TripActionsSheetState extends ConsumerState<TripActionsSheet> {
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
    final x = widget.trip;
    final t = context.tokens;
    final repo = ref.read(adminRepositoryProvider);
    final tripOverrides = [
      for (final o in ref.watch(adminFlagOverridesProvider).value ?? const <FlagOverride>[])
        if (o.scope == 'trip' && o.scopeId == x.id) o,
    ];
    Widget metric(String label, String value) => Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
        decoration: BoxDecoration(
          color: t.bgSurfaceHover,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: t.borderColor),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: TextStyle(
                fontFamily: AppTypography.fontMono,
                fontSize: 13,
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
          Row(
            children: [
              metric('STATUS', x.status.toUpperCase()),
              const SizedBox(width: 8),
              metric('MEMBERS', '${x.memberCount}'),
              const SizedBox(width: 8),
              metric('OVERRIDES', '${tripOverrides.length}'),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'ID ${x.id}',
            style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 10.5, color: t.textMuted),
          ),
          TripInspector(tripId: x.id),
          const AdminSectionLabel('Flag overrides'),
          if (tripOverrides.isNotEmpty)
            for (final o in tripOverrides)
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
                              await repo.setFlagOverride('trip', x.id, o.flagKey, null);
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
                key: const Key('trip-add-override-toggle'),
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
                    key: const Key('trip-override-flag-picker'),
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
                    title: Text(_newFlagVal ? 'Force ON for this trip' : 'Force OFF for this trip'),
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
                        key: const Key('trip-override-save'),
                        onPressed: _busy || _newFlagKey == null
                            ? null
                            : () async {
                                setState(() {
                                  _busy = true;
                                  _error = null;
                                });
                                try {
                                  await repo.setFlagOverride('trip', x.id, _newFlagKey!, _newFlagVal);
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
          const AdminSectionLabel('Trip controls'),
          AppButton(
            key: const Key('trip-ground'),
            label: x.frozen ? 'Unground trip' : 'Ground trip',
            icon: x.frozen ? Icons.flight_takeoff_rounded : Icons.flight_land_rounded,
            variant: AppButtonVariant.secondary,
            isLoading: _busy,
            onPressed: _busy ? null : () => _run(() => repo.setTripFrozen(x, !x.frozen)),
          ),
          const SizedBox(height: 10),
          AppButton(
            key: const Key('trip-archive'),
            label: x.archived ? 'Restore trip' : 'Archive trip',
            icon: x.archived ? Icons.unarchive_rounded : Icons.archive_rounded,
            variant: AppButtonVariant.secondary,
            onPressed: _busy ? null : () => _run(() => repo.setTripArchived(x, !x.archived)),
          ),
          const SizedBox(height: 14),
          Divider(height: 1, color: t.borderColor),
          const AdminSectionLabel('Danger zone'),
          AppButton(
            key: const Key('trip-delete'),
            label: 'Delete trip',
            icon: Icons.delete_forever_rounded,
            variant: AppButtonVariant.secondary,
            onPressed: _busy
                ? null
                : () async {
                    final ok = await ConfirmDialog.show(
                      context: context,
                      title: 'Delete "${x.name}"?',
                      message: 'This removes the trip and all of its expenses for every member. It cannot be undone.',
                      confirmLabel: 'Delete',
                      isDestructive: true,
                    );
                    if (ok) await _run(() => repo.deleteTrip(x));
                  },
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Text(
                _error!,
                key: const Key('trip-error'),
                style: TextStyle(color: t.colorDanger),
              ),
            ),
        ],
      ),
    );
  }
}
