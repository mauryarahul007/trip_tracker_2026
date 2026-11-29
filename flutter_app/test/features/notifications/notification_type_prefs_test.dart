import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/core/settings/app_settings.dart';
import 'package:trip_tracker/domain/logic/notifications.dart';
import 'package:trip_tracker/domain/repositories/repositories.dart' show AuthUser;
import 'package:trip_tracker/features/settings/presentation/settings_widgets.dart';

import '../../support/pump_app.dart';
import '../../support/seed.dart';

Future<void> go(WidgetTester t, String path) async {
  unawaited(containerOf(t).read(routerProvider).push<void>(path));
  await settle(t, rounds: 10);
}

void main() {
  group('notificationTypeGroup', () {
    test('maps expense, payment and member types and leaves chat/trip_deleted null', () {
      for (final t in ['expense_added', 'expense_updated', 'expense_deleted', 'expense_restored']) {
        expect(notificationTypeGroup(t), 'expenses');
      }
      for (final t in ['settlement_reminder', 'settlement_confirmation_requested']) {
        expect(notificationTypeGroup(t), 'payments');
      }
      for (final t in ['member_added', 'member_added_notice', 'member_joined']) {
        expect(notificationTypeGroup(t), 'members');
      }
      expect(notificationTypeGroup('chat_message'), isNull);
      expect(notificationTypeGroup('trip_deleted'), isNull);
      expect(notificationTypeGroup(null), isNull);
    });
  });

  group('PR 2: per-type notification switches', () {
    testApp('flag on (signed in): shows all 4 switches and saves toggles', (tester) async {
      final app = await pumpApp(tester, user: asha, flagsOn: {'enableNotificationTypePrefs'});
      await go(tester, '/settings/notifications');

      expect(find.byKey(const Key('notif-type-expenses')), findsOneWidget);
      expect(find.byKey(const Key('notif-type-payments')), findsOneWidget);
      expect(find.byKey(const Key('notif-type-members')), findsOneWidget);
      expect(find.byKey(const Key('notif-type-pass-reminders')), findsOneWidget);
      expect(find.text('Asha added dinner, you owe ₹1,250'), findsOneWidget);
      expect(find.text('When someone pays or asks'), findsOneWidget);
      expect(find.text('Joins and leaves'), findsOneWidget);
      expect(find.text('3 hours before'), findsOneWidget);

      await tester.tap(find.byKey(const Key('notif-type-expenses')));
      await settle(tester, rounds: 8);
      expect(app.notifPrefs.typePrefs.expenses, isFalse);
      expect(app.notifPrefs.typePrefs.payments, isTrue);

      await tester.tap(find.byKey(const Key('notif-type-payments')));
      await settle(tester, rounds: 8);
      expect(app.notifPrefs.typePrefs.payments, isFalse);

      await tester.tap(find.byKey(const Key('notif-type-members')));
      await settle(tester, rounds: 8);
      expect(app.notifPrefs.typePrefs.members, isFalse);

      await tester.tap(find.byKey(const Key('notif-type-pass-reminders')));
      await settle(tester, rounds: 4);
      expect(containerOf(tester).read(passRemindersEnabledProvider), isFalse);
    });

    testApp('flag on: save error reverts optimistic toggle and shows snackbar', (tester) async {
      final app = await pumpApp(tester, user: asha, flagsOn: {'enableNotificationTypePrefs'});
      app.notifPrefs.failTypePrefs = Exception('offline');
      await go(tester, '/settings/notifications');

      await tester.tap(find.byKey(const Key('notif-type-expenses')));
      await settle(tester, rounds: 8);

      final tile = tester.widget<SettingsSwitchTile>(find.byKey(const Key('notif-type-expenses')));
      expect(tile.value, isTrue);
      expect(find.text('Could not save notification preference.'), findsOneWidget);
    });

    testApp('flag on (guest / local-only): hides server switches, keeps pass reminders', (tester) async {
      await pumpApp(
        tester,
        user: const AuthUser(id: 'guest', provider: 'guest'),
        flagsOn: {'enableNotificationTypePrefs'},
      );
      await go(tester, '/settings/notifications');

      expect(find.byKey(const Key('notif-type-expenses')), findsNothing);
      expect(find.byKey(const Key('notif-type-payments')), findsNothing);
      expect(find.byKey(const Key('notif-type-members')), findsNothing);
      expect(find.byKey(const Key('notif-type-pass-reminders')), findsOneWidget);
    });

    testApp('flag off: hides all 4 per-type rows', (tester) async {
      await pumpApp(tester, user: asha);
      await go(tester, '/settings/notifications');

      expect(find.byKey(const Key('notif-type-expenses')), findsNothing);
      expect(find.byKey(const Key('notif-type-payments')), findsNothing);
      expect(find.byKey(const Key('notif-type-members')), findsNothing);
      expect(find.byKey(const Key('notif-type-pass-reminders')), findsNothing);
    });
  });
}
