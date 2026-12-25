import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/models/admin.dart';
import '../../../shared/theme/app_colors.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';
import 'flag_recipes_sheet.dart';

/// Feature flags Executive Paper Console (`node_12173677398457073961`, `node_4843458979545096007`,
/// `node_1730713870682143760`): global catalog by consumer pack, dedicated `By Trip` / `By Person`
/// 3-state inheritance override manager, and real registry cleanup audit sheet.
class FlagsPage extends ConsumerStatefulWidget {
  const FlagsPage({super.key});

  @override
  ConsumerState<FlagsPage> createState() => _FlagsPageState();
}

class _FlagsPageState extends ConsumerState<FlagsPage> {
  String _query = '';
  String _pack = '';
  String _mode = 'global'; // 'global' | 'trip' | 'user'
  String? _targetId;
  final _busy = <String>{};

  Future<void> _refresh() async {
    ref.invalidate(adminFlagOverridesProvider);
    await ref.read(adminFlagOverridesProvider.future);
  }

  Future<void> _setPack(String title, List<String> keys, bool value) async {
    final ok = await ConfirmDialog.show(
      context: context,
      title: '${value ? 'Turn on' : 'Turn off'} $title?',
      message: 'Sets all ${keys.length} flags in this pack ${value ? 'ON' : 'OFF'} for everyone.',
      confirmLabel: value ? 'Turn on' : 'Turn off',
    );
    if (!ok || !mounted) return;
    try {
      await writeGlobalFlags(ref.read(adminRepositoryProvider), {for (final k in keys) k: value});
      if (mounted) adminToast(context, '$title ${value ? 'ON' : 'OFF'}');
    } catch (e) {
      if (mounted) adminToast(context, 'Some flags may not have changed. $e');
    }
    ref.invalidate(adminFlagOverridesProvider);
  }

  Future<void> _setOverride(String scope, String scopeId, String key, bool? value) async {
    final busyKey = '$scope:$scopeId:$key';
    setState(() => _busy.add(busyKey));
    try {
      await ref.read(adminRepositoryProvider).setFlagOverride(scope, scopeId, key, value);
      ref.invalidate(adminFlagOverridesProvider);
      await ref.read(adminFlagOverridesProvider.future);
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    } finally {
      if (mounted) setState(() => _busy.remove(busyKey));
    }
  }

