import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../../app/auth_state.dart';
import '../../../core/clock.dart';
import '../../../core/platform/share_service.dart';
import '../../../domain/logic/csv_export.dart' show summarizeBackup;
import '../../../domain/logic/ops_exports.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_surface.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../expenses/presentation/trip_tools_sheet.dart' show textFilePickerProvider;
import '../../settings/presentation/settings_screen.dart' show backupServiceProvider;
import '../application/admin_providers.dart';
import 'admin_widgets.dart';
import 'cover_gallery_page.dart';
import 'more_page.dart';

/// Tools: backup and restore, fleet CSV, login covers, storage estimate and the danger zone.
class ToolsData extends ConsumerStatefulWidget {
  const ToolsData({super.key});

  @override
  ConsumerState<ToolsData> createState() => _ToolsDataState();
}

class _ToolsDataState extends ConsumerState<ToolsData> {
  final _confirm = TextEditingController();
  bool _busy = false;
  bool _storage = false;

  @override
  void dispose() {
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _guard(Future<String?> Function() action) async {
    setState(() => _busy = true);
    try {
      final message = await action();
      if (mounted && message != null) adminToast(context, message);
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _share(String text, String fileName, String mime) =>
      ref.read(shareServiceProvider).shareFile(utf8.encode(text), fileName: fileName, mimeType: mime);

  String get _day => ref.read(nowProvider)().toIso8601String().substring(0, 10);

  Future<String?> _backup() async {
    final json = await ref.read(backupServiceProvider).exportJson(now: ref.read(nowProvider)());
    await _share(json, 'triptracker-backup-$_day.json', 'application/json');
    return 'Backup ready to save or share.';
  }

  Future<String?> _restore() async {
    final text = await ref.read(textFilePickerProvider)(extensions: const ['json', 'triptracker']);
    if (text == null) return null;
    final summary = summarizeBackup(text);
    if (!summary.valid) return summary.error ?? 'That file is not a valid backup.';
    if (!mounted) return null;
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Restore backup?',
      message:
          'This adds ${summary.tripCount} trip(s) and ${summary.expenseCount} expense(s) as new trips on your '
          'account. Importing the same file twice creates duplicates.',
      confirmLabel: 'Restore',
    );
    final user = ref.read(authStateProvider).user;
    if (!ok || user == null) return null;
    final r = await ref.read(backupServiceProvider).restore(text, userId: user.id, userName: user.displayName ?? 'Me');
    return r.ok ? 'Restored ${r.trips} trip(s) and ${r.expenses} expense(s).' : (r.error ?? 'Restore failed.');
  }

  Future<String?> _fleetCsv() async {
    final data = await ref.read(adminFleetProvider.future);
    await _share(fleetSummaryCsv(data), 'trip-tracker-fleet-summary-$_day.csv', 'text/csv');
    return null;
  }

  Future<String?> _wipe() async {
    final n = await ref.read(adminRepositoryProvider).deleteOwnTrips();
    _confirm.clear();
    ref.invalidate(adminTripsProvider);
    ref.invalidate(adminFleetProvider);
    return 'Deleted $n of your trips from the cloud.';
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final hint = TextStyle(color: t.textSecondary, height: 1.35);
    Widget button(String key, String label, IconData icon, Future<String?> Function() action) => Padding(
      padding: const EdgeInsets.only(top: 8),
      child: AppButton(
        key: Key(key),
        label: label,
        icon: icon,
        variant: AppButtonVariant.secondary,
        onPressed: _busy ? null : () => _guard(action),
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const AdminSectionLabel('Backup and export'),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Backup and restore cover the trips on this account. The CSV covers every trip.', style: hint),
              button('tools-backup', 'Download JSON backup', Icons.download_rounded, _backup),
              button('tools-restore', 'Restore JSON backup', Icons.upload_rounded, _restore),
              button('tools-fleet-csv', 'Export fleet summary (CSV)', Icons.table_chart_outlined, _fleetCsv),
            ],
          ),
        ),
        const AdminSectionLabel('Visuals and branding'),
        AppCard(
          child: AppButton(
            key: const Key('tools-covers'),
            label: 'Login page cover gallery',
            icon: Icons.photo_library_outlined,
            variant: AppButtonVariant.secondary,
            onPressed: () => openAdminPage(context, 'Cover gallery', const CoverGalleryPage()),
          ),
        ),
        const AdminSectionLabel('Storage estimate'),
        AppCard(
          child: _storage
              ? const _StorageEstimate()
              : AppButton(
                  key: const Key('tools-storage'),
                  label: 'Estimate storage use',
                  icon: Icons.storage_rounded,
                  variant: AppButtonVariant.secondary,
                  onPressed: () => setState(() => _storage = true),
                ),
        ),
        const AdminSectionLabel('Danger zone'),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Permanently deletes every trip owned by your superadmin account, in the cloud, for all of their '
                'members. Other people\'s trips are not touched. It cannot be undone. Type WIPE to enable.',
                style: hint,
              ),
              TextField(
                key: const Key('tools-wipe-text'),
                controller: _confirm,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(labelText: 'Type WIPE to confirm', isDense: true),
              ),
              const SizedBox(height: 8),
              AppButton(
                key: const Key('tools-wipe'),
                label: 'Delete my trips',
                icon: Icons.delete_forever_rounded,
                variant: AppButtonVariant.secondary,
                onPressed: _busy || _confirm.text.trim() != 'WIPE' ? null : () => _guard(_wipe),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// The web card's per-item sizes. Counts are real; the megabytes are not measured.
class _StorageEstimate extends ConsumerWidget {
  const _StorageEstimate();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fleet = ref.watch(adminFleetProvider);
    final data = fleet.value;
    if (fleet.hasError) return Text('${fleet.error}');
    if (data == null) return const Center(child: CircularProgressIndicator());
    final receipts = data.expenses.where((e) => (e.receiptPath ?? e.receiptImage ?? '').isNotEmpty).length;
    final members = data.members.values.map((m) => m.linkedUserId ?? m.id).toSet().length;
    final trips = data.trips.length;
    final rows = [
      ('Receipt photos', receipts, receipts * 0.42),
      ('Traveler avatars', members, members * 0.08),
      ('Trip covers and maps', trips, trips * 0.12),
    ];
    return Column(
      key: const Key('tools-storage-result'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'About ${rows.fold(0.0, (a, r) => a + r.$3).toStringAsFixed(1)} MB',
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
        ),
        for (final (label, count, mb) in rows) Text('$label: $count (~${mb.toStringAsFixed(1)} MB)'),
        Text(
          'Estimated from item counts, not measured from storage.',
          style: TextStyle(fontSize: 12, color: context.tokens.textSecondary),
        ),
      ],
    );
  }
}

/// Picks a gallery photo as a data URL, the form the web stores uploaded covers in.
final coverPickerProvider = Provider<Future<String?> Function()>(
  (ref) => () async {
    final file = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1280, imageQuality: 70);
    if (file == null) return null;
    return 'data:image/jpeg;base64,${base64Encode(await file.readAsBytes())}';
  },
);
