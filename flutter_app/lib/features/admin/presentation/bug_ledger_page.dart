import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/auth_state.dart';
import '../../../core/platform/share_service.dart';
import '../../../domain/logic/ops_bug_tools.dart';
import '../../../domain/models/admin.dart';
import '../../../shared/theme/app_colors.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';

/// The Bug Ledger: every bug filed from the web, Flutter and the CLI, as perforated "tickets".
class BugLedgerPage extends ConsumerStatefulWidget {
  const BugLedgerPage({super.key});

  @override
  ConsumerState<BugLedgerPage> createState() => _BugLedgerPageState();
}

class _BugLedgerPageState extends ConsumerState<BugLedgerPage> {
  String _query = '';
  String _status = 'active'; // active = open + in progress
  String _severity = '';
  String _category = '';
  String _sort = 'newest';
  String _view = 'list';
  String? _selectedId;

  /// Non-null while picking bugs for a bulk status change.
  Set<String>? _picked;

  Future<void> _refresh() async {
    ref.invalidate(adminBugsProvider);
    await ref.read(adminBugsProvider.future);
  }

  List<AdminBug> _filter(List<AdminBug> all) {
    final q = _query.trim().toLowerCase();
    return [
      for (final b in all)
        if ((_status == 'all' || (_status == 'active' ? b.isOpen : b.status == _status)) &&
            (_severity.isEmpty || b.severity == _severity) &&
            (_category.isEmpty || b.category == _category) &&
            (q.isEmpty || b.title.toLowerCase().contains(q) || b.id.toLowerCase().contains(q)))
          b,
    ];
  }

