import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/logic/ops_flag_recipes.dart';
import '../../../domain/models/admin.dart';
import '../../../domain/repositories/admin_repository.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';

/// Writes [values] as global overrides, a few at a time.
Future<void> writeGlobalFlags(AdminRepository repo, Map<String, bool?> values) async {
  final entries = values.entries.toList();
  for (var i = 0; i < entries.length; i += 10) {
    await Future.wait([for (final e in entries.skip(i).take(10)) repo.setFlagOverride('global', '', e.key, e.value)]);
  }
}

/// One-tap recipes and the saved flag mixes.
class FlagRecipesSheet extends ConsumerStatefulWidget {
  const FlagRecipesSheet({super.key});

  @override
  ConsumerState<FlagRecipesSheet> createState() => _FlagRecipesSheetState();
}

class _FlagRecipesSheetState extends ConsumerState<FlagRecipesSheet> {
  final _name = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _apply(String title, List<String> bullets, Map<String, bool>? flags) async {
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Apply $title?',
      message:
          'This replaces the global flag mix. Trip and person overrides still win.\n\n'
          '${bullets.map((b) => '• $b').join('\n')}',
      confirmLabel: 'Apply',
    );
    if (!ok || !mounted) return;
    setState(() => _busy = true);
    try {
      final repo = ref.read(adminRepositoryProvider);
      if (flags == null) {
        final current = await repo.flagOverrides();
        await writeGlobalFlags(repo, {
          for (final o in current)
            if (o.scope == 'global') o.flagKey: null,
        });
      } else {
        await writeGlobalFlags(repo, flags);
      }
      if (mounted) adminToast(context, 'Applied $title');
    } catch (e) {
      if (mounted) adminToast(context, 'Some flags may not have changed. $e');
    } finally {
      ref.invalidate(adminFlagOverridesProvider);
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _store(List<FlagMix> mixes) async {
    try {
      await ref.read(adminRepositoryProvider).setAppConfig('flag_presets', {
        'custom': [for (final m in mixes) m.toJson()],
      });
      ref.invalidate(adminConfigProvider);
      await ref.read(adminConfigProvider.future);
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  Future<void> _saveCurrent(List<FlagMix> mixes) async {
    final name = _name.text.trim();
    final problem = name.isEmpty
        ? 'Name the mix first.'
        : mixes.any((m) => m.name.toLowerCase() == name.toLowerCase())
        ? 'That name is already used.'
        : mixes.length >= maxSavedFlagMixes
        ? 'Max $maxSavedFlagMixes saved mixes. Delete one first.'
        : null;
    if (problem != null) {
      adminToast(context, problem);
      return;
    }
    final overrides = await ref.read(adminFlagOverridesProvider.future);
    final global = {
      for (final o in overrides)
        if (o.scope == 'global') o.flagKey: o.value,
    };
    final now = DateTime.now().millisecondsSinceEpoch;
    await _store([
      ...mixes,
      FlagMix(
        id: 'mix-$now',
        name: name,
        flags: {for (final e in defaultFeatureFlags.entries) e.key: global[e.key] ?? e.value},
        savedAt: now,
      ),
    ]);
    if (mounted) _name.clear();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final config = ref.watch(adminConfigProvider).value ?? const AdminConfig();
    ref.watch(adminFlagOverridesProvider);
    final mixes = parseFlagMixes(config.values['flag_presets']);
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(16, 0, 16, 16 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_busy) const LinearProgressIndicator(),
          const AdminSectionLabel('Recipes'),
          for (final r in flagRecipes)
            ListTile(
              key: Key('recipe-${r.id}'),
              contentPadding: EdgeInsets.zero,
              title: Text(r.title, style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text(r.tagline),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: _busy
                  ? null
                  : () => _apply(r.title, r.bullets, recipeUsesCodeDefaults(r.id) ? null : flagsForRecipe(r.id)),
            ),
          AdminSectionLabel('Saved mixes (${mixes.length}/$maxSavedFlagMixes)'),
          if (mixes.isEmpty) Text('None saved yet.', style: TextStyle(color: t.textSecondary)),
          for (final m in mixes)
            ListTile(
              key: Key('mix-${m.name}'),
              contentPadding: EdgeInsets.zero,
              title: Text(m.name),
              subtitle: Text('${m.flags.values.where((v) => v).length} of ${m.flags.length} ON'),
              onTap: _busy ? null : () => _apply(m.name, ['Writes your saved flag values'], m.flags),
              trailing: IconButton(
                tooltip: 'Delete ${m.name}',
                icon: const Icon(Icons.delete_outline_rounded),
                onPressed: () => _store([
                  for (final x in mixes)
                    if (x.id != m.id) x,
                ]),
              ),
            ),
          const SizedBox(height: 8),
          TextField(
            key: const Key('mix-name'),
            controller: _name,
            maxLength: 40,
            decoration: const InputDecoration(labelText: 'Name for the current mix', isDense: true),
          ),
          AppButton(
            key: const Key('mix-save'),
            label: 'Save current mix',
            variant: AppButtonVariant.secondary,
            onPressed: _busy ? null : () => _saveCurrent(mixes),
          ),
        ],
      ),
    );
  }
}
