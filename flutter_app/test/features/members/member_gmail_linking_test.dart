import 'package:drift/drift.dart' show Value;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:trip_tracker/data/local/entity_codec.dart';
import 'package:trip_tracker/data/mappers/row_mappers.dart';
import 'package:trip_tracker/domain/models/member.dart';
import 'package:trip_tracker/features/expenses/application/expenses_providers.dart';

import '../../support/pump_app.dart';
import '../../support/seed.dart';

Finder key(String k) => find.byKey(Key(k));

Future<void> openTab(WidgetTester tester, Seed s, String tab) async {
  await settle(tester);
  GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/trip/${s.tripId}/$tab');
  await settle(tester, rounds: 14);
}

void main() {
  group('Member Gmail Linking Domain & Data Mappings', () {
    test('Member model serializes and deserializes email field', () {
      const m = Member(
        id: 'm-123',
        name: 'Rahul Maurya',
        email: 'rahul@gmail.com',
        tripId: 't-456',
        linkedUserId: 'user-789',
      );

      final json = m.toJson();
      expect(json['email'], 'rahul@gmail.com');

      final fromJson = Member.fromJson(json);
      expect(fromJson.email, 'rahul@gmail.com');
      expect(fromJson.name, 'Rahul Maurya');
      expect(fromJson.linkedUserId, 'user-789');

      final copy = m.copyWith(email: 'new@gmail.com');
      expect(copy.email, 'new@gmail.com');
      expect(copy.name, 'Rahul Maurya');
    });

    test('memberFromRow maps email from Postgres row data', () {
      final row = {
        'id': 'm-99',
        'trip_id': 't-1',
        'name': 'Priya',
        'email': 'priya@gmail.com',
        'archived': false,
        'linked_user_id': null,
      };

      final m = memberFromRow(row);
      expect(m.email, 'priya@gmail.com');
      expect(m.name, 'Priya');
      expect(m.linkedUserId, isNull);
    });

    test('Drift entity_codec translates email to companion and back to member', () {
      const m = Member(id: 'm-55', name: 'Amit', email: 'amit@gmail.com', tripId: 't-1');

      final companion = memberToCompanion(m, 't-1');
      expect(companion.email, const Value('amit@gmail.com'));
      expect(m.email, 'amit@gmail.com');
    });
  });

  group('Member Add is name-only', () {
    testApp('adds a person from a name; email is not asked', (tester) async {
      await pumpApp(tester, user: asha);
      final s = await seedTrip(tester);
      await openTab(tester, s, 'members');

      await tester.tap(key('member-add'));
      await settle(tester, rounds: 4);

      expect(find.byKey(const Key('ask-field')), findsOneWidget);
      expect(find.byKey(const Key('member-email-field')), findsNothing);

      await tester.enterText(key('ask-field'), 'Vikram');
      await tester.tap(key('ask-ok'));
      await settle(tester, rounds: 10);

      expect(find.text('Vikram'), findsOneWidget);
      final members = containerOf(tester).read(tripMembersProvider(s.tripId)).value ?? [];
      final vikram = members.firstWhere((m) => m.name == 'Vikram');
      expect(vikram.email, isNull);
    });
  });
}
