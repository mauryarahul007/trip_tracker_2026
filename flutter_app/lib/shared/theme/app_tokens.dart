import 'package:flutter/material.dart';

import 'app_colors.dart';

/// The five Bento tile colours.
enum BentoTone { mint, butter, peach, sky, lilac }

/// One tint: its [bg] and the deeper [accent] used for the small label on it (text on it stays ink).
@immutable
class BentoTint {
  const BentoTint(this.bg, this.accent);
  BentoTint.of(List<Color> c) : this(c[0], c[1]);
  final Color bg;
  final Color accent;

  static BentoTint lerp(BentoTint a, BentoTint b, double t) =>
      BentoTint(Color.lerp(a.bg, b.bg, t) ?? a.bg, Color.lerp(a.accent, b.accent, t) ?? a.accent);
}

@immutable
class BentoTones {
  const BentoTones({
    required this.mint,
    required this.butter,
    required this.peach,
    required this.sky,
    required this.lilac,
  });

  final BentoTint mint, butter, peach, sky, lilac;

  BentoTint operator [](BentoTone tone) => switch (tone) {
    BentoTone.mint => mint,
    BentoTone.butter => butter,
    BentoTone.peach => peach,
    BentoTone.sky => sky,
    BentoTone.lilac => lilac,
  };

  static BentoTones lerp(BentoTones a, BentoTones b, double t) => BentoTones(
    mint: BentoTint.lerp(a.mint, b.mint, t),
    butter: BentoTint.lerp(a.butter, b.butter, t),
    peach: BentoTint.lerp(a.peach, b.peach, t),
    sky: BentoTint.lerp(a.sky, b.sky, t),
    lilac: BentoTint.lerp(a.lilac, b.lilac, t),
  );

  static final BentoTones light = BentoTones(
    mint: BentoTint.of(AppColors.calmTileMint),
    butter: BentoTint.of(AppColors.calmTileButter),
    peach: BentoTint.of(AppColors.calmTilePeach),
    sky: BentoTint.of(AppColors.calmTileSky),
    lilac: BentoTint.of(AppColors.calmTileLilac),
  );
  static final BentoTones dark = BentoTones(
    mint: BentoTint.of(AppColors.calmDarkTileMint),
    butter: BentoTint.of(AppColors.calmDarkTileButter),
    peach: BentoTint.of(AppColors.calmDarkTilePeach),
    sky: BentoTint.of(AppColors.calmDarkTileSky),
    lilac: BentoTint.of(AppColors.calmDarkTileLilac),
  );
  static final BentoTones amoled = BentoTones(
    mint: BentoTint.of(AppColors.amoledTileMint),
    butter: BentoTint.of(AppColors.amoledTileButter),
    peach: BentoTint.of(AppColors.amoledTilePeach),
    sky: BentoTint.of(AppColors.amoledTileSky),
    lilac: BentoTint.of(AppColors.amoledTileLilac),
  );
  static final BentoTones horizonLight = BentoTones(
    mint: BentoTint.of(AppColors.horizonTileMint),
    butter: BentoTint.of(AppColors.horizonTileButter),
    peach: BentoTint.of(AppColors.horizonTilePeach),
    sky: BentoTint.of(AppColors.horizonTileSky),
    lilac: BentoTint.of(AppColors.horizonTileLilac),
  );
  static final BentoTones horizonDark = BentoTones(
    mint: BentoTint.of(AppColors.horizonDarkTileMint),
    butter: BentoTint.of(AppColors.horizonDarkTileButter),
    peach: BentoTint.of(AppColors.horizonDarkTilePeach),
    sky: BentoTint.of(AppColors.horizonDarkTileSky),
    lilac: BentoTint.of(AppColors.horizonDarkTileLilac),
  );
}

@immutable
class AppTokens extends ThemeExtension<AppTokens> {
  final Color bgPage;
  final Color bgApp;
  final Color bgSurface;
  final Color bgSurfaceHover;
  final Color borderColor;
  final Color borderFocus;

  final Color primaryAccent;
  final Color primaryAccentLight;
  final Color secondaryAccent;
  final Color accentOrange;

  final Color colorSuccess;
  final Color colorDanger;
  final Color colorWarning;

  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;

  /// Bento pastel tiles and the solid primary-button colours (ink on light, cream on dark).
  final BentoTones tones;
  final Color ctaBg;
  final Color ctaFg;

