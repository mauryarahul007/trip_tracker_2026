import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:trip_tracker/app/router.dart';
import 'package:trip_tracker/core/telemetry/auto_bug_reporter.dart';
import 'package:trip_tracker/core/telemetry/crash_context.dart';
import 'package:trip_tracker/domain/logic/bug_report.dart';
import 'package:trip_tracker/domain/repositories/feedback_repository.dart';

class _Repo implements FeedbackRepository {
  final sent = <BugReport>[];

  @override
  Future<String> reportBug(BugReport report) async {
    sent.add(report);
    return 'BUG-1';
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Future<FlutterErrorDetails> _overflow(WidgetTester t) async {
  FlutterErrorDetails? details;
  final old = FlutterError.onError;
  FlutterError.onError = (d) => details = d;
  await t.pumpWidget(
    const MaterialApp(
      home: Center(
        child: SizedBox(
          height: 20,
          child: Column(key: ValueKey('trip-abc123'), children: [Text('Dinner with Sam'), SizedBox(height: 90)]),
        ),
      ),
    ),
  );
  FlutterError.onError = old;
  return details!;
}

void main() {
  tearDown(() => CrashContext.screenResolver = null);

  testWidgets('an overflow report names the screen and widget, and nothing private', (t) async {
    final details = await _overflow(t);
    final repo = _Repo();
    CrashContext.screenResolver = () => '/trip/:id/expenses';
    final reporter = AutoBugReporter()..attach(repo, () async => {'route': 'auto'});

    await reporter.report(details.exception, details.stack, details: details);

    final report = repo.sent.single;
    final widget = report.diagnostics['widget']! as String;
    expect(widget, matches(RegExp(r'^Column \(test/core/crash_context_test\.dart:\d+\)$')));
    expect(report.environment['route'], '/trip/:id/expenses');
    expect(report.diagnostics['activity'], 'during layout');
    expect(report.description, contains('Screen: /trip/:id/expenses\nWidget: $widget\nWhile: during layout'));
    for (final private in ['trip-abc123', 'Dinner', 'file:', '/home/', '/media/']) {
      expect('${report.description}${report.diagnostics['widget']}', isNot(contains(private)));
    }
  });

  test('the same overflow on two screens gets two fingerprints', () {
    String print(String screen) => bugFingerprint(title: 'overflowed', category: 'general', route: screen);
    expect(print('/trip/:id'), isNot(print('/settings')));
  });

  test('widget keys and text are dropped from what Flutter was doing', () {
    final details = FlutterErrorDetails(
      exception: 'boom',
      context: ErrorDescription('building Text-[<\'hit-abc123\'>]("Dinner with Sam")'),
    );
    expect(CrashContext.activity(details), 'building Text');
    expect(CrashContext.widget(details), isNull);
  });

  testWidgets('the screen is the route pattern, also for a pushed screen', (t) async {
    final router = GoRouter(
      initialLocation: '/trip/secret-id',
      routes: [
        GoRoute(path: '/trip/:id', builder: (_, _) => const SizedBox()),
        GoRoute(path: '/share/:token', builder: (_, _) => const SizedBox()),
      ],
    );
    addTearDown(router.dispose);
    await t.pumpWidget(MaterialApp.router(routerConfig: router));
    await t.pumpAndSettle();
    expect(routePattern(router.routerDelegate.currentConfiguration), '/trip/:id');

    unawaited(router.push('/share/secret-token'));
    await t.pumpAndSettle();
    expect(routePattern(router.routerDelegate.currentConfiguration), '/share/:token');
  });
}