  @override
  Widget build(BuildContext context) {
    final overrides = ref.watch(adminFlagOverridesProvider);
    final trips = ref.watch(adminTripsProvider).value ?? const <AdminTrip>[];
    final users = ref.watch(adminUsersProvider).value ?? const <AdminUser>[];
    final t = context.tokens;

    return AdminAsync<List<FlagOverride>>(
      value: overrides,
      onRefresh: _refresh,
      builder: (context, all) {
        final global = {
          for (final o in all)
            if (o.scope == 'global') o.flagKey: o.value,
        };
        final totalFlags = flagMeta.length;
        final defaultOnTotal = defaultFeatureFlags.values.where((v) => v).length;
        final armedTotal = flagMeta.keys.where((k) => global[k] ?? defaultFeatureFlags[k] ?? false).length;

        final q = _query.trim().toLowerCase();
        bool matches(String k) =>
            q.isEmpty || k.toLowerCase().contains(q) || (flagMeta[k]?.label ?? '').toLowerCase().contains(q);

        bool armed(String k) => global[k] ?? defaultFeatureFlags[k] ?? false;

        final options = _mode == 'trip'
            ? [for (final x in trips) (x.id, x.name)]
            : _mode == 'user'
            ? [for (final u in users) (u.id, u.label)]
            : const <(String, String)>[];
        final effectiveTarget = _mode == 'global'
            ? ''
            : (options.any((e) => e.$1 == _targetId) ? _targetId! : (options.isNotEmpty ? options.first.$1 : ''));
        final scopedMap = _mode == 'global' || effectiveTarget.isEmpty
            ? const <String, bool>{}
            : {
                for (final o in all)
                  if (o.scope == _mode && o.scopeId == effectiveTarget) o.flagKey: o.value,
              };

        Widget modeBar() => Container(
          key: const Key('flag-mode-switcher'),
          padding: const EdgeInsets.all(3),
          decoration: BoxDecoration(
            color: t.bgSurfaceHover,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: t.borderColor),
          ),
          child: Row(
            children: [
              for (final (m, label) in const [('global', 'Global'), ('trip', 'By Trip'), ('user', 'By Person')])
                Expanded(
                  child: Semantics(
                    button: true,
                    selected: _mode == m,
                    child: InkWell(
                      key: Key('flag-mode-$m'),
                      borderRadius: BorderRadius.circular(999),
                      onTap: () => setState(() {
                        _mode = m;
                        _targetId = null;
                      }),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 160),
                        constraints: const BoxConstraints(minHeight: 40),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: _mode == m ? t.bgSurface : Colors.transparent,
                          borderRadius: BorderRadius.circular(999),
                          border: _mode == m ? Border.all(color: t.borderColor) : null,
                        ),
                        child: Text(
                          label,
                          style: TextStyle(
                            fontFamily: AppTypography.fontBody,
                            fontSize: 12.5,
                            fontWeight: _mode == m ? FontWeight.w700 : FontWeight.w500,
                            color: _mode == m ? t.textPrimary : t.textSecondary,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );

        Widget flagCard(String k) {
          final isScoped = _mode != 'global';
          final hasExplicit = isScoped && scopedMap.containsKey(k);
          final globalVal = armed(k);
          final effectiveVal = isScoped ? (scopedMap[k] ?? globalVal) : globalVal;
          final busyKey = isScoped ? '$_mode:$effectiveTarget:$k' : 'global::$k';
          final scopedCount = all.where((o) => o.flagKey == k && o.scope != 'global').length;
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Material(
              key: Key('flag-$k'),
              color: t.bgSurface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
                side: BorderSide(
                  color: hasExplicit ? (effectiveVal ? t.primaryAccent : t.colorWarning) : t.borderColor,
                ),
              ),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () => AppSheet.show<void>(
                  context: context,
                  title: flagMeta[k]!.label,
                  builder: (_) => FlagDetailSheet(flagKey: k),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              flagMeta[k]!.label,
                              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: t.textPrimary),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              k,
                              style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11, color: t.textMuted),
                            ),
                            const SizedBox(height: 5),
                            Wrap(
                              spacing: 6,
                              runSpacing: 4,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                if (isScoped && hasExplicit)
                                  AdminPill(
                                    '${_mode == 'trip' ? 'TRIP' : 'USER'} OVERRIDE · ${effectiveVal ? 'ON' : 'OFF'}',
                                    color: effectiveVal ? t.primaryAccent : t.colorWarning,
                                  )
                                else if (isScoped)
                                  Text(
                                    'Inherited · ${globalVal ? 'ON' : 'OFF'}',
                                    style: TextStyle(
                                      fontFamily: AppTypography.fontMono,
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w600,
                                      color: t.textMuted,
                                    ),
                                  )
                                else ...[
                                  if (global.containsKey(k)) AdminPill('OVERRIDDEN', color: t.primaryAccent),
                                  if (scopedCount > 0) AdminPill('$scopedCount SCOPED', color: t.colorWarning),
                                ],
                                if (isScoped && hasExplicit)
                                  InkWell(
                                    onTap: _busy.contains(busyKey)
                                        ? null
                                        : () => _setOverride(_mode, effectiveTarget, k, null),
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                                      child: Text(
                                        'Reset',
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                          color: t.primaryAccent,
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      Switch(
                        key: Key('flag-switch-$k'),
                        value: effectiveVal,
                        onChanged: _busy.contains(busyKey) || (isScoped && effectiveTarget.isEmpty)
                            ? null
                            : (v) => _setOverride(isScoped ? _mode : 'global', isScoped ? effectiveTarget : '', k, v),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        }

        // Same grouping as the web Ops Deck: one section per consumer pack, in rail order.
        final inPack = {for (final ks in consumerPacks.values) ...ks};
        final sections = <({String id, String title, String tagline, List<String> keys})>[
          for (final p in consumerPackInfo)
            if (_pack.isEmpty || _pack == p.id)
              (
                id: p.id,
                title: p.title,
                tagline: p.tagline,
                keys: [
                  for (final k in consumerPacks[p.id] ?? const <String>[])
                    if (flagMeta.containsKey(k) && matches(k)) k,
                ]..sort((a, b) => flagMeta[a]!.label.compareTo(flagMeta[b]!.label)),
              ),
          if (_pack.isEmpty)
            (
              id: 'other',
              title: 'Other flags',
              tagline: 'Not part of a consumer pack',
              keys: [
                for (final k in flagMeta.keys)
                  if (!inPack.contains(k) && matches(k)) k,
              ]..sort(),
            ),
        ];
        final visible = sections.where((s) => s.keys.isNotEmpty).toList();

        return ListView(
          key: const Key('flag-list'),
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 110),
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '$totalFlags flags · $armedTotal ON · ${totalFlags - armedTotal} OFF',
                    style: TextStyle(
                      fontFamily: AppTypography.fontMono,
                      fontFeatures: AppTypography.tabularFigures,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: t.textSecondary,
                    ),
                  ),
                ),
                TextButton(
                  key: const Key('flag-recipes-open'),
                  onPressed: () => AppSheet.show<void>(
                    context: context,
                    title: 'Recipes and saved mixes',
                    builder: (_) => const FlagRecipesSheet(),
                  ),
                  child: const Text('Recipes'),
                ),
                TextButton(
                  key: const Key('flag-cleanup-open'),
                  style: TextButton.styleFrom(
                    minimumSize: const Size(48, 36),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                  ),
                  onPressed: () => AppSheet.show<void>(
                    context: context,
                    title: 'Flag Cleanup Audit',
                    builder: (_) => const FlagCleanupSheet(),
                  ),
                  child: Text(
                    'Cleanup ›',
                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: t.colorWarning),
                  ),
                ),
              ],
            ),
            Material(
              color: t.bgSurface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
                side: BorderSide(color: t.borderColor),
              ),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () => AppSheet.show<void>(
                  context: context,
                  title: 'Flag Cleanup Audit',
                  builder: (_) => const FlagCleanupSheet(),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 9, 10, 9),
                  child: Row(
                    children: [
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(color: t.colorWarning, shape: BoxShape.circle),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '$defaultOnTotal default-ON flags · Review retirement clusters',
                          style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: t.textPrimary),
                        ),
                      ),
                      Icon(Icons.chevron_right_rounded, size: 17, color: t.textMuted),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 10),
            modeBar(),
            if (_mode != 'global') ...[
              const SizedBox(height: 10),
              Container(
                key: const Key('flag-target-card'),
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
                decoration: BoxDecoration(
                  color: t.bgSurface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: t.borderColor),
                ),
                child: options.isEmpty
                    ? Text(
                        'No ${_mode == 'trip' ? 'trips' : 'users'} loaded yet.',
                        style: TextStyle(color: t.textSecondary, fontSize: 13),
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            children: [
                              Text(
                                _mode == 'trip' ? 'TARGET TRIP' : 'TARGET PERSON',
                                style: TextStyle(
                                  fontFamily: AppTypography.fontMono,
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0.7,
                                  color: t.textMuted,
                                ),
                              ),
                              const Spacer(),
                              Text(
                                '${scopedMap.length} active override${scopedMap.length == 1 ? '' : 's'}',
                                style: TextStyle(
                                  fontFamily: AppTypography.fontMono,
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  color: scopedMap.isNotEmpty ? t.primaryAccent : t.textMuted,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          DropdownButtonFormField<String>(
                            key: Key('flag-target-picker-$_mode'),
                            initialValue: effectiveTarget.isEmpty ? null : effectiveTarget,
                            isExpanded: true,
                            decoration: InputDecoration(
                              isDense: true,
                              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: BorderSide(color: t.borderColor),
                              ),
                            ),
                            items: [
                              for (final (id, label) in options)
                                DropdownMenuItem(
                                  value: id,
                                  child: Text(label, overflow: TextOverflow.ellipsis),
                                ),
                            ],
                            onChanged: (v) => setState(() => _targetId = v),
                          ),
                        ],
                      ),
              ),
            ],
            const SizedBox(height: 10),
            AdminSearchField(hint: 'Search $totalFlags flags', onChanged: (v) => setState(() => _query = v)),
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  AdminFilterChip(label: 'All', selected: _pack.isEmpty, onTap: () => setState(() => _pack = '')),
                  for (final p in consumerPackInfo)
                    AdminFilterChip(
                      key: Key('flag-pack-${p.id}'),
                      label: _short(p.code),
                      selected: _pack == p.id,
                      onTap: () => setState(() => _pack = _pack == p.id ? '' : p.id),
                    ),
                ],
              ),
            ),
            if (visible.isEmpty)
              const Padding(
                padding: EdgeInsets.only(top: 24),
                child: EmptyState(
                  icon: Icons.flag_outlined,
                  title: 'No flags',
                  subtitle: 'Nothing matches these filters.',
                ),
              )
            else
              for (final s in visible) ...[
                Padding(
                  key: Key('flag-section-${s.id}'),
                  padding: const EdgeInsets.fromLTRB(4, 18, 4, 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              s.title,
                              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: t.textPrimary),
                            ),
                          ),
                          AdminPill('${s.keys.where(armed).length}/${s.keys.length} ON', color: t.primaryAccent),
                        ],
                      ),
                      const SizedBox(height: 2),
                      Text(s.tagline, style: TextStyle(fontSize: 12.5, color: t.textSecondary)),
                      // Acts on the whole pack, so hidden while a search narrows the rows.
                      if (_mode == 'global' && s.id != 'other' && q.isEmpty)
                        Row(
                          children: [
                            TextButton(
                              key: Key('flag-pack-on-${s.id}'),
                              onPressed: () => _setPack(s.title, s.keys, true),
                              child: const Text('All on'),
                            ),
                            TextButton(
                              key: Key('flag-pack-off-${s.id}'),
                              onPressed: () => _setPack(s.title, s.keys, false),
                              child: const Text('All off'),
                            ),
                          ],
                        ),
                    ],
                  ),
                ),
                for (final k in s.keys) flagCard(k),
              ],
          ],
        );
      },
    );
  }
}

