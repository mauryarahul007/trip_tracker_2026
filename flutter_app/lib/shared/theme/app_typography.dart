import 'package:flutter/material.dart';

class AppTypography {
  static const String fontTitle = 'Bricolage Grotesque';
  static const String fontBody = 'Figtree';
  static const String fontMono = 'IBM Plex Mono';

  /// Plex Mono has no rupee or baht sign. Take them from the bundled fonts so they look the same on every phone.
  static const List<String> fontFallback = [fontBody, fontTitle];

  /// Display serif for the two hero screens (login, Journeys); everything else stays Bricolage.
  static const String fontSerif = 'Playfair Display';

  /// Bento type scale: titles and big numerals in Bricolage Grotesque, body and labels in Figtree.
  // Every base style uses fixed-width digits, and inline styles inherit it, so amounts line up and do not jiggle.
  static TextTheme createTextTheme(Color textPrimary, Color textSecondary, Color textMuted) {
    return TextTheme(
      displayLarge: TextStyle(
        fontFamily: fontTitle,
        fontSize: 40,
        fontWeight: FontWeight.w800,
        letterSpacing: -1.0,
        height: 1.05,
        color: textPrimary,
        fontFeatures: tabularFigures,
      ),
      displayMedium: TextStyle(
        fontFamily: fontTitle,
        fontSize: 32,
        fontWeight: FontWeight.w800,
        letterSpacing: -0.8,
        height: 1.1,
        color: textPrimary,
        fontFeatures: tabularFigures,
      ),
      headlineMedium: TextStyle(
        fontFamily: fontTitle,
        fontSize: 26,
        fontWeight: FontWeight.w800,
        letterSpacing: -0.5,
        color: textPrimary,
        fontFeatures: tabularFigures,
      ),
      titleLarge: TextStyle(
        fontFamily: fontTitle,
        fontSize: 20,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.3,
        color: textPrimary,
        fontFeatures: tabularFigures,
      ),
      titleMedium: TextStyle(
        fontFamily: fontTitle,
        fontSize: 16,
        fontWeight: FontWeight.w700,
        color: textPrimary,
        fontFeatures: tabularFigures,
      ),
      bodyLarge: TextStyle(
        fontFamily: fontBody,
        fontSize: 16,
        fontWeight: FontWeight.normal,
        color: textPrimary,
        fontFeatures: tabularFigures,
      ),
      bodyMedium: TextStyle(
        fontFamily: fontBody,
        fontSize: 14,
        fontWeight: FontWeight.normal,
        color: textSecondary,
        fontFeatures: tabularFigures,
      ),
      labelLarge: TextStyle(
        fontFamily: fontBody,
        fontSize: 14,
        fontWeight: FontWeight.w600,
        color: textPrimary,
        fontFeatures: tabularFigures,
      ),
      labelMedium: TextStyle(
        fontFamily: fontBody,
        fontSize: 12,
        fontWeight: FontWeight.w500,
        color: textMuted,
        fontFeatures: tabularFigures,
      ),
      labelSmall: TextStyle(
        fontFamily: fontBody,
        fontSize: 12,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.7,
        color: textMuted,
        fontFeatures: tabularFigures,
      ),
    );
  }

  static TextStyle monoNumber({double fontSize = 16, FontWeight fontWeight = FontWeight.w500, Color? color}) {
    return TextStyle(
      fontFamily: fontMono,
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      fontFeatures: tabularFigures,
    );
  }

  /// Big money figure (Bricolage 800, tight tracking, tabular).
  static TextStyle moneyDisplay({double fontSize = 44, Color? color}) => TextStyle(
    fontFamily: fontTitle,
    fontSize: fontSize,
    fontWeight: FontWeight.w800,
    letterSpacing: -1.2,
    color: color,
    fontFeatures: tabularFigures,
  );

  /// Small mono label above a title or section (`DESTINATION`, `TRIP`). Callers pass `.toUpperCase()` text.
  static TextStyle eyebrowMono({Color? color, double fontSize = 11}) => TextStyle(
    fontFamily: fontMono,
    fontSize: fontSize,
    fontWeight: FontWeight.w700,
    letterSpacing: 1.1,
    color: color,
  );

  /// Trip name in lists and headers (Bricolage 800, slightly tight tracking).
  static TextStyle tripTitle({Color? color, double fontSize = 18}) => TextStyle(
    fontFamily: fontTitle,
    fontSize: fontSize,
    fontWeight: FontWeight.w800,
    letterSpacing: -0.3,
    color: color,
  );

  /// Inline money figure inside a row or sentence: mono, bold, tabular.
  static TextStyle moneyInline({Color? color, double fontSize = 15}) =>
      monoNumber(fontSize: fontSize, fontWeight: FontWeight.w700, color: color);

  static const List<FontFeature> tabularFigures = [FontFeature.tabularFigures()];
}