  @override
  Widget build(BuildContext context) {
    final bugs = ref.watch(adminBugsProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        key: const Key('bug-new'),
        onPressed: () => _newBug(context),
        icon: const Icon(Icons.add_rounded),
        label: const Text('New bug'),
      ),
      body: AdminAsync<List<AdminBug>>(
        value: bugs,
        onRefresh: _refresh,
        builder: (context, all) {
          final shown = sortBugs(_filter(all), _sort);
          final similar = similarBugCounts(all);
          final picked = _picked;
          final open = all.where((b) => b.isOpen).length;
          final high = all.where((b) => b.isOpen && (b.severity == 'high' || b.severity == 'critical')).length;
          final t = context.tokens;
          return ListView(
            key: const Key('bug-list'),
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(2, 0, 2, 10),
                child: Row(
                  children: [
                    Container(
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(color: t.colorDanger, shape: BoxShape.circle),
                    ),
                    const SizedBox(width: 7),
                    Text(
                      '$open OPEN',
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
                      '$high HIGH/CRIT · ${all.length} TOTAL',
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
              AdminSearchField(
                hint: 'Search ${all.length} bugs ($open open)',
                onChanged: (v) => setState(() => _query = v),
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final (k, label) in const [
                      ('active', 'Open'),
                      ('resolved', 'Resolved'),
                      ('wont_fix', "Won't fix"),
                      ('all', 'All'),
                    ])
                      AdminFilterChip(
                        key: Key('bug-status-$k'),
                        label: label,
                        selected: _status == k,
                        onTap: () => setState(() => _status = k),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    AdminFilterChip(
                      label: 'Any severity',
                      selected: _severity.isEmpty,
                      onTap: () => setState(() => _severity = ''),
                    ),
                    for (final s in adminBugSeverities)
                      AdminFilterChip(
                        key: Key('bug-sev-$s'),
                        label: s,
                        selected: _severity == s,
                        onTap: () => setState(() => _severity = _severity == s ? '' : s),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  AdminFilterChip(
                    key: const Key('bug-view-list'),
                    label: 'List',
                    selected: _view == 'list',
                    onTap: () => setState(() => _view = 'list'),
                  ),
                  AdminFilterChip(
                    key: const Key('bug-view-board'),
                    label: 'Board',
                    selected: _view == 'board',
                    onTap: () => setState(() {
                      _view = 'board';
                      _status = 'all';
                    }),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 4,
                runSpacing: 4,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  _menu(const Key('bug-category'), _category.isEmpty ? 'All categories' : _category, {
                    '': 'All categories',
                    for (final c in adminBugCategories) c: c,
                  }, (v) => setState(() => _category = v)),
                  _menu(const Key('bug-sort'), 'Sort: $_sort', {
                    for (final m in bugSortModes) m: m,
                  }, (v) => setState(() => _sort = v)),
                  if (picked != null)
                    TextButton(
                      key: const Key('bug-select-all'),
                      onPressed: () => setState(() => _picked = toggleAll(picked, shown.map((b) => b.id))),
                      child: const Text('All'),
                    ),
                  TextButton(
                    key: const Key('bug-select'),
                    onPressed: () => setState(() {
                      _picked = picked == null ? <String>{} : null;
                      _view = 'list';
                    }),
                    child: Text(picked == null ? 'Select' : 'Cancel'),
                  ),
                  IconButton(
                    key: const Key('bug-export'),
                    tooltip: 'Export bug ledger (JSON)',
                    icon: const Icon(Icons.download_rounded),
                    onPressed: _export,
                  ),
                ],
              ),
              if (picked != null)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Wrap(
                    spacing: 8,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text('${picked.length} selected', style: TextStyle(color: t.textSecondary)),
                      TextButton(
                        key: const Key('bug-bulk-in_progress'),
                        onPressed: picked.isEmpty ? null : () => _bulk('in_progress'),
                        child: const Text('Mark in progress'),
                      ),
                      TextButton(
                        key: const Key('bug-bulk-resolved'),
                        onPressed: picked.isEmpty ? null : () => _bulk('resolved'),
                        child: const Text('Mark resolved'),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 12),
              if (shown.isEmpty)
                const EmptyState(
                  icon: Icons.check_circle_outline,
                  title: 'No bugs here',
                  subtitle: 'Nothing matches these filters.',
                )
              else if (_view == 'board')
                _BugBoard(
                  bugs: shown,
                  onOpen: (b) {
                    setState(() => _selectedId = b.id);
                    _open(context, b);
                  },
                )
              else
                for (final b in shown)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: BugTicket(
                      key: Key('bug-${b.id}'),
                      bug: b,
                      similar: similar[b.fingerprint] ?? 1,
                      picked: picked?.contains(b.id),
                      onTap: () {
                        if (picked != null) {
                          setState(() => picked.contains(b.id) ? picked.remove(b.id) : picked.add(b.id));
                          return;
                        }
                        setState(() => _selectedId = b.id);
                        _open(context, b);
                      },
                    ),
                  ),
              if (_selectedId != null)
                for (final b in shown)
                  if (b.id == _selectedId)
                    _BugInspector(
                      bug: b,
                      onOpen: () => _open(context, b),
                      onStart: () => _setStatus(b, 'in_progress'),
                      onFix: () => _open(context, b),
                    ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _setStatus(AdminBug bug, String status) async {
    final who = ref.read(authStateProvider).user?.email ?? 'superadmin';
    try {
      await ref.read(adminRepositoryProvider).updateBug(bug.id, status: status, resolvedBy: who);
      ref.invalidate(adminBugsProvider);
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  Future<void> _open(BuildContext context, AdminBug bug) async {
    final changed = await AppSheet.show<bool>(
      context: context,
      title: bug.id,
      builder: (_) => BugDetailSheet(
        bug: bug,
        similar: similarBugCounts(ref.read(adminBugsProvider).value ?? const [])[bug.fingerprint] ?? 1,
      ),
    );
    if (changed == true) ref.invalidate(adminBugsProvider);
  }

  Widget _menu(Key key, String label, Map<String, String> options, ValueChanged<String> onPick) =>
      PopupMenuButton<String>(
        key: key,
        onSelected: onPick,
        itemBuilder: (_) => [for (final e in options.entries) PopupMenuItem(value: e.key, child: Text(e.value))],
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [Text(label), const Icon(Icons.arrow_drop_down_rounded)],
          ),
        ),
      );

  Future<void> _bulk(String status) async {
    final ids = [...?_picked];
    if (status == 'resolved') {
      final ok = await ConfirmDialog.show(
        context: context,
        title: 'Resolve ${ids.length} case${ids.length == 1 ? '' : 's'}?',
        message: 'Each one is marked resolved with the note "Resolved via bulk action".',
        confirmLabel: 'Resolve',
      );
      if (!ok || !mounted) return;
    }
    final who = ref.read(authStateProvider).user?.email ?? 'superadmin';
    var done = 0;
    try {
      for (final id in ids) {
        await ref
            .read(adminRepositoryProvider)
            .updateBug(
              id,
              status: status,
              resolutionNote: status == 'resolved' ? 'Resolved via bulk action' : null,
              resolvedBy: who,
            );
        done++;
      }
      if (mounted) adminToast(context, 'Updated $done case${done == 1 ? '' : 's'}');
    } catch (e) {
      if (mounted) adminToast(context, 'Updated $done of ${ids.length}. $e');
    }
    if (!mounted) return;
    setState(() => _picked = null);
    ref.invalidate(adminBugsProvider);
  }

  Future<void> _export() async {
    try {
      final rows = await ref.read(adminRepositoryProvider).exportBugs();
      await ref
          .read(shareServiceProvider)
          .shareFile(
            utf8.encode(const JsonEncoder.withIndent('  ').convert(rows)),
            fileName: 'trip-tracker-bugs.json',
            mimeType: 'application/json',
          );
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    }
  }

  Future<void> _newBug(BuildContext context) async {
    final id = await AppSheet.show<String>(context: context, title: 'New bug', builder: (_) => const _NewBugSheet());
    if (id != null) {
      ref.invalidate(adminBugsProvider);
      if (context.mounted) adminToast(context, id.isEmpty ? 'Bug filed' : '$id filed');
    }
  }
}

class _BugBoard extends StatelessWidget {
  const _BugBoard({required this.bugs, required this.onOpen});

  final List<AdminBug> bugs;
  final ValueChanged<AdminBug> onOpen;

  @override
  Widget build(BuildContext context) {
    Widget column(String title, bool Function(AdminBug) match) {
      final items = [
        for (final b in bugs)
          if (match(b)) b,
      ];
      return Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('$title · ${items.length}', style: TextStyle(fontSize: 12, color: context.tokens.textMuted)),
            const SizedBox(height: 8),
            for (final b in items)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: BugTicket(key: Key('bug-${b.id}'), bug: b, onTap: () => onOpen(b)),
              ),
          ],
        ),
      );
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        column('Open', (b) => b.status == 'open'),
        const SizedBox(width: 8),
        column('Doing', (b) => b.status == 'in_progress'),
        const SizedBox(width: 8),
        column('Done', (b) => b.status == 'resolved' || b.status == 'wont_fix'),
      ],
    );
  }
}

class _BugInspector extends StatelessWidget {
  const _BugInspector({required this.bug, required this.onOpen, required this.onStart, required this.onFix});

  final AdminBug bug;
  final VoidCallback onOpen;
  final VoidCallback onStart;
  final VoidCallback onFix;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Container(
      key: const Key('bug-inspector'),
      margin: const EdgeInsets.only(top: 8, bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: t.bgSurface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: t.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Selected', style: TextStyle(fontSize: 11, color: t.textMuted)),
          Text(
            '${bug.id} · ${bug.title}',
            style: TextStyle(fontWeight: FontWeight.w700, color: t.textPrimary),
          ),
          Text('${bug.status} · ${bug.severity}', style: TextStyle(fontSize: 12, color: t.textSecondary)),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: AppButton(label: 'Start', variant: AppButtonVariant.secondary, onPressed: onStart),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: AppButton(label: 'Fix', variant: AppButtonVariant.secondary, onPressed: onFix),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: AppButton(label: 'Open', onPressed: onOpen),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// One bug as an Executive Paper ticket-stub: hairline white card, mono ID, severity dot, dashed footer.
class BugTicket extends StatelessWidget {
  const BugTicket({required this.bug, required this.onTap, this.similar = 1, this.picked, super.key});

  final AdminBug bug;
  final VoidCallback onTap;

  /// Reports sharing this bug's fingerprint.
  final int similar;

  /// Null outside bulk-select mode.
  final bool? picked;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final sev = adminSeverityColor(t, bug.severity);
    final platform = '${bug.environment['platform'] ?? bug.environment['client'] ?? ''}'.toUpperCase();
    return Material(
      color: t.bgSurface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: t.borderColor),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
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
                          picked! ? Icons.check_box_rounded : Icons.check_box_outline_blank_rounded,
                          size: 18,
                          color: picked! ? t.primaryAccent : t.textMuted,
                        ),
                        const SizedBox(width: 8),
                      ],
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(color: sev, shape: BoxShape.circle),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        bug.id,
                        style: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: t.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (platform.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1.5),
                          decoration: BoxDecoration(
                            color: t.bgSurfaceHover,
                            borderRadius: BorderRadius.circular(4),
                            border: Border.all(color: t.borderColor),
                          ),
                          child: Text(
                            platform,
                            style: TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontSize: 9.5,
                              fontWeight: FontWeight.w700,
                              color: t.textSecondary,
                            ),
                          ),
                        ),
                      const Spacer(),
                      Text(
                        adminDate(bug.createdAt),
                        style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 10.5, color: t.textMuted),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    bug.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: t.textPrimary, height: 1.25),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    similar > 1 ? '${bug.category} · $similar similar' : bug.category,
                    style: TextStyle(fontSize: 12, color: t.textMuted),
                  ),
                ],
              ),
            ),
            LayoutBuilder(
              builder: (_, c) {
                final count = (c.maxWidth / 8).floor();
                return Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: List.generate(count, (_) => Container(width: 4, height: 1, color: t.borderColor)),
                );
              },
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 8, 12, 9),
              child: Row(
                children: [
                  AdminPill(bug.severity.toUpperCase(), color: sev),
                  const SizedBox(width: 6),
                  AdminPill(bug.status.replaceAll('_', ' ').toUpperCase(), color: adminStatusColor(t, bug.status)),
                  const Spacer(),
                  if (bug.assignee != null && bug.assignee!.isNotEmpty) ...[
                    Flexible(
                      child: Text(
                        bug.assignee!,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 11.5, color: t.textSecondary),
                      ),
                    ),
                    const SizedBox(width: 4),
                  ],
                  Text(
                    'Inspect',
                    style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: t.textSecondary),
                  ),
                  Icon(Icons.chevron_right_rounded, size: 16, color: t.textMuted),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Full bug (fetched on open, since the list leaves out repro steps and diagnostics) with triage actions.