/// Real registry audit sheet summarizing cleanup clusters with 1-tap plan export (`node_1730713870682143760`).
class FlagCleanupSheet extends StatelessWidget {
  const FlagCleanupSheet({super.key});

  /// Flags that choose between whole looks. Retire them only after picking the look to keep.
  static const _shellFlags = [
    'enableCalmPassportUi',
    'enableHorizonUi',
    'enableWebVisualPolish',
    'enableWebTealTheme',
    'enableWebCalmDesk',
  ];

  /// Flags that no longer change anything with the current defaults.
  static const _inertFlags = ['enableCategoryColorRings', 'enableTidyExpenses'];

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final total = defaultFeatureFlags.length;
    final onCount = defaultFeatureFlags.values.where((v) => v).length;
    final offCount = total - onCount;
    final planText = [
      'Flag Cleanup Plan (current: $total flags — $onCount Default ON / $offCount Default OFF)',
      '',
      '1. Overlapping UI/Shell Flags (${_shellFlags.length}):',
      ..._shellFlags.map((f) => '  - $f'),
      '',
      '2. Flags with no effect (${_inertFlags.length}):',
      ..._inertFlags.map((f) => '  - $f'),
    ].join('\n');

    Widget clusterCard(String title, String badge, List<String> items) => Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: t.bgSurface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: t.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(fontWeight: FontWeight.w700, color: t.textPrimary),
                ),
              ),
              AdminPill(badge, color: t.colorWarning),
            ],
          ),
          const SizedBox(height: 8),
          for (final item in items.take(6))
            Padding(
              padding: const EdgeInsets.only(bottom: 3),
              child: Text(
                item,
                style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11, color: t.textSecondary),
              ),
            ),
          if (items.length > 6)
            Text(
              '+${items.length - 6} more',
              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: t.textMuted),
            ),
        ],
      ),
    );

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: AppColors.calmNight, borderRadius: BorderRadius.circular(18)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'FLAG REGISTRY AUDIT',
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.9,
                    color: Color(0xFFB8EBD8),
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '$total → ~35 target',
                  style: const TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                    color: AppColors.calmPaper,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  '$onCount Default ON · $offCount Default OFF · Graduate settled defaults safely in phases.',
                  style: TextStyle(fontSize: 12.5, color: AppColors.calmPaper.withValues(alpha: 0.8)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          clusterCard('Overlapping UI & Shell Flags', '${_shellFlags.length} FLAGS', _shellFlags),
          clusterCard('No Effect Today', '${_inertFlags.length} FLAGS', _inertFlags),
          AppButton(
            key: const Key('flag-cleanup-copy'),
            label: 'Copy cleanup plan',
            icon: Icons.copy_rounded,
            isFullWidth: true,
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: planText));
              if (context.mounted) {
                Navigator.of(context).pop();
                adminToast(context, 'Cleanup plan copied to clipboard.');
              }
            },
          ),
        ],
      ),
    );
  }
}

