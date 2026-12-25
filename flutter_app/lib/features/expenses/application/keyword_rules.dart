import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/storage/prefs.dart';
import '../../../domain/models/category.dart';

const _key = 'ops_keyword_rules';

/// Extra auto-tagging keywords per category id, edited in the Superadmin Ops Deck. Stored on this device
/// only, like the web portal's rules, which never leave that browser.
final keywordRulesProvider = NotifierProvider<KeywordRules, Map<String, List<String>>>(KeywordRules.new);

class KeywordRules extends Notifier<Map<String, List<String>>> {
  @override
  Map<String, List<String>> build() {
    final raw = ref.watch(sharedPreferencesProvider).getString(_key);
    if (raw == null) return const {};
    try {
      return {
        for (final e in (jsonDecode(raw) as Map<String, dynamic>).entries)
          e.key: [for (final k in e.value as List<dynamic>) '$k'],
      };
    } catch (_) {
      return const {};
    }
  }

  Future<void> _write(Map<String, List<String>> next) async {
    state = next;
    await ref.read(sharedPreferencesProvider).setString(_key, jsonEncode(next));
  }

  /// False when the keyword is blank or already there.
  Future<bool> add(String categoryId, String keyword) async {
    final k = keyword.trim().toLowerCase();
    final current = state[categoryId] ?? const [];
    if (k.isEmpty || current.contains(k)) return false;
    await _write({
      ...state,
      categoryId: [...current, k],
    });
    return true;
  }

  Future<void> remove(String categoryId, String keyword) => _write({
    ...state,
    categoryId: [
      for (final k in state[categoryId] ?? const <String>[])
        if (k != keyword) k,
    ],
  });

  Future<void> reset() => _write(const {});
}

/// [categories] with this device's extra keywords merged in.
List<Category> applyKeywordRules(List<Category> categories, Map<String, List<String>> rules) => rules.isEmpty
    ? categories
    : [
        for (final c in categories) c.copyWith(keywords: [...c.keywords, ...?rules[c.id]]),
      ];
