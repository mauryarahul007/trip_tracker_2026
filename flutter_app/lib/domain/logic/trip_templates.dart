/// A starter kit for a new trip: extra expense categories and a first packing checklist. Everything can be edited or
/// deleted afterwards; picking none starts the trip empty, as before.
class TripTemplate {
  const TripTemplate({required this.id, required this.categories, required this.checklist});

  final String id;

  /// Extra category names (the trip's usual categories stay).
  final List<String> categories;

  /// (text, checklist category) pairs; categories are packing, prep, documents, medical or general.
  final List<(String, String)> checklist;
}

const tripTemplates = <TripTemplate>[
  TripTemplate(
    id: 'weekend',
    categories: ['Brunch', 'Nightlife'],
    checklist: [
      ('Charger and power bank', 'packing'),
      ('Toiletries', 'packing'),
      ('Change of clothes', 'packing'),
      ('Book stay and tickets', 'prep'),
      ('ID and payment cards', 'documents'),
    ],
  ),
  TripTemplate(
    id: 'roadtrip',
    categories: ['Fuel', 'Tolls', 'Parking'],
    checklist: [
      ('Driving licence and car papers', 'documents'),
      ('Check tyres and fuel', 'prep'),
      ('Offline maps downloaded', 'prep'),
      ('Snacks and water', 'packing'),
      ('First-aid kit', 'medical'),
      ('Phone charger for the car', 'packing'),
    ],
  ),
  TripTemplate(
    id: 'groupstay',
    categories: ['Groceries', 'Utilities', 'Cleaning'],
    checklist: [
      ('Agree who books the stay', 'prep'),
      ('Shared grocery list', 'prep'),
      ('Towels and toiletries', 'packing'),
      ('ID for everyone at check-in', 'documents'),
    ],
  ),
];

TripTemplate? tripTemplateById(String? id) {
  for (final t in tripTemplates) {
    if (t.id == id) return t;
  }
  return null;
}

/// Template categories not already in [existing] (case-insensitive), so applying one never duplicates a name.
List<String> newCategoryNames(TripTemplate t, Iterable<String> existing) {
  final have = {for (final e in existing) e.trim().toLowerCase()};
  return [
    for (final c in t.categories)
      if (!have.contains(c.trim().toLowerCase())) c,
  ];
}

/// What a Quick Start template fills into the create-trip form (port of `handleApplyTemplate` in
/// TripsListScreen.tsx). [currency] is null when the template leaves the currency alone.
class TemplatePrefill {
  const TemplatePrefill({
    required this.name,
    required this.destination,
    required this.start,
    required this.end,
    this.currency,
  });

  final String name;
  final String destination;
  final DateTime start;
  final DateTime end;
  final String? currency;
}

/// Quick Start chips in web order. `groupstay` is the web's "Shared Flat"; `international` has no starter kit.
const quickStartTemplateIds = ['weekend', 'roadtrip', 'groupstay', 'international'];

const _monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

TemplatePrefill? templatePrefill(String id, DateTime today) {
  final day = DateTime(today.year, today.month, today.day);
  switch (id) {
    case 'weekend':
      // Next Friday (a week ahead when today is Friday), for three days.
      final jsDay = day.weekday % 7;
      final toFriday = (5 - jsDay + 7) % 7;
      final start = day.add(Duration(days: toFriday == 0 ? 7 : toFriday));
      return TemplatePrefill(
        name: 'Weekend Getaway',
        destination: 'Goa or Coorg',
        start: start,
        end: start.add(const Duration(days: 2)),
      );
    case 'roadtrip':
      final start = day.add(const Duration(days: 1));
      return TemplatePrefill(
        name: 'Mountain Road Trip',
        destination: 'Manali, Himachal',
        start: start,
        end: start.add(const Duration(days: 8)),
      );
    case 'groupstay':
      return TemplatePrefill(
        name: 'Apartment · ${_monthsShort[day.month - 1]}',
        destination: 'Home Apartment',
        start: DateTime(day.year, day.month),
        end: DateTime(day.year, day.month + 1, 0),
      );
    case 'international':
      final start = day.add(const Duration(days: 14));
      return TemplatePrefill(
        name: 'International Holiday',
        destination: 'Kyoto, Japan',
        start: start,
        end: start.add(const Duration(days: 10)),
        currency: 'USD',
      );
  }
  return null;
}
