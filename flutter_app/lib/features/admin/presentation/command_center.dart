import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../domain/logic/currency.dart';
import '../../../domain/logic/default_categories.g.dart';
import '../../../domain/logic/flag_defaults.g.dart';
import '../../../domain/logic/ops_command.dart';
import '../../../domain/logic/ops_growth_metrics.dart';
import '../../../domain/models/admin.dart';
import '../../../domain/models/admin_fleet.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_surface.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';
import 'analytics_page.dart';
import 'audit_page.dart';
import 'flags_page.dart';
import 'more_page.dart';

enum CommandSection { money, health, activity }

/// The web Command Center panels, one Home tab at a time.
class CommandCenter extends ConsumerStatefulWidget {
  const CommandCenter({required this.section, super.key});

  final CommandSection section;

  @override
  ConsumerState<CommandCenter> createState() => _CommandCenterState();
}

class _CommandCenterState extends ConsumerState<CommandCenter> {
  String _timeframe = '30D';
  String _activity = 'all';
  int? _bar;
  List<ServiceCheck>? _checks;
  bool _pinging = false;

  Future<void> _ping() async {
    setState(() => _pinging = true);
    try {
      final r = await ref.read(adminRepositoryProvider).pingServices();
      if (mounted) setState(() => _checks = r);
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    } finally {
      if (mounted) setState(() => _pinging = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final fleet = ref.watch(adminFleetProvider);
    final data = fleet.value;
    final List<Widget> waiting = [
      if (fleet.hasError)
        Padding(padding: const EdgeInsets.only(top: 12), child: Text('${fleet.error}'))
      else
        const Padding(
          padding: EdgeInsets.all(16),
          child: Center(child: CircularProgressIndicator()),
        ),
    ];
    return Column(
      key: const Key('command-center'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: switch (widget.section) {
        CommandSection.money => data == null ? waiting : _money(context, data),
        CommandSection.health => [...data == null ? waiting : _loop(context, data), ..._health(context)],
        CommandSection.activity => _activityFeed(context),
      },
    );
  }

  Widget _tile(String label, String value, String sub) {
    final t = context.tokens;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: TextStyle(fontSize: 11.5, color: t.textSecondary)),
          const SizedBox(height: 2),
          FittedBox(
            child: Text(
              value,
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: t.textPrimary),
            ),
          ),
          Text(sub, style: TextStyle(fontSize: 11, color: t.textMuted)),
        ],
      ),
    );
  }

  List<Widget> _money(BuildContext context, FleetData data) {
    final t = context.tokens;
    final now = ref.read(adminNowProvider)();
    final m = commandMetrics(data, now: now);
    String money(double v) => formatAmount(v.roundToDouble(), m.currency);
    final buckets = spendBuckets(data, _timeframe, now: now);
    final peak = buckets.fold(0.0, (a, b) => b.value > a ? b.value : a);
    final total = buckets.fold(0.0, (a, b) => a + b.value);
    final picked = _bar != null && _bar! < buckets.length ? buckets[_bar!] : null;
    return [
      const AdminSectionLabel('Spend velocity'),
      AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              picked == null ? money(total) : money(picked.value),
              key: const Key('cc-velocity-total'),
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: t.textPrimary),
            ),
            Text(
              picked == null
                  ? 'Last ${_timeframe == 'YTD' ? 'months this year' : _timeframe}. Tap a bar for one period.'
                  : '${picked.label}: ${picked.count} expense${picked.count == 1 ? '' : 's'}',
              style: TextStyle(fontSize: 12, color: t.textSecondary),
            ),
            const SizedBox(height: 10),
            SizedBox(
              height: 90,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  for (final (i, b) in buckets.indexed)
                    Expanded(
                      child: Semantics(
                        button: true,
                        label: '${b.label}, ${money(b.value)}',
                        child: GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTap: () => setState(() => _bar = _bar == i ? null : i),
                          child: Container(
                            height: 90,
                            alignment: Alignment.bottomCenter,
                            padding: const EdgeInsets.symmetric(horizontal: 2),
                            child: Container(
                              height: peak == 0 ? 2 : 2 + 86 * b.value / peak,
                              decoration: BoxDecoration(
                                color: _bar == i ? t.primaryAccent : t.primaryAccent.withValues(alpha: 0.45),
                                borderRadius: BorderRadius.circular(3),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Row(
              children: [
                Text(buckets.first.label, style: TextStyle(fontSize: 10.5, color: t.textMuted)),
                const Spacer(),
                Text(buckets.last.label, style: TextStyle(fontSize: 10.5, color: t.textMuted)),
              ],
            ),
            const SizedBox(height: 8),
            Wrap(
              children: [
                for (final f in commandTimeframes)
                  AdminFilterChip(
                    key: Key('cc-range-$f'),
                    label: f,
                    selected: _timeframe == f,
                    onTap: () => setState(() {
                      _timeframe = f;
                      _bar = null;
                    }),
                  ),
              ],
            ),
          ],
        ),
      ),
      const AdminSectionLabel('Money'),
      Row(
        children: [
          Expanded(child: _tile('Total spend', money(m.spend), m.currency)),
          const SizedBox(width: 8),
          Expanded(child: _tile('Last 7 days', money(m.weekSpend), '${m.weekCount} expenses')),
        ],
      ),
      const SizedBox(height: 8),
      Row(
        children: [
          Expanded(child: _tile('Average ticket', money(m.avgTicket), 'per expense')),
          const SizedBox(width: 8),
          Expanded(
            child: _tile('Outstanding', money(m.outstanding), '${m.settledTrips} of ${m.liveTrips} trips settled'),
          ),
        ],
      ),
      if (m.topCategories.isNotEmpty) ...[
        const AdminSectionLabel('Expense categories'),
        AppCard(
          child: Column(
            children: [
              for (final c in m.topCategories)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(defaultCategories.where((x) => x.id == c.id).firstOrNull?.name ?? c.id)),
                          Text('${c.pct}%', style: const TextStyle(fontFamily: AppTypography.fontMono)),
                        ],
                      ),
                      const SizedBox(height: 3),
                      LinearProgressIndicator(value: c.pct / 100, minHeight: 4),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    ];
  }

  List<Widget> _loop(BuildContext context, FleetData data) {
    final t = context.tokens;
    final now = ref.read(adminNowProvider)();
    final loop = computeLoopHealth(data, now: now);
    final ghosts = computeGhostTrips(data, now: now).length;
    return [
      const AdminSectionLabel('Loop health'),
      AppCard(
        child: InkWell(
          key: const Key('cc-loop'),
          onTap: () => openAdminPage(context, 'Analytics', const AnalyticsPage()),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final s in loop.steps) Text('${s.label}: ${s.pct.round()}%'),
              if (ghosts > 0)
                Text(
                  '$ghosts ghost trip${ghosts == 1 ? '' : 's'} idle or ended unpaid',
                  style: TextStyle(color: t.textSecondary, fontSize: 12),
                ),
            ],
          ),
        ),
      ),
    ];
  }

  List<Widget> _health(BuildContext context) {
    final t = context.tokens;
    final overrides = ref.watch(adminFlagOverridesProvider).value ?? const <FlagOverride>[];
    final global = {
      for (final o in overrides)
        if (o.scope == 'global') o.flagKey: o.value,
    };
    bool on(String k) => global[k] ?? defaultFeatureFlags[k] ?? false;
    return [
      const AdminSectionLabel('Consumer packs'),
      AppCard(
        child: InkWell(
          key: const Key('cc-packs'),
          onTap: () => openAdminPage(context, 'Flags', const FlagsPage()),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final p in consumerPackInfo)
                Builder(
                  builder: (_) {
                    final keys = consumerPacks[p.id] ?? const <String>[];
                    final armed = keys.where(on).length;
                    return Text(
                      '${p.title}: ${armed == keys.length
                          ? 'on'
                          : armed == 0
                          ? 'off'
                          : '$armed/${keys.length} on'}',
                    );
                  },
                ),
            ],
          ),
        ),
      ),
      const AdminSectionLabel('Service health'),
      AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final c in _checks ?? const <ServiceCheck>[])
              Row(
                children: [
                  Icon(
                    c.ok ? Icons.check_circle_rounded : Icons.error_rounded,
                    size: 16,
                    color: c.ok ? t.colorSuccess : t.colorDanger,
                  ),
                  const SizedBox(width: 8),
                  Expanded(child: Text(c.name)),
                  Text(c.ok ? '${c.ms} ms' : 'DOWN'),
                ],
              ),
            TextButton(
              key: const Key('cc-ping'),
              onPressed: _pinging ? null : _ping,
              child: Text(_pinging ? 'Checking…' : 'Ping services'),
            ),
          ],
        ),
      ),
    ];
  }

  List<Widget> _activityFeed(BuildContext context) {
    final t = context.tokens;
    final logs = ref.watch(adminAuditProvider).value ?? const <AuditEntry>[];
    bool match(AuditEntry e) => switch (_activity) {
      'security' => ['auth', 'admin', 'wipe', 'purge', 'suspend'].any(e.action.contains),
      'trip' => e.action.contains('trip') || e.tripId != null,
      'user' => ['user', 'ban', 'broadcast'].any(e.action.contains),
      'flag' => e.action.contains('flag') || e.action.contains('config'),
      _ => true,
    };
    final shown = logs.where(match).take(5).toList();
    final today = DateTime.fromMillisecondsSinceEpoch(ref.read(adminNowProvider)());
    final days = DateTime(today.year, today.month + 1, 0).day;
    final offset = DateTime(today.year, today.month).weekday - 1; // Monday first
    final eventDays = {
      for (final e in logs)
        if (e.createdAt?.toLocal() case final d? when d.year == today.year && d.month == today.month) d.day,
    };
    return [
      const AdminSectionLabel('Recent activity'),
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            for (final f in const ['all', 'security', 'trip', 'user', 'flag'])
              AdminFilterChip(
                key: Key('cc-activity-$f'),
                label: f,
                selected: _activity == f,
                onTap: () => setState(() => _activity = f),
              ),
          ],
        ),
      ),
      if (shown.isEmpty)
        Padding(
          padding: const EdgeInsets.all(8),
          child: Text('No activity.', style: TextStyle(color: t.textSecondary)),
        ),
      for (final e in shown)
        ListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          title: Text(e.action.replaceAll('_', ' ')),
          subtitle: Text('${e.details['tripName'] ?? e.details['targetEmail'] ?? ''}'),
          trailing: Text(adminDate(e.createdAt), style: TextStyle(fontSize: 11, color: t.textMuted)),
        ),
      TextButton(
        key: const Key('cc-audit'),
        onPressed: () => openAdminPage(context, 'Audit log', const AuditPage()),
        child: const Text('See all in audit log'),
      ),
      const AdminSectionLabel('Calendar'),
      AppCard(
        child: GridView.count(
          key: const Key('cc-calendar'),
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisCount: 7,
          childAspectRatio: 1.3,
          children: [
            for (final d in const ['M', 'T', 'W', 'T', 'F', 'S', 'S'])
              Center(
                child: Text(d, style: TextStyle(fontSize: 11, color: t.textMuted)),
              ),
            for (var i = 0; i < offset; i++) const SizedBox.shrink(),
            for (var d = 1; d <= days; d++)
              Center(
                child: Container(
                  width: 24,
                  height: 24,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: eventDays.contains(d) ? t.primaryAccent.withValues(alpha: 0.25) : null,
                    border: d == today.day ? Border.all(color: t.primaryAccent) : null,
                  ),
                  child: Text('$d', style: const TextStyle(fontSize: 11.5)),
                ),
              ),
          ],
        ),
      ),
    ];
  }
}
