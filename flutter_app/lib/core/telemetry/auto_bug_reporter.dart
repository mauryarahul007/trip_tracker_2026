import 'package:flutter/foundation.dart';

import '../../domain/logic/bug_report.dart';
import '../../domain/logic/pii_scrub.dart';
import '../../domain/repositories/feedback_repository.dart';
import '../logging/app_logger.dart';
import '../logging/crash_reporter.dart';
import 'crash_context.dart';

/// Auto-files uncaught errors in the bug ledger (web `autoBugReporter.ts`): same RPC, same
/// category and severity, de-duplicated and rate limited, PII scrubbed. It does nothing until
/// [attach] is called with a signed-in user, and never throws.
class AutoBugReporter {
  AutoBugReporter({AutoReportGate? gate}) : _gate = gate ?? AutoReportGate();

  static final instance = AutoBugReporter();

  final AutoReportGate _gate;
  FeedbackRepository? _repo;
  Future<Map<String, Object?>> Function()? _env;
  String? _userHash;

  void attach(FeedbackRepository repo, Future<Map<String, Object?>> Function() env, {String? userHash}) {
    _repo = repo;
    _env = env;
    _userHash = userHash;
  }

  void detach() {
    _repo = null;
    _env = null;
    _userHash = null;
  }

  Future<void> report(
    Object error,
    StackTrace? stack, {
    String source = 'flutter-error',
    FlutterErrorDetails? details,
  }) async {
    final repo = _repo;
    final env = _env;
    if (repo == null || env == null) return;
    final message = scrubPii(error.toString());
    // Read now: the user may have moved on by the time the report is built.
    final screen = CrashContext.screen;
    if (!_gate.allow(message, screen: screen)) return;
    final activity = details == null ? null : CrashContext.activity(details);
    final widget = details == null ? null : CrashContext.widget(details);
    final where = [
      if (screen != null) 'Screen: $screen',
      if (widget != null) 'Widget: $widget',
      if (activity != null) 'While: $activity',
    ].join('\n');
    try {
      final stackText = stack == null ? null : scrubPii(stack.toString());
      await repo.reportBug(
        BugReport(
          title: message.length > 140 ? message.substring(0, 140) : message,
          description: [
            'Automatically captured $source.',
            if (where.isNotEmpty) where,
            stackText ?? 'No stack trace available.',
          ].join('\n\n'),
          severity: 'critical',
          foundBy: 'auto-crash-handler',
          environment: {...await env(), 'route': ?screen},
          expectedBehavior: 'App runs without throwing.',
          actualBehavior: message,
          diagnostics: {
            'stackTrace': ?stackText,
            'screen': ?screen,
            'widget': ?widget,
            'activity': ?activity,
            'consoleLogs': AppLogger.recent.reversed.take(60).toList().reversed.toList(),
            'user': ?_userHash,
          },
          // Only used when there is no stack: tells the same message apart by screen and widget.
          fingerprint: bugFingerprint(
            title: message,
            category: 'general',
            stackTrace: stackText,
            route: '${screen ?? ''}|${widget ?? ''}',
          ),
        ),
      );
    } catch (_) {
      // Auto-filing must never itself take down the app.
    }
  }
}

/// Logs like [LoggerCrashReporter], then hands the error to [AutoBugReporter].
class ReportingCrashReporter implements CrashReporter {
  const ReportingCrashReporter([this._inner = const LoggerCrashReporter()]);

  final CrashReporter _inner;

  /// A framework error, with the details that name the widget at fault.
  Future<void> recordFlutterError(FlutterErrorDetails details) async {
    await _inner.recordError(details.exception, details.stack, reason: details.context?.toString());
    await AutoBugReporter.instance.report(details.exception, details.stack, details: details);
  }

  @override
  Future<void> recordError(dynamic error, StackTrace? stack, {String? reason, bool fatal = false}) async {
    await _inner.recordError(error, stack, reason: reason, fatal: fatal);
    await AutoBugReporter.instance.report(error as Object, stack, source: fatal ? 'zone-error' : 'flutter-error');
  }

  @override
  Future<void> setUserIdentifier(String identifier) => _inner.setUserIdentifier(identifier);

  @override
  Future<void> clearUserIdentifier() => _inner.clearUserIdentifier();

  @override
  Future<void> log(String message) => _inner.log(message);
}
