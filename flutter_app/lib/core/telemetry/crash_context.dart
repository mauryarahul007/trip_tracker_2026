import 'package:flutter/foundation.dart';

/// Where a crash happened, for the automatic bug reports: the screen's route pattern, what
/// Flutter was doing, and the widget at fault. Widget keys, on-screen text and route
/// parameters are left out, as they can hold names, trip ids and invite codes.
abstract final class CrashContext {
  /// Set by the router. Returns a pattern such as `/trip/:id/expenses`, never a real path.
  static String Function()? screenResolver;

  static String? get screen {
    try {
      final s = screenResolver?.call();
      return s == null || s.isEmpty ? null : s;
    } catch (_) {
      return null;
    }
  }

  /// For example `during layout` or `building RawGestureDetector`.
  static String? activity(FlutterErrorDetails details) {
    final text = details.context?.toDescription().split(RegExp(r'[(\[\-:"#<]')).first.trim();
    return text == null || text.isEmpty ? null : text;
  }

  /// For example `Column (lib/features/trips/presentation/trips_screen.dart:814)`, or just
  /// `Column` when the build does not track widget locations. Null when Flutter names none.
  static String? widget(FlutterErrorDetails details) {
    try {
      final text = details.toString();
      final start = text.indexOf('The relevant error-causing widget was:');
      if (start < 0) return null;
      final block = text.substring(start).split('\n').skip(1).takeWhile((l) => l.trim().isNotEmpty).join('\n');
      final located = RegExp(r'(\w+):(?:file|package|org-dartlang)\S*?/((?:lib|test)/\S+?\.dart):(\d+)')
          .firstMatch(block);
      if (located != null) return '${located[1]} (${located[2]}:${located[3]})';
      return RegExp(r'^\s*([A-Za-z_]\w*)').firstMatch(block)?[1];
    } catch (_) {
      return null;
    }
  }
}