String _short(String code) => code.isEmpty ? code : code[0] + code.substring(1).toLowerCase();

/// What a flag does, its default, a reset for the global value, and its per-trip / per-user overrides.
class FlagDetailSheet extends ConsumerStatefulWidget {
  const FlagDetailSheet({required this.flagKey, super.key});

  final String flagKey;

  @override
  ConsumerState<FlagDetailSheet> createState() => _FlagDetailSheetState();
}

class _FlagDetailSheetState extends ConsumerState<FlagDetailSheet> {
  String _scope = 'trip';
  String? _scopeId;
  bool _value = true;
  String? _error;

  Future<void> _set(String scope, String scopeId, bool? value) async {
    setState(() => _error = null);
    try {
      await ref.read(adminRepositoryProvider).setFlagOverride(scope, scopeId, widget.flagKey, value);
      ref.invalidate(adminFlagOverridesProvider);
      await ref.read(adminFlagOverridesProvider.future);
      if (mounted) setState(() => _scopeId = null);
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final meta = flagMeta[widget.flagKey]!;
    final overrides = [
      for (final o in ref.watch(adminFlagOverridesProvider).value ?? const <FlagOverride>[])
        if (o.flagKey == widget.flagKey) o,
    ];
    final trips = ref.watch(adminTripsProvider).value ?? const <AdminTrip>[];
    final users = ref.watch(adminUsersProvider).value ?? const <AdminUser>[];
    String name(FlagOverride o) => o.scope == 'trip'
        ? (trips.where((x) => x.id == o.scopeId).firstOrNull?.name ?? o.scopeId)
        : o.scope == 'user'
        ? (users.where((u) => u.id == o.scopeId).firstOrNull?.label ?? o.scopeId)
        : 'Everyone';
    final options = _scope == 'trip'
        ? [for (final x in trips) (x.id, x.name)]
        : [for (final u in users) (u.id, u.label)];
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(16, 0, 16, 16 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: t.bgSurface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: t.borderColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      'TRAVELER IMPACT',
                      style: TextStyle(
                        fontFamily: AppTypography.fontMono,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.8,
                        color: t.textMuted,
                      ),
                    ),
                    const Spacer(),
                    AdminPill(
                      'DEFAULT ${(defaultFeatureFlags[widget.flagKey] ?? false) ? 'ON' : 'OFF'}',
                      color: (defaultFeatureFlags[widget.flagKey] ?? false) ? t.colorSuccess : t.textSecondary,
                    ),
                    const SizedBox(width: 6),
                    AdminPill(meta.pack.toUpperCase(), color: t.primaryAccent),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  widget.flagKey,
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: t.textSecondary,
                  ),
                ),
                const SizedBox(height: 6),
                Text(meta.description, style: TextStyle(color: t.textPrimary, height: 1.38)),
              ],
            ),
          ),
          const SizedBox(height: 12),
          if (overrides.any((o) => o.scope == 'global'))
            AppButton(
              key: const Key('flag-reset-global'),
              label: 'Reset global value to default',
              variant: AppButtonVariant.secondary,
              onPressed: () => _set('global', '', null),
            ),
          const AdminSectionLabel('Overrides'),
          if (overrides.where((o) => o.scope != 'global').isEmpty)
            Text('No per-trip or per-user overrides.', style: TextStyle(color: t.textSecondary))
          else
            for (final o in overrides.where((o) => o.scope != 'global'))
              Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.fromLTRB(12, 6, 4, 6),
                decoration: BoxDecoration(
                  color: t.bgSurface,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: t.borderColor),
                ),
                child: ListTile(
                  key: Key('flag-override-${o.scope}-${o.scopeId}'),
                  contentPadding: EdgeInsets.zero,
                  dense: true,
                  leading: Container(
                    width: 7,
                    height: 7,
                    decoration: BoxDecoration(color: o.value ? t.colorSuccess : t.colorDanger, shape: BoxShape.circle),
                  ),
                  title: Text(name(o), style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                    '${o.scope} · ${o.value ? 'ON' : 'OFF'}',
                    style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11, color: t.textSecondary),
                  ),
                  trailing: IconButton(
                    tooltip: 'Remove override',
                    icon: const Icon(Icons.close_rounded, size: 18),
                    onPressed: () => _set(o.scope, o.scopeId, null),
                  ),
                ),
              ),
          const AdminSectionLabel('Add override'),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'trip', label: Text('Trip')),
              ButtonSegment(value: 'user', label: Text('User')),
            ],
            selected: {_scope},
            onSelectionChanged: (s) => setState(() {
              _scope = s.first;
              _scopeId = null;
            }),
          ),
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            key: Key('flag-scope-$_scope'),
            initialValue: _scopeId,
            isExpanded: true,
            hint: Text('Pick a $_scope'),
            items: [
              for (final (id, label) in options)
                DropdownMenuItem(
                  value: id,
                  child: Text(label, overflow: TextOverflow.ellipsis),
                ),
            ],
            onChanged: (v) => setState(() => _scopeId = v),
          ),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(_value ? 'Force ON' : 'Force OFF'),
            value: _value,
            onChanged: (v) => setState(() => _value = v),
          ),
          AppButton(
            key: const Key('flag-add-override'),
            label: 'Save override',
            onPressed: _scopeId == null ? null : () => _set(_scope, _scopeId!, _value),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(
                _error!,
                key: const Key('flag-error'),
                style: TextStyle(color: t.colorDanger),
              ),
            ),
        ],
      ),
    );
  }
}
