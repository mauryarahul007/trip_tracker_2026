import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/auth_state.dart';
import '../../../core/platform/webhook_ping.dart';
import '../../../core/clock.dart';
import '../../../domain/logic/category_helper.dart' show autoSuggestCategory;
import '../../../domain/logic/default_categories.g.dart';
import '../../../domain/logic/ops_integrity.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_surface.dart';
import '../../expenses/application/keyword_rules.dart';
import '../../settings/application/settings_data.dart';
import '../../settings/presentation/settings_screen.dart' show backupServiceProvider;
import '../application/admin_providers.dart';
import 'admin_widgets.dart';

/// Testing tools: auto-tagging rules and simulator, integrity scan, demo trip and webhook ping.
class TestingPage extends ConsumerStatefulWidget {
  const TestingPage({super.key});

  @override
  ConsumerState<TestingPage> createState() => _TestingPageState();
}

class _TestingPageState extends ConsumerState<TestingPage> {
  final _sim = TextEditingController();
  final _keyword = TextEditingController();
  String _category = defaultCategories.first.id;
  bool _scan = false;
  bool _seeding = false;
  bool _pinging = false;

  @override
  void dispose() {
    _sim.dispose();
    _keyword.dispose();
    super.dispose();
  }

  Future<void> _addKeyword() async {
    final added = await ref.read(keywordRulesProvider.notifier).add(_category, _keyword.text);
    if (!mounted) return;
    if (added) {
      _keyword.clear();
    } else {
      adminToast(context, 'Enter a keyword that is not already listed.');
    }
  }

  Future<void> _seed() async {
    final user = ref.read(authStateProvider).user;
    if (user == null) return;
    setState(() => _seeding = true);
    try {
      final r = await ref
          .read(backupServiceProvider)
          .restore(buildDemoBackupJson(ref.read(nowProvider)()), userId: user.id, userName: user.displayName ?? 'Me');
      if (mounted) {
        adminToast(context, r.ok ? 'Added the demo trip "Goa Weekend (Demo)".' : (r.error ?? 'Could not add it.'));
      }
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    } finally {
      if (mounted) setState(() => _seeding = false);
    }
  }