class BugDetailSheet extends ConsumerStatefulWidget {
  const BugDetailSheet({required this.bug, this.similar = 1, super.key});

  final AdminBug bug;
  final int similar;

  @override
  ConsumerState<BugDetailSheet> createState() => _BugDetailSheetState();
}

class _BugDetailSheetState extends ConsumerState<BugDetailSheet> {
  late AdminBug _bug = widget.bug;
  late String _status = widget.bug.status;
  late String _severity = widget.bug.severity;
  late final _note = TextEditingController(text: widget.bug.resolutionNote ?? '');
  late final _assignee = TextEditingController(text: widget.bug.assignee ?? '');
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    ref
        .read(adminRepositoryProvider)
        .bug(widget.bug.id)
        .then((full) {
          if (full != null && mounted) setState(() => _bug = full);
        })
        .catchError((Object _) {}); // the list row already has the essentials
  }

  @override
  void dispose() {
    _note.dispose();
    _assignee.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Delete ${_bug.id}?',
      message: 'This removes the case from the ledger for good.',
      confirmLabel: 'Delete',
      isDestructive: true,
    );
    if (!ok) return;
    try {
      await ref.read(adminRepositoryProvider).deleteBug(_bug.id);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _copy(String text, String done) async {
    await ref.read(shareServiceProvider).copy(text);
    if (mounted) adminToast(context, done);
  }

  String _when(DateTime? d) {
    if (d == null) return '';
    final l = d.toLocal();
    return '${adminDate(d)} ${l.hour.toString().padLeft(2, '0')}:${l.minute.toString().padLeft(2, '0')}';
  }

  /// `diagnostics.screenshot` is a data URL from the web reporter, or a plain link.
  Widget _screenshot(String source) {
    Widget broken(BuildContext _, Object _, StackTrace? _) => const Text('Screenshot could not be shown.');
    if (source.startsWith('data:')) {
      try {
        return Image.memory(UriData.parse(source).contentAsBytes(), errorBuilder: broken);
      } catch (_) {
        return const Text('Screenshot could not be shown.');
      }
    }
    return Image.network(source, errorBuilder: broken);
  }

  Widget _mono(String text) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(color: AppColors.calmNight, borderRadius: BorderRadius.circular(12)),
    child: SelectableText(
      text,
      style: const TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11, height: 1.45, color: Color(0xFFDCEEE6)),
    ),
  );

  Future<void> _save() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final who = ref.read(authStateProvider).user?.email ?? 'superadmin';
      await ref
          .read(adminRepositoryProvider)
          .updateBug(
            _bug.id,
            status: _status == _bug.status ? null : _status,
            severity: _severity == _bug.severity ? null : _severity,
            assignee: _assignee.text.trim() == (_bug.assignee ?? '') ? null : _assignee.text.trim(),
            resolutionNote: _note.text.trim().isEmpty || _note.text.trim() == (_bug.resolutionNote ?? '')
                ? null
                : _note.text.trim(),
            resolvedBy: who,
          );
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

  Widget _block(String title, String body) => body.trim().isEmpty
      ? const SizedBox.shrink()
      : Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AdminSectionLabel(title),
              SelectableText(body, style: TextStyle(color: context.tokens.textPrimary, height: 1.35)),
            ],
          ),
        );

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final b = _bug;
    final envEntries = b.environment.entries.toList();
    final stack = '${b.diagnostics['stackTrace'] ?? ''}'.trim();
    final logs = bugConsoleLogs(b);
    final shot = '${b.diagnostics['screenshot'] ?? ''}'.trim();
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(16, 0, 16, 20 + MediaQuery.viewInsetsOf(context).bottom),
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
                    AdminPill(b.severity.toUpperCase(), color: adminSeverityColor(t, b.severity)),
                    const SizedBox(width: 6),
                    AdminPill(b.status.replaceAll('_', ' ').toUpperCase(), color: adminStatusColor(t, b.status)),
                    const Spacer(),
                    Text(
                      adminDate(b.createdAt),
                      style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11, color: t.textMuted),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  b.title,
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: t.textPrimary, height: 1.25),
                ),
                const SizedBox(height: 4),
                Text(
                  'Found by ${b.foundBy.isEmpty ? 'unknown' : b.foundBy} · ${b.category}',
                  style: TextStyle(color: t.textSecondary, fontSize: 12.5),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          // Status stepper
          Row(
            children: [
              for (var i = 0; i < 3; i++) ...[
                Expanded(
                  child: Container(
                    height: 3.5,
                    decoration: BoxDecoration(
                      color: switch (i) {
                        0 => t.primaryAccent,
                        1 => (_status == 'in_progress' || _status == 'resolved') ? t.primaryAccent : t.borderColor,
                        _ => _status == 'resolved' ? t.colorSuccess : t.borderColor,
                      },
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                ),
                if (i < 2) const SizedBox(width: 6),
              ],
            ],
          ),
          const SizedBox(height: 6),
          const AdminSectionLabel('Status'),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final s in adminBugStatuses)
                ChoiceChip(
                  key: Key('bug-set-$s'),
                  label: Text(s.replaceAll('_', ' ')),
                  selected: _status == s,
                  onSelected: (_) => setState(() => _status = s),
                ),
            ],
          ),
          const AdminSectionLabel('Severity'),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final s in adminBugSeverities)
                ChoiceChip(
                  key: Key('bug-setsev-$s'),
                  label: Text(s),
                  selected: _severity == s,
                  onSelected: (_) => setState(() => _severity = s),
                ),
            ],
          ),
          const SizedBox(height: 8),
          if (widget.similar > 1)
            Text('${widget.similar} reports share this fingerprint', style: TextStyle(color: t.colorWarning)),
          if ((b.githubSha ?? '').isNotEmpty) _block('Git SHA', b.githubSha!),
          _block('Description', b.description),
          _block('Repro steps', [for (final (i, s) in b.reproSteps.indexed) '${i + 1}. $s'].join('\n')),
          _block('Expected', b.expectedBehavior),
          _block('Actual', b.actualBehavior),
          if (envEntries.isNotEmpty) ...[
            const AdminSectionLabel('Environment'),
            for (final e in envEntries)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: SelectableText(
                  '${e.key}: ${e.value}',
                  style: TextStyle(fontFamily: AppTypography.fontMono, fontSize: 11.5, color: t.textPrimary),
                ),
              ),
          ],
          if (stack.isNotEmpty) ...[
            Row(
              children: [
                const Expanded(child: AdminSectionLabel('Stack trace')),
                TextButton.icon(
                  onPressed: () => _copy(stack, 'Stack trace copied'),
                  icon: const Icon(Icons.copy_rounded, size: 15),
                  label: const Text('Copy'),
                ),
              ],
            ),
            _mono(stack),
          ],
          if (logs.isNotEmpty) ...[const AdminSectionLabel('Console at time of report'), _mono(logs.join('\n'))],
          if (b.diagnostics['syncQueueLength'] != null)
            _block('Sync queue length', '${b.diagnostics['syncQueueLength']}'),
          _block('Active trip', '${b.diagnostics['activeTripId'] ?? ''}'),
          if (shot.isNotEmpty) ...[const AdminSectionLabel('Screenshot'), _screenshot(shot)],
          const AdminSectionLabel('History'),
          for (final line in [
            if (b.createdAt != null) 'Filed ${_when(b.createdAt)} by ${b.foundBy}',
            if (b.resolvedAt != null) 'Resolved ${_when(b.resolvedAt)} by ${b.resolvedBy ?? 'superadmin'}',
            for (final a in b.activity)
              '${a.action} ${_when(a.at)} by ${a.by}${(a.note ?? '').isEmpty ? '' : ' · ${a.note}'}',
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(line, style: TextStyle(fontSize: 12, color: t.textSecondary)),
            ),
          const SizedBox(height: 12),
          AppTextField(key: const Key('bug-assignee'), controller: _assignee, label: 'Assignee'),
          const SizedBox(height: 10),
          AppTextField(key: const Key('bug-note'), controller: _note, label: 'Resolution note', maxLines: 3),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(
                _error!,
                key: const Key('bug-error'),
                style: TextStyle(color: t.colorDanger),
              ),
            ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (_bug.status != 'resolved')
                OutlinedButton.icon(
                  key: const Key('bug-quick-resolved'),
                  onPressed: _busy
                      ? null
                      : () {
                          setState(() => _status = 'resolved');
                          _save();
                        },
                  icon: Icon(Icons.check_circle_outline_rounded, size: 16, color: t.colorSuccess),
                  label: const Text('Mark Fixed'),
                ),
              if (_bug.status != 'wont_fix')
                OutlinedButton.icon(
                  key: const Key('bug-quick-wont_fix'),
                  onPressed: _busy
                      ? null
                      : () {
                          setState(() => _status = 'wont_fix');
                          _save();
                        },
                  icon: Icon(Icons.do_not_disturb_on_outlined, size: 16, color: t.textSecondary),
                  label: const Text("Won't fix"),
                ),
              if (_bug.status == 'resolved' || _bug.status == 'wont_fix')
                OutlinedButton.icon(
                  key: const Key('bug-quick-open'),
                  onPressed: _busy
                      ? null
                      : () {
                          setState(() => _status = 'open');
                          _save();
                        },
                  icon: Icon(Icons.refresh_rounded, size: 16, color: t.primaryAccent),
                  label: const Text('Reopen'),
                ),
            ],
          ),
          const SizedBox(height: 10),
          AppButton(key: const Key('bug-save'), label: 'Save', isLoading: _busy, onPressed: _busy ? null : _save),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  key: const Key('bug-copy-prompt'),
                  onPressed: () => _copy(bugAiPrompt(_bug), 'Copied AI prompt for ${_bug.id}'),
                  icon: const Icon(Icons.smart_toy_outlined, size: 16),
                  label: const Text('Copy AI prompt'),
                ),
              ),
              const SizedBox(width: 8),
              TextButton.icon(
                key: const Key('bug-delete'),
                onPressed: _busy ? null : _delete,
                icon: Icon(Icons.delete_outline_rounded, size: 16, color: t.colorDanger),
                label: Text('Delete', style: TextStyle(color: t.colorDanger)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _NewBugSheet extends ConsumerStatefulWidget {
  const _NewBugSheet();

  @override
  ConsumerState<_NewBugSheet> createState() => _NewBugSheetState();
}

class _NewBugSheetState extends ConsumerState<_NewBugSheet> {
  final _title = TextEditingController();
  final _desc = TextEditingController();
  String _severity = 'medium';
  String _category = 'general';
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _desc.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_title.text.trim().isEmpty) {
      setState(() => _error = 'Give the bug a title.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final id = await ref
          .read(adminRepositoryProvider)
          .createBug(
            title: _title.text.trim(),
            description: _desc.text.trim(),
            severity: _severity,
            category: _category,
            environment: const {'platform': 'android', 'client': 'flutter', 'isOnline': true},
          );
      if (mounted) Navigator.of(context).pop(id);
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
        AppTextField(key: const Key('newbug-title'), controller: _title, label: 'Title'),
        const SizedBox(height: 10),
        AppTextField(key: const Key('newbug-desc'), controller: _desc, label: 'Description', maxLines: 3),
        const AdminSectionLabel('Severity'),
        Wrap(
          spacing: 8,
          children: [
            for (final s in adminBugSeverities)
              ChoiceChip(label: Text(s), selected: _severity == s, onSelected: (_) => setState(() => _severity = s)),
          ],
        ),
        const AdminSectionLabel('Category'),
        Wrap(
          spacing: 8,
          runSpacing: 4,
          children: [
            for (final c in adminBugCategories)
              ChoiceChip(label: Text(c), selected: _category == c, onSelected: (_) => setState(() => _category = c)),
          ],
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              _error!,
              key: const Key('newbug-error'),
              style: TextStyle(color: context.tokens.colorDanger),
            ),
          ),
        const SizedBox(height: 14),
        AppButton(
          key: const Key('newbug-submit'),
          label: 'File bug',
          isLoading: _busy,
          onPressed: _busy ? null : _submit,
        ),
      ],
    ),
  );
}