  // Elevation base + header gradient (index.css --glass-shadow / --header-gradient-solid)
  final Color shadowBase;
  final Color headerStart;
  final Color headerEnd;

  // Radii
  final double radiusSm;
  final double radiusMd;
  final double radiusLg;
  final double radiusFull;

  /// Spacing scale (4 / 8 / 12 / 16 / 24). Prefer these over ad-hoc SizedBox/EdgeInsets gaps.
  double get spaceXs => 4;
  double get spaceSm => 8;
  double get spaceMd => 12;
  double get spaceLg => 16;
  double get spaceXl => 24;

  // Durations
  final Duration dur1;
  final Duration dur2;
  final Duration dur3;

  /// Always true: Calm Passport is the single app theme. Kept so shared widgets that branch on it keep compiling.
  final bool calm;

  /// Horizon look (flag `enableHorizonUi`): blue action, sunset accent, navy hero. Shared widgets branch on it for
  /// shape and layout; colours come from the token values themselves.
  final bool horizon;

  /// Calm Passport colour overlay over Horizon layouts (flag `enableWebTealTheme`).
  final bool calmTeal;

  // Curves
  final Curve easeSpring;
  final Curve easeDecel;
  final Curve easeBounce;

  const AppTokens({
    required this.bgPage,
    required this.bgApp,
    required this.bgSurface,
    required this.bgSurfaceHover,
    required this.borderColor,
    required this.borderFocus,
    required this.primaryAccent,
    required this.primaryAccentLight,
    required this.secondaryAccent,
    required this.accentOrange,
    required this.colorSuccess,
    required this.colorDanger,
    required this.colorWarning,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.tones,
    required this.ctaBg,
    required this.ctaFg,
    this.shadowBase = const Color(0xFF0B0F1A),
    this.headerStart = const Color(0xFF0F6F63),
    this.headerEnd = const Color(0xFF0B5348),
    this.radiusSm = 16.0,
    this.radiusMd = 24.0,
    this.radiusLg = 28.0,
    this.radiusFull = 999.0,
    this.dur1 = const Duration(milliseconds: 120),
    this.dur2 = const Duration(milliseconds: 200),
    this.dur3 = const Duration(milliseconds: 320),
    this.easeSpring = const Cubic(0.32, 0.72, 0.0, 1.0),
    this.easeDecel = const Cubic(0.16, 1.0, 0.3, 1.0),
    this.easeBounce = const Cubic(0.34, 1.4, 0.64, 1.0),
    this.calm = true,
    this.horizon = false,
    this.calmTeal = false,
  });

  bool get _horizonPalette => horizon && !calmTeal;

  // Dark hero surfaces (trip headers, ticket cards, login sheet) and the colours that sit on them. These stay dark in
  // every theme; Horizon without Calm Teal swaps the night-green set for night navy and the teal for Horizon blue.
  Color get heroDeep => _horizonPalette ? const Color(0xFF0B1230) : AppColors.calmNightDeep;
  Color get heroMid => _horizonPalette ? AppColors.horizonHero : AppColors.calmNight;
  Color get heroEnd => _horizonPalette ? AppColors.horizonHero2 : AppColors.calmTeal;
  List<Color> get heroColors => [heroDeep, heroMid, heroEnd];
  Color get accentOnDark => _horizonPalette ? AppColors.horizonDarkBlue : AppColors.calmDarkTeal;
  Color get accentOnDarkLight => _horizonPalette ? AppColors.horizonDarkBlueInk : AppColors.calmDarkTealLight;
  Color get mutedOnDark => _horizonPalette ? AppColors.horizonDarkMute : AppColors.calmDarkMute;
  Color get oweOnDark => _horizonPalette ? AppColors.horizonDarkOwe : AppColors.calmDarkOwe;
  Color get owedOnDark => _horizonPalette ? AppColors.horizonDarkOwed : AppColors.calmDarkOwed;
  Color get inkOnLight => _horizonPalette ? AppColors.horizonInk : AppColors.calmInk;

  /// Action colour for text and icons on tinted chips and links (Horizon blue uses the deeper blue ink).
  Color get actionInk =>
      _horizonPalette ? (_isDark ? AppColors.horizonDarkBlueInk : AppColors.horizonBlueInk) : primaryAccent;