  Future<void> _ping(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null || !(uri.isScheme('https') || uri.isScheme('http')) || uri.host.isEmpty) {
      adminToast(context, 'The saved webhook is not a valid web address.');
      return;
    }
    setState(() => _pinging = true);
    try {
      final status = await ref.read(webhookPingProvider)(
        uri,
        '[Trip Tracker Ops Deck] Test ping at ${ref.read(nowProvider)().toUtc().toIso8601String()}',
      );
      if (mounted) {
        adminToast(context, status < 300 ? 'Webhook answered $status.' : 'Webhook refused the ping ($status).');
      }
    } catch (e) {
      if (mounted) adminToast(context, 'Could not reach the webhook. $e');
    } finally {
      if (mounted) setState(() => _pinging = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final rules = ref.watch(keywordRulesProvider);
    final categories = applyKeywordRules(defaultCategories, rules);
    final title = _sim.text.trim();
    final match = title.isEmpty ? null : autoSuggestCategory(title, categories);
    final matched = defaultCategories.where((c) => c.id == match).firstOrNull;
    final webhook = ref.watch(adminConfigProvider).value?.text('ops_webhook_url') ?? '';
    final hint = TextStyle(color: t.textSecondary, height: 1.35);
    return ListView(
      key: const Key('testing-list'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 60),
      children: [
        const AdminSectionLabel('Tagging simulator'),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                key: const Key('test-sim'),
                controller: _sim,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(labelText: 'Expense title', isDense: true),
              ),
              if (title.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(
                  matched == null ? 'No rule matched.' : '${matched.icon} ${matched.name}',
                  key: const Key('test-sim-result'),
                  style: TextStyle(fontWeight: FontWeight.w700, color: t.textPrimary),
                ),
              ],
            ],
          ),
        ),
        const AdminSectionLabel('Extra keywords'),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Added on top of the built-in rules. Saved on this phone only.', style: hint),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 4,
                children: [
                  for (final c in defaultCategories)
                    ChoiceChip(
                      key: Key('test-cat-${c.id}'),
                      label: Text('${c.icon} ${c.name}'),
                      selected: _category == c.id,
                      onSelected: (_) => setState(() => _category = c.id),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  for (final k in rules[_category] ?? const <String>[])
                    InputChip(
                      label: Text(k),
                      onDeleted: () => ref.read(keywordRulesProvider.notifier).remove(_category, k),
                    ),
                ],
              ),
              TextField(
                key: const Key('test-keyword'),
                controller: _keyword,
                onSubmitted: (_) => _addKeyword(),
                decoration: const InputDecoration(labelText: 'New keyword', isDense: true),
              ),
              const SizedBox(height: 8),
              AppButton(
                key: const Key('test-keyword-add'),
                label: 'Add keyword',
                variant: AppButtonVariant.secondary,
                onPressed: _addKeyword,
              ),
              if (rules.isNotEmpty)
                TextButton(
                  key: const Key('test-keyword-reset'),
                  onPressed: () => ref.read(keywordRulesProvider.notifier).reset(),
                  child: const Text('Remove all extra keywords'),
                ),
            ],
          ),
        ),
        const AdminSectionLabel('Financial integrity scanner'),
        AppCard(
          child: _scan
              ? const _IntegrityResult()
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('Checks every expense for split totals and categories. Changes nothing.', style: hint),
                    const SizedBox(height: 8),
                    AppButton(
                      key: const Key('test-scan'),
                      label: 'Scan all expenses',
                      icon: Icons.policy_outlined,
                      variant: AppButtonVariant.secondary,
                      onPressed: () => setState(() => _scan = true),
                    ),
                  ],
                ),
        ),
        const AdminSectionLabel('Demo data'),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Adds a sample trip to your own account.', style: hint),
              const SizedBox(height: 8),
              AppButton(
                key: const Key('test-demo'),
                label: 'Add demo trip',
                icon: Icons.science_outlined,
                variant: AppButtonVariant.secondary,
                isLoading: _seeding,
                onPressed: _seeding ? null : _seed,
              ),
            ],
          ),
        ),
        const AdminSectionLabel('Webhook test'),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                webhook.isEmpty
                    ? 'No webhook saved. Set one under Controls, Alerting.'
                    : 'Sends a test message to the saved webhook. Nothing forwards real alerts to it yet.',
                style: hint,
              ),
              const SizedBox(height: 8),
              AppButton(
                key: const Key('test-webhook'),
                label: 'Send test ping',
                icon: Icons.webhook_rounded,
                variant: AppButtonVariant.secondary,
                isLoading: _pinging,
                onPressed: webhook.isEmpty || _pinging ? null : () => _ping(webhook),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _IntegrityResult extends ConsumerWidget {
  const _IntegrityResult();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.tokens;
    final fleet = ref.watch(adminFleetProvider);
    final categories = ref.watch(adminCategoryIdsProvider);
    final error = fleet.error ?? categories.error;
    if (error != null) return Text('$error');
    final data = fleet.value;
    final ids = categories.value;
    if (data == null || ids == null) return const Center(child: CircularProgressIndicator());
    final issues = scanIntegrity(data.expenses, {...ids, for (final c in defaultCategories) c.id});
    final trips = {for (final x in data.trips) x.id: x.trip.name};
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          issues.isEmpty
              ? 'All ${data.expenses.length} expenses balance.'
              : '${issues.length} problem${issues.length == 1 ? '' : 's'} in ${data.expenses.length} expenses',
          key: const Key('test-scan-summary'),
          style: TextStyle(fontWeight: FontWeight.w800, color: issues.isEmpty ? t.colorSuccess : t.colorDanger),
        ),
        for (final i in issues.take(100))
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text('${trips[i.tripId] ?? 'Unknown trip'}: ${i.title}'),
            subtitle: Text(i.detail),
          ),
        if (issues.length > 100) Text('Showing the first 100.', style: TextStyle(color: t.textSecondary)),
      ],
    );
  }
}
