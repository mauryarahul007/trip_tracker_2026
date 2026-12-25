import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../domain/models/admin.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_button.dart';
import '../application/admin_providers.dart';
import 'admin_widgets.dart';
import 'tools_data.dart' show coverPickerProvider;

String _unsplash(String id) => 'https://images.unsplash.com/photo-$id?q=80&w=1000&auto=format&fit=crop';

/// Same presets as the web Tools page.
final coverPresets = <({String title, String url})>[
  (title: 'Tropical Paradise', url: _unsplash('1507525428034-b723cf961d3e')),
  (title: 'Swiss Alps Summit', url: _unsplash('1464822759023-fed622ff2c3b')),
  (title: 'Kyoto Bamboo Forest', url: _unsplash('1493976040374-85c8e12f0c0e')),
  (title: 'Amalfi Coastline', url: _unsplash('1533105079780-92b9be482077')),
  (title: 'Nordic Aurora Fjords', url: _unsplash('1517411032315-54ef2cb783bb')),
  (title: 'Tokyo Metropolis', url: _unsplash('1503899036084-c55cdd92da26')),
];

/// Chooses the rotating photos behind the web login screen (`landing_backdrop_urls`).
class CoverGalleryPage extends ConsumerStatefulWidget {
  const CoverGalleryPage({super.key});

  @override
  ConsumerState<CoverGalleryPage> createState() => _CoverGalleryPageState();
}

class _CoverGalleryPageState extends ConsumerState<CoverGalleryPage> {
  /// Null until the saved selection has been copied in.
  List<String>? _selected;
  final _url = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _url.dispose();
    super.dispose();
  }

  List<String> _saved(AdminConfig c) {
    final many = c.values['landing_backdrop_urls'];
    if (many is List && many.isNotEmpty) return [for (final u in many) '$u'];
    final one = c.text('landing_backdrop_url');
    return [one.isEmpty ? coverPresets.first.url : one];
  }

  void _toggle(String url) => setState(() {
    final list = _selected!;
    if (!list.contains(url)) {
      list.add(url);
    } else if (list.length > 1) {
      list.remove(url);
    }
  });

  void _add(String url) {
    if (!_selected!.contains(url)) setState(() => _selected!.add(url));
  }

  Future<void> _write(List<String>? urls) async {
    setState(() => _busy = true);
    try {
      final repo = ref.read(adminRepositoryProvider);
      await repo.setAppConfig('landing_backdrop_urls', urls);
      // Older clients read the single-photo key.
      await repo.setAppConfig('landing_backdrop_url', urls?.first);
      ref.invalidate(adminConfigProvider);
      if (mounted) {
        setState(() => _selected = urls ?? [coverPresets.first.url]);
        adminToast(context, urls == null ? 'Reset to the default photo' : 'Saved ${urls.length} photo(s)');
      }
    } catch (e) {
      if (mounted) adminToast(context, '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return AdminAsync<AdminConfig>(
      value: ref.watch(adminConfigProvider),
      onRefresh: () async => ref.invalidate(adminConfigProvider),
      builder: (context, config) {
        final selected = _selected ??= _saved(config);
        final custom = [
          for (final u in selected)
            if (!coverPresets.any((p) => p.url == u)) u,
        ];
        return ListView(
          key: const Key('cover-list'),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 60),
          children: [
            Text(
              'These rotate behind the web login screen. At least one stays selected.',
              style: TextStyle(color: t.textSecondary),
            ),
            for (final (i, p) in coverPresets.indexed)
              CheckboxListTile(
                key: Key('cover-preset-$i'),
                contentPadding: EdgeInsets.zero,
                value: selected.contains(p.url),
                title: Text(p.title),
                onChanged: (_) => _toggle(p.url),
              ),
            for (final (i, u) in custom.indexed)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(u.startsWith('data:') ? 'Uploaded photo ${i + 1}' : u, maxLines: 1),
                trailing: IconButton(
                  tooltip: 'Remove photo',
                  icon: const Icon(Icons.delete_outline_rounded),
                  onPressed: selected.length > 1 ? () => _toggle(u) : null,
                ),
              ),
            TextField(
              key: const Key('cover-url'),
              controller: _url,
              decoration: InputDecoration(
                labelText: 'Add a photo by https link',
                isDense: true,
                suffixIcon: IconButton(
                  key: const Key('cover-url-add'),
                  tooltip: 'Add link',
                  icon: const Icon(Icons.add_rounded),
                  onPressed: () {
                    final u = _url.text.trim();
                    if (Uri.tryParse(u)?.isScheme('https') != true) {
                      adminToast(context, 'Enter a full https link.');
                      return;
                    }
                    _add(u);
                    _url.clear();
                  },
                ),
              ),
            ),
            const SizedBox(height: 8),
            AppButton(
              key: const Key('cover-upload'),
              label: 'Upload from phone',
              variant: AppButtonVariant.secondary,
              onPressed: () async {
                try {
                  final data = await ref.read(coverPickerProvider)();
                  if (data != null && mounted) _add(data);
                } catch (e) {
                  if (context.mounted) adminToast(context, '$e');
                }
              },
            ),
            const SizedBox(height: 8),
            AppButton(
              key: const Key('cover-save'),
              label: 'Save',
              isLoading: _busy,
              onPressed: () => _write([...selected]),
            ),
            TextButton(
              key: const Key('cover-reset'),
              onPressed: _busy ? null : () => _write(null),
              child: const Text('Reset to default'),
            ),
          ],
        );
      },
    );
  }
}
