import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/domain/logic/flag_defaults.g.dart';
import 'package:trip_tracker/domain/logic/ops_flag_recipes.dart';
import 'package:trip_tracker/domain/repositories/repositories.dart';
import 'package:trip_tracker/features/admin/admin_mode.dart';

import '../../support/pump_app.dart';

class _AdminOn extends AdminModeNotifier {
  @override
  bool build() => true;
}

const root = AuthUser(id: 'root', email: 'root@b.c', displayName: 'Root', provider: 'email');

Finder key(String k) => find.byKey(Key(k));

Future<void> tapKey(WidgetTester tester, String k) async {
  await tester.ensureVisible(key(k));
  await settle(tester);
  await tester.tap(key(k));
  await settle(tester);
}

Future<TestApp> open(WidgetTester tester, String tab, String entry, {void Function(TestApp)? setup}) async {
  final app = await pumpApp(
    tester,
    user: root,
    overrides: [adminModeProvider.overrideWith(_AdminOn.new)],
    setup: setup,
  );
  await tester.tap(find.descendant(of: key('admin-nav'), matching: find.text(tab)));
  await settle(tester);
  await tapKey(tester, entry);
  return app;
}

void main() {
  test('recipes: on the road arms Core and safes the rest; saved mixes survive junk rows', () {
    final road = flagsForRecipe('on_the_road');
    expect(consumerPacks['core']!.every((k) => road[k] == true), isTrue);
    expect(consumerPacks['pro']!.any((k) => road[k] == true), isFalse);
    final mixes = parseFlagMixes({
      'custom': [
        {'id': 'm1', 'name': 'Mine', 'flags': <String, Object?>{}, 'savedAt': 1},
        {'id': 2, 'name': 'bad'},
        'junk',
      ],
    });
    expect(mixes.map((m) => m.name), ['Mine']);
    expect(mixes.single.flags.length, defaultFeatureFlags.length);
  });

  testApp('a recipe asks first, then writes global flags', (tester) async {
    final app = await open(tester, 'Run', 'run-flags');
    await tapKey(tester, 'flag-recipes-open');
    await tapKey(tester, 'recipe-power_money');
    expect(app.admin.calls, isEmpty);
    await tester.tap(find.text('Apply'));
    await settle(tester);
    expect(app.admin.calls.length, defaultFeatureFlags.length);
    final pro = consumerPacks['pro']!.first;
    expect(app.admin.calls, contains('flag:global::$pro:true'));
  });

  testApp('a whole pack is turned off after confirming', (tester) async {
    final app = await open(tester, 'Run', 'run-flags');
    await tapKey(tester, 'flag-pack-off-core');
    await tester.tap(find.text('Turn off').last);
    await settle(tester);
    expect(app.admin.calls.length, consumerPacks['core']!.length);
    expect(app.admin.calls.every((c) => c.endsWith(':false')), isTrue);
  });

  testApp('a trip shows its money view; selected trips archive in bulk', (tester) async {
    final app = await open(tester, 'Run', 'run-trips');
    await tapKey(tester, 'trip-t1');
    expect(key('trip-inspector'), findsOneWidget);
    expect(find.text('MEMBER BALANCES'), findsOneWidget);
    expect(find.text('Asha'), findsOneWidget);
    await tester.tapAt(const Offset(10, 10));
    await settle(tester);
    await tapKey(tester, 'trip-select');
    await tapKey(tester, 'trip-t1');
    await tapKey(tester, 'trip-bulk-archive');
    await tester.tap(find.text('Archive').last);
    await settle(tester);
    expect(app.admin.calls, ['archive:t1:true']);
  });

  testApp('home is split into tabs that each hold one kind of thing', (tester) async {
    final app = await pumpApp(tester, user: root, overrides: [adminModeProvider.overrideWith(_AdminOn.new)]);
    final list = find.descendant(of: key('admin-overview'), matching: find.byType(Scrollable)).first;
    Future<void> reveal(String k) async {
      await tester.scrollUntilVisible(key(k), 250, scrollable: list);
      await tapKey(tester, k);
    }

    // Today: actions only, no charts.
    expect(key('command-center'), findsNothing);
    await reveal('cc-export-bugs');
    expect(app.shareService.files, ['trip-tracker-bugs.json']);
    await tester.scrollUntilVisible(key('home-tab-money'), -250, scrollable: list);

    await tapKey(tester, 'home-tab-money');
    expect(key('ov-status'), findsNothing);
    // The range chips sit side by side instead of each taking a full row.
    expect(tester.getTopLeft(key('cc-range-7D')).dy, tester.getTopLeft(key('cc-range-YTD')).dy);
    await reveal('cc-range-7D');

    await tester.scrollUntilVisible(key('home-tab-health'), -250, scrollable: list);
    await tapKey(tester, 'home-tab-health');
    await reveal('cc-ping');
    expect(find.text('Database'), findsOneWidget);

    await tester.scrollUntilVisible(key('home-tab-activity'), -250, scrollable: list);
    await tapKey(tester, 'home-tab-activity');
    await tester.scrollUntilVisible(key('cc-calendar'), 250, scrollable: list);
  });

  testApp('users: bulk suspend skips superadmins; broadcast can target one trip', (tester) async {
    final app = await open(tester, 'People', 'people-users');
    await tapKey(tester, 'user-select');
    await tapKey(tester, 'user-root');
    await tapKey(tester, 'user-u1');
    await tapKey(tester, 'user-bulk-ban');
    await tester.tap(find.text('Suspend').last);
    await settle(tester);
    expect(app.admin.calls, ['ban:u1:true']);
    app.admin.calls.clear();

    await tapKey(tester, 'user-broadcast');
    await tapKey(tester, 'broadcast-trip');
    await tester.tap(find.text('Goa Weekend').last);
    await settle(tester);
    Future<void> type(String k, String text) async {
      await tester.enterText(find.descendant(of: key(k), matching: find.byType(TextField)), text);
    }

    await type('broadcast-title', 'Hi');
    await type('broadcast-body', 'There');
    await tapKey(tester, 'broadcast-send');
    await tester.tap(find.text('Send').last);
    await settle(tester);
    expect(app.admin.calls, ['broadcast:Hi:t1']);
  });

  testApp('a user sheet lists the trips their account is on', (tester) async {
    await open(tester, 'People', 'people-users');
    await tapKey(tester, 'user-u1');
    expect(find.descendant(of: key('user-trips'), matching: find.textContaining('T1')), findsOneWidget);
  });

  testApp('features: board view, search and bulk status', (tester) async {
    await open(tester, 'Run', 'more-features');
    await tapKey(tester, 'feature-view-board');
    expect(find.text('SHIPPED (1)'), findsOneWidget);
    await tapKey(tester, 'feature-view-list');
    await tapKey(tester, 'feature-select');
    await tapKey(tester, 'feature-FEAT-1');
    await tapKey(tester, 'feature-bulk-planned');
    expect(find.text('Updated 1'), findsOneWidget);
  });

  testApp('audit: export and event details', (tester) async {
    final app = await open(tester, 'People', 'more-audit');
    await tapKey(tester, 'audit-export');
    expect(app.shareService.files, ['audit-trail.csv']);
    await tapKey(tester, 'audit-1');
    expect(key('audit-detail'), findsOneWidget);
  });

  testApp('tools: fleet CSV, cover gallery save and the guarded wipe', (tester) async {
    final app = await open(tester, 'System', 'more-tools');
    final list = find.descendant(of: key('tools-list'), matching: find.byType(Scrollable)).first;
    Future<void> reveal(String k) async {
      await tester.scrollUntilVisible(key(k), 250, scrollable: list);
      await tapKey(tester, k);
    }

    await reveal('tools-fleet-csv');
    expect(app.shareService.files.single, startsWith('trip-tracker-fleet-summary-'));
    await reveal('tools-wipe');
    expect(app.admin.calls, isEmpty); // disabled until WIPE is typed
    await tester.enterText(key('tools-wipe-text'), 'WIPE');
    await settle(tester);
    await reveal('tools-wipe');
    expect(app.admin.calls, ['wipeOwnTrips']);

    await tester.scrollUntilVisible(key('tools-covers'), -250, scrollable: list);
    await tapKey(tester, 'tools-covers');
    await tapKey(tester, 'cover-preset-1');
    final covers = find.descendant(of: key('cover-list'), matching: find.byType(Scrollable)).first;
    await tester.scrollUntilVisible(key('cover-save'), 250, scrollable: covers);
    await tapKey(tester, 'cover-save');
    final saved = app.admin.config.values['landing_backdrop_urls']! as List;
    expect(saved.length, 2);
  });

  testApp('select all picks what is shown and leaves superadmins out', (tester) async {
    final app = await open(tester, 'People', 'people-users');
    await tapKey(tester, 'user-select');
    await tapKey(tester, 'user-select-all');
    await tapKey(tester, 'user-bulk-ban');
    await tester.tap(find.text('Suspend').last);
    await settle(tester);
    expect(app.admin.calls, contains('ban:u1:true'));
    expect(app.admin.calls.where((c) => c.startsWith('ban:root')), isEmpty);
  });

  testApp('features: select all then bulk plan', (tester) async {
    await open(tester, 'Run', 'more-features');
    await tapKey(tester, 'feature-select');
    await tapKey(tester, 'feature-select-all');
    await tapKey(tester, 'feature-bulk-planned');
    expect(find.textContaining('Updated '), findsOneWidget);
  });
}