  /// Action colour on an inverse (ink) surface such as a snackbar.
  Color get actionOnInverse => _horizonPalette
      ? (_isDark ? AppColors.horizonBlue : AppColors.horizonDarkBlue)
      : (_isDark ? AppColors.calmTeal : AppColors.calmDarkTeal);

  /// Horizon: one consistent card edge (1px line). Calm keeps its softer 60% line.
  Color get cardEdge => horizon ? borderColor : borderColor.withValues(alpha: 0.6);

  LinearGradient get headerGradient =>
      LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [headerStart, headerEnd]);

  static LinearGradient _vertical(List<Color> c, [List<double>? stops]) =>
      LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: c, stops: stops);

  /// Context surfaces (see design/new-app-ui/01-foundations.html).
  /// Night Sky = travel / trip hero, Ember = money, Slate = insights, Dusk = dark mode / Wrapped.
  static const LinearGradient nightSkyGradient = LinearGradient(
    begin: Alignment(-0.3, -1),
    end: Alignment(0.3, 1),
    colors: AppColors.nightSky,
    stops: [0, 0.52, 1],
  );
  static final LinearGradient emberGradient = _vertical(AppColors.ember, const [0, 0.55, 1]);
  static final LinearGradient slateGradient = _vertical(AppColors.slate, const [0, 0.7, 1]);
  static final LinearGradient duskGradient = _vertical(AppColors.dusk, const [0, 0.42, 0.82, 1]);

  bool get _isDark => shadowBase == const Color(0xFF000000);
  double get _a => _isDark ? 1.6 : 1.0;

  /// --shadow-sm: default resting card lift.
  List<BoxShadow> get shadowSm => [
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.04 * _a),
      blurRadius: 2,
      offset: const Offset(0, 1),
    ),
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.08 * _a),
      blurRadius: 12,
      spreadRadius: -4,
      offset: const Offset(0, 4),
    ),
  ];

  /// --shadow-md: raised / hover.
  List<BoxShadow> get shadowMd => [
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.08 * _a),
      blurRadius: 12,
      offset: const Offset(0, 4),
    ),
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.14 * _a),
      blurRadius: 32,
      spreadRadius: -8,
      offset: const Offset(0, 12),
    ),
  ];

  /// --shadow-lg: modals, sheets.
  List<BoxShadow> get shadowLg => [
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.12 * _a),
      blurRadius: 24,
      offset: const Offset(0, 8),
    ),
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.2 * _a),
      blurRadius: 48,
      spreadRadius: -12,
      offset: const Offset(0, 20),
    ),
  ];

  /// --glass-shadow: card / popup default (.glass-card).
  List<BoxShadow> get shadowGlass => [
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.06 * _a),
      blurRadius: 3,
      offset: const Offset(0, 1),
    ),
    BoxShadow(
      color: shadowBase.withValues(alpha: 0.12 * _a),
      blurRadius: 20,
      spreadRadius: -6,
      offset: const Offset(0, 6),
    ),
  ];

  /// Standard `.glass-card` decoration: surface, 1px border, md radius, glass shadow.
  BoxDecoration cardDecoration({Color? color}) => BoxDecoration(
    color: color ?? bgSurface,
    borderRadius: BorderRadius.circular(radiusMd),
    border: Border.all(color: borderColor.withValues(alpha: 0.5)),
    boxShadow: shadowSm,
  );

  Color get successColor => colorSuccess;
  Color get dangerColor => colorDanger;
  Color get warningColor => colorWarning;

  Duration get durationFast => dur1;
  Duration get durationNormal => dur2;
  Duration get durationSlow => dur3;

  /// Calm Passport light (the one app theme): paper ground, white cards, ink text, one teal action, night-green hero.
  static final AppTokens light = AppTokens(
    bgPage: AppColors.calmPaper,
    bgApp: AppColors.calmPaper,
    bgSurface: const Color(0xFFFFFFFF),
    bgSurfaceHover: AppColors.calmPaperHover,
    borderColor: AppColors.calmLine,
    borderFocus: const Color(0x590E6B5E),
    primaryAccent: AppColors.calmTeal,
    primaryAccentLight: AppColors.calmTealLight,
    secondaryAccent: AppColors.calmInk,
    accentOrange: AppColors.calmRunway,
    colorSuccess: AppColors.calmOwed,
    colorDanger: AppColors.calmOwe,
    colorWarning: AppColors.calmWarn,
    textPrimary: AppColors.calmInk,
    textSecondary: AppColors.calmInk2,
    textMuted: AppColors.calmMute,
    tones: BentoTones.light,
    ctaBg: AppColors.calmInk,
    ctaFg: const Color(0xFFFFFFFF),
    headerStart: AppColors.calmNight,
    headerEnd: AppColors.calmNightDeep,
  );

  /// Calm Passport dark: near-black green ground, teal action turns bright, owe / owed stay signed.
  static final AppTokens dark = AppTokens(
    bgPage: AppColors.calmDarkGround,
    bgApp: AppColors.calmDarkGround,
    bgSurface: AppColors.calmDarkSurface,
    bgSurfaceHover: AppColors.calmDarkHover,
    borderColor: AppColors.calmDarkLine,
    borderFocus: const Color(0x664FD1C1),
    primaryAccent: AppColors.calmDarkTeal,
    primaryAccentLight: AppColors.calmDarkTealLight,
    secondaryAccent: AppColors.calmDarkInk,
    accentOrange: AppColors.calmRunway,
    colorSuccess: AppColors.calmDarkOwed,
    colorDanger: AppColors.calmDarkOwe,
    colorWarning: AppColors.darkWarning,
    textPrimary: AppColors.calmDarkInk,
    textSecondary: const Color(0xFFC6D3CE),
    textMuted: AppColors.calmDarkMute,
    tones: BentoTones.dark,
    ctaBg: AppColors.calmDarkTeal,
    ctaFg: AppColors.calmInk,
    shadowBase: const Color(0xFF000000),
    headerStart: AppColors.calmNight,
    headerEnd: AppColors.calmDarkGround,
  );

  /// Calm Passport on pure black: the dark set with black ground and deeper tiles.
  static final AppTokens amoled = dark.copyWith(
    bgPage: AppColors.amoledBgPage,
    bgApp: AppColors.amoledBgApp,
    bgSurface: AppColors.amoledBgSurface,
    bgSurfaceHover: AppColors.amoledBgSurfaceHover,
    borderColor: AppColors.amoledBorder,
    tones: BentoTones.amoled,
    headerEnd: const Color(0xFF000000),
  );

  /// Horizon light (flag `enableHorizonUi`): cool grey ground, white cards, one Horizon blue action, navy hero.
  static final AppTokens horizonLight = AppTokens(
    bgPage: AppColors.horizonGround,
    bgApp: AppColors.horizonGround,
    bgSurface: const Color(0xFFFFFFFF),
    bgSurfaceHover: AppColors.horizonSurface2,
    borderColor: AppColors.horizonLine,
    borderFocus: const Color(0x592950E8),
    primaryAccent: AppColors.horizonBlue,
    primaryAccentLight: AppColors.horizonBlueTint,
    secondaryAccent: AppColors.horizonInk,
    accentOrange: AppColors.horizonSunset,
    colorSuccess: AppColors.horizonOwed,
    colorDanger: AppColors.horizonOwe,
    colorWarning: AppColors.horizonWarn,
    textPrimary: AppColors.horizonInk,
    textSecondary: AppColors.horizonInk2,
    textMuted: AppColors.horizonMute,
    tones: BentoTones.horizonLight,
    ctaBg: AppColors.horizonBlue,
    ctaFg: const Color(0xFFFFFFFF),
    shadowBase: AppColors.horizonInk,
    headerStart: AppColors.horizonHero,
    headerEnd: AppColors.horizonHero2,
    radiusSm: 12,
    radiusMd: 16,
    radiusLg: 20,
    horizon: true,
  );

  /// Horizon dark: deep navy ground, lifted navy cards, light blue action under dark ink.
  static final AppTokens horizonDark = AppTokens(
    bgPage: AppColors.horizonDarkGround,
    bgApp: AppColors.horizonDarkGround,
    bgSurface: AppColors.horizonDarkSurface,
    bgSurfaceHover: AppColors.horizonDarkSurface2,
    borderColor: AppColors.horizonDarkLine,
    borderFocus: const Color(0x667D9BFF),
    primaryAccent: AppColors.horizonDarkBlue,
    primaryAccentLight: AppColors.horizonDarkBlueTint,
    secondaryAccent: AppColors.horizonDarkInk,
    accentOrange: AppColors.horizonDarkSunset,
    colorSuccess: AppColors.horizonDarkOwed,
    colorDanger: AppColors.horizonDarkOwe,
    colorWarning: AppColors.horizonDarkWarn,
    textPrimary: AppColors.horizonDarkInk,
    textSecondary: AppColors.horizonDarkInk2,
    textMuted: AppColors.horizonDarkMute,
    tones: BentoTones.horizonDark,
    ctaBg: AppColors.horizonDarkBlue,
    ctaFg: AppColors.horizonDarkGround,
    shadowBase: const Color(0xFF000000),
    headerStart: AppColors.horizonDarkHero,
    headerEnd: AppColors.horizonDarkGround,
    radiusSm: 12,
    radiusMd: 16,
    radiusLg: 20,
    horizon: true,
  );

  /// Horizon on pure black: the dark set with a black ground.
  static final AppTokens horizonAmoled = horizonDark.copyWith(
    bgPage: AppColors.amoledBgPage,
    bgApp: AppColors.amoledBgApp,
    bgSurface: const Color(0xFF0B0F1A),
    bgSurfaceHover: const Color(0xFF131A2B),
    borderColor: const Color(0xFF1C2438),
    headerEnd: const Color(0xFF000000),
  );

  /// Horizon layouts with Calm Passport teal colour profile (`enableHorizonUi` + `enableWebTealTheme`).
  static final AppTokens horizonTealLight = light.copyWith(
    primaryAccentLight: const Color(0xFFD6F0E6),
    ctaBg: AppColors.calmTeal,
    ctaFg: const Color(0xFFFFFFFF),
    radiusSm: 12,
    radiusMd: 16,
    radiusLg: 20,
    horizon: true,
    calmTeal: true,
  );

  /// Horizon dark layouts with Calm Passport night-green / bright-teal colour profile.
  static final AppTokens horizonTealDark = dark.copyWith(
    primaryAccentLight: const Color(0xFF17332C),
    radiusSm: 12,
    radiusMd: 16,
    radiusLg: 20,
    horizon: true,
    calmTeal: true,
  );

  /// Horizon AMOLED layouts with Calm Passport pure-black / teal colour profile.
  static final AppTokens horizonTealAmoled = horizonTealDark.copyWith(
    bgPage: AppColors.amoledBgPage,
    bgApp: AppColors.amoledBgApp,
    bgSurface: AppColors.amoledBgSurface,
    bgSurfaceHover: AppColors.amoledBgSurfaceHover,
    borderColor: AppColors.amoledBorder,
    tones: BentoTones.amoled,
    headerEnd: const Color(0xFF000000),
  );

  @override
  AppTokens copyWith({
    Color? bgPage,
    Color? bgApp,
    Color? bgSurface,
    Color? bgSurfaceHover,
    Color? borderColor,
    Color? borderFocus,
    Color? primaryAccent,
    Color? primaryAccentLight,
    Color? secondaryAccent,
    Color? accentOrange,
    Color? colorSuccess,
    Color? colorDanger,
    Color? colorWarning,
    Color? textPrimary,
    Color? textSecondary,
    Color? textMuted,
    BentoTones? tones,
    Color? ctaBg,
    Color? ctaFg,
    Color? shadowBase,
    Color? headerStart,
    Color? headerEnd,
    double? radiusSm,
    double? radiusMd,
    double? radiusLg,
    double? radiusFull,
    Duration? dur1,
    Duration? dur2,
    Duration? dur3,
    Curve? easeSpring,
    Curve? easeDecel,
    Curve? easeBounce,
    bool? calm,
    bool? horizon,
    bool? calmTeal,
  }) {
    return AppTokens(
      bgPage: bgPage ?? this.bgPage,
      bgApp: bgApp ?? this.bgApp,
      bgSurface: bgSurface ?? this.bgSurface,
      bgSurfaceHover: bgSurfaceHover ?? this.bgSurfaceHover,
      borderColor: borderColor ?? this.borderColor,
      borderFocus: borderFocus ?? this.borderFocus,
      primaryAccent: primaryAccent ?? this.primaryAccent,
      primaryAccentLight: primaryAccentLight ?? this.primaryAccentLight,
      secondaryAccent: secondaryAccent ?? this.secondaryAccent,
      accentOrange: accentOrange ?? this.accentOrange,
      colorSuccess: colorSuccess ?? this.colorSuccess,
      colorDanger: colorDanger ?? this.colorDanger,
      colorWarning: colorWarning ?? this.colorWarning,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      textMuted: textMuted ?? this.textMuted,
      tones: tones ?? this.tones,
      ctaBg: ctaBg ?? this.ctaBg,
      ctaFg: ctaFg ?? this.ctaFg,
      shadowBase: shadowBase ?? this.shadowBase,
      headerStart: headerStart ?? this.headerStart,
      headerEnd: headerEnd ?? this.headerEnd,
      radiusSm: radiusSm ?? this.radiusSm,
      radiusMd: radiusMd ?? this.radiusMd,
      radiusLg: radiusLg ?? this.radiusLg,
      radiusFull: radiusFull ?? this.radiusFull,
      dur1: dur1 ?? this.dur1,
      dur2: dur2 ?? this.dur2,
      dur3: dur3 ?? this.dur3,
      easeSpring: easeSpring ?? this.easeSpring,
      easeDecel: easeDecel ?? this.easeDecel,
      easeBounce: easeBounce ?? this.easeBounce,
      calm: calm ?? this.calm,
      horizon: horizon ?? this.horizon,
      calmTeal: calmTeal ?? this.calmTeal,
    );
  }

  @override
  AppTokens lerp(ThemeExtension<AppTokens>? other, double t) {
    if (other is! AppTokens) return this;
    return AppTokens(
      bgPage: Color.lerp(bgPage, other.bgPage, t) ?? bgPage,
      bgApp: Color.lerp(bgApp, other.bgApp, t) ?? bgApp,
      bgSurface: Color.lerp(bgSurface, other.bgSurface, t) ?? bgSurface,
      bgSurfaceHover: Color.lerp(bgSurfaceHover, other.bgSurfaceHover, t) ?? bgSurfaceHover,
      borderColor: Color.lerp(borderColor, other.borderColor, t) ?? borderColor,
      borderFocus: Color.lerp(borderFocus, other.borderFocus, t) ?? borderFocus,
      primaryAccent: Color.lerp(primaryAccent, other.primaryAccent, t) ?? primaryAccent,
      primaryAccentLight: Color.lerp(primaryAccentLight, other.primaryAccentLight, t) ?? primaryAccentLight,
      secondaryAccent: Color.lerp(secondaryAccent, other.secondaryAccent, t) ?? secondaryAccent,
      accentOrange: Color.lerp(accentOrange, other.accentOrange, t) ?? accentOrange,
      colorSuccess: Color.lerp(colorSuccess, other.colorSuccess, t) ?? colorSuccess,
      colorDanger: Color.lerp(colorDanger, other.colorDanger, t) ?? colorDanger,
      colorWarning: Color.lerp(colorWarning, other.colorWarning, t) ?? colorWarning,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t) ?? textPrimary,
      textSecondary: Color.lerp(textSecondary, other.textSecondary, t) ?? textSecondary,
      textMuted: Color.lerp(textMuted, other.textMuted, t) ?? textMuted,
      tones: BentoTones.lerp(tones, other.tones, t),
      ctaBg: Color.lerp(ctaBg, other.ctaBg, t) ?? ctaBg,
      ctaFg: Color.lerp(ctaFg, other.ctaFg, t) ?? ctaFg,
      shadowBase: Color.lerp(shadowBase, other.shadowBase, t) ?? shadowBase,
      headerStart: Color.lerp(headerStart, other.headerStart, t) ?? headerStart,
      headerEnd: Color.lerp(headerEnd, other.headerEnd, t) ?? headerEnd,
      radiusSm: radiusSm,
      radiusMd: radiusMd,
      radiusLg: radiusLg,
      radiusFull: radiusFull,
      dur1: dur1,
      dur2: dur2,
      dur3: dur3,
      easeSpring: easeSpring,
      easeDecel: easeDecel,
      easeBounce: easeBounce,
      calm: t < 0.5 ? calm : other.calm,
      horizon: t < 0.5 ? horizon : other.horizon,
      calmTeal: t < 0.5 ? calmTeal : other.calmTeal,
    );
  }
}

extension AppTokensContext on BuildContext {
  AppTokens get tokens => Theme.of(this).extension<AppTokens>() ?? AppTokens.light;
}
