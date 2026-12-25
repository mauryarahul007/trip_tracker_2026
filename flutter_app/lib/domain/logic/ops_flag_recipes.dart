import 'flag_defaults.g.dart';

/// One-tap global flag mixes; mirrors the web `utils/flagPresets.ts`.
const maxSavedFlagMixes = 5;

typedef FlagRecipe = ({String id, String title, String tagline, List<String> bullets});

const flagRecipes = <FlagRecipe>[
  (
    id: 'recommended',
    title: 'Recommended',
    tagline: 'Core + Trip on, Travel capable, Pro/Labs off',
    bullets: [
      'Core and Trip on: add, invite, settle, Notes, receipts',
      'Travel capable: chrome hidden until a pass. Route stops stay off',
      'Pro, Labs, and Ops off',
    ],
  ),
  (
    id: 'on_the_road',
    title: 'On the road',
    tagline: 'Core + Trip only. No pass radar.',
    bullets: [
      'Core and Trip on: money loop plus voice, Notes, packing',
      'Travel off: no passes, Next-Up, scanner, or radar',
      'Pro, Labs, and Ops off',
    ],
  ),
  (
    id: 'flyer',
    title: 'Flyer',
    tagline: 'Recommended plus air/rail tools ready',
    bullets: [
      'Same mix as Recommended: Core + Trip on',
      'Passes, Next-Up, scanner, radar exist; chrome waits for a pass',
      'Route stops stay off. Pro, Labs, and Ops off',
    ],
  ),
  (
    id: 'power_money',
    title: 'Power money',
    tagline: 'Recommended plus Pro. Labs still off.',
    bullets: [
      'Core and Trip on, Travel capable (route stops off)',
      'Pro on: itemized, OCR, analytics, Splitwise import',
      'Labs and Ops stay off',
    ],
  ),
];

/// These two are the code defaults, so applying them clears the global overrides instead of writing every key.
bool recipeUsesCodeDefaults(String id) => id == 'recommended' || id == 'flyer';

Map<String, bool> flagsForRecipe(String id) {
  final next = {...defaultFeatureFlags};
  void set(String pack, bool value) {
    for (final k in consumerPacks[pack] ?? const <String>[]) {
      next[k] = value;
    }
  }

  if (id == 'on_the_road') {
    set('core', true);
    for (final pack in const ['travel', 'pro', 'labs', 'ops']) {
      set(pack, false);
    }
  } else if (id == 'power_money') {
    set('core', true);
    set('pro', true);
    set('labs', false);
    set('ops', false);
  }
  return next;
}

/// A mix saved by a superadmin, shared with the web through `app_config.flag_presets`.
class FlagMix {
  const FlagMix({required this.id, required this.name, required this.flags, required this.savedAt});

  final String id;
  final String name;
  final Map<String, bool> flags;
  final int savedAt;

  Map<String, Object?> toJson() => {'id': id, 'name': name, 'flags': flags, 'savedAt': savedAt};
}

/// Reads `{custom: [...]}` (or a bare list), dropping malformed rows and filling missing keys with defaults.
List<FlagMix> parseFlagMixes(Object? raw) {
  final list = raw is Map ? raw['custom'] : raw;
  final out = <FlagMix>[];
  for (final row in (list is List ? list : const <dynamic>[]).whereType<Map<dynamic, dynamic>>()) {
    final id = row['id'], name = row['name'], flags = row['flags'];
    if (id is! String || name is! String || name.trim().isEmpty || flags is! Map) continue;
    out.add(
      FlagMix(
        id: id,
        name: name.trim(),
        flags: {
          ...defaultFeatureFlags,
          for (final e in flags.entries)
            if (e.value is bool && defaultFeatureFlags.containsKey('${e.key}')) '${e.key}': e.value as bool,
        },
        savedAt: (row['savedAt'] as num?)?.toInt() ?? 0,
      ),
    );
    if (out.length >= maxSavedFlagMixes) break;
  }
  return out;
}
