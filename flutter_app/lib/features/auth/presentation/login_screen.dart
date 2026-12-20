import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../data/auth/social_auth.dart';
import '../../../domain/logic/flag_defaults.g.dart';
import '../../../data/providers.dart';
import '../../../domain/repositories/repositories.dart';
import '../../../l10n/l10n_ext.dart';
import '../../admin/admin_mode.dart';
import '../../../shared/theme/app_colors.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_surface.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../application/auth_messages.dart';
import '../application/social_sign_in.dart';
import '../../../shared/theme/app_theme.dart';
import '../../expenses/presentation/widgets/settle_ticket.dart' show TicketBarcode;
import 'boarding_login_widgets.dart';
import 'join_code_boxes.dart';
import 'web_login_widgets.dart';

/// Whether the superadmin "signup_gate" is closing new sign-ins.
final signInsPausedProvider = FutureProvider.autoDispose<bool>(
  (ref) => ref.watch(authRepositoryProvider).signInsPaused(),
);

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  bool _showAdmin = false;

  /// Staff page, "Forgot?" mode: ask for the email and send a reset link without leaving the page.
  bool _forgot = false;
  String? _notice;
  bool _busy = false;
  String? _error;

  /// Debug builds only: the raw exception, so a misconfigured OAuth client is diagnosable on-device.
  String? _detail;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  /// Runs an auth action: spinner, error banner, and nothing on success
  /// because the router redirects once the session exists.
  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
      _detail = null;
    });
    try {
      await action();
    } on AuthException catch (e) {
      if (mounted) {
        setState(() {
          _error = authErrorMessage(e.failure, context.l10n);
          _detail = kDebugMode ? '$e' : null;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = context.l10n.authErrorGeneric;
          _detail = kDebugMode ? '$e' : null;
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submitSuperadmin() async {
    final email = _email.text.trim();
    if (email.isEmpty || _password.text.isEmpty) {
      setState(() => _error = context.l10n.authErrorEmailRequired);
      return;
    }
    final repo = ref.read(authRepositoryProvider);
    // Admin mode goes on BEFORE the sign-in: once the session exists the router leaves this screen,
    // which disposes it, so anything after the await could no longer touch `ref`.
    final adminMode = ref.read(adminModeProvider.notifier)..set(true);
    await _run(() async {
      try {
        await repo.signInAsSuperadmin(email, _password.text);
      } catch (_) {
        adminMode.set(false);
        rethrow;
      }
    });
  }

  Future<void> _google() => _run(() => signInWithGoogle(ref));

  Future<void> _apple() => _run(() => signInWithApple(ref));

  void _showStaff(bool show) => setState(() {
    _showAdmin = show;
    _forgot = false;
    _error = null;
    _detail = null;
    _notice = null;
  });

  void _showForgot(bool show) => setState(() {
    _forgot = show;
    _error = null;
    _detail = null;
    _notice = null;
  });

  Future<void> _sendReset() async {
    final email = _email.text.trim();
    if (email.isEmpty) {
      setState(() => _error = context.l10n.authErrorEmailRequired);
      return;
    }
    final repo = ref.read(authRepositoryProvider);
    setState(() => _notice = null);
    await _run(() async {
      await repo.resetPassword(email);
      if (mounted) setState(() => _notice = 'If $email is registered, a reset link has been sent.');
    });
  }

  void _goJoin(String raw) {
    final code = raw.trim().toUpperCase();
    if (code.length == 6) context.go('/join/$code');
  }

  /// The boarding-gate login: day's destination photo above, a torn-ticket sheet below with the boarding
  /// actions. Same sign-in, join-by-code and staff paths as the classic layout.
  Widget _buildBoarding(BuildContext context, {required bool paused, required bool apple}) {
    final l10n = context.l10n;
    const white = Colors.white;
    Widget chip(IconData icon, String label) => Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: context.tokens.heroDeep.withValues(alpha: 0.62),
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15, color: context.tokens.accentOrange),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: white, fontSize: 12.5, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
    final hero = SafeArea(
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 36, 24, 24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
              decoration: BoxDecoration(
                color: context.tokens.heroDeep.withValues(alpha: 0.62),
                borderRadius: BorderRadius.circular(99),
                border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.wb_sunny_rounded, size: 14, color: context.tokens.accentOrange),
                  const SizedBox(width: 7),
                  Flexible(
                    child: Text(
                      l10n.loginEdition.toUpperCase(),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: AppTypography.fontMono,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.4,
                        color: context.tokens.accentOnDarkLight,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const Spacer(),
            const Text(
              'Trip Tracker',
              key: Key('boarding-title'),
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: AppTypography.fontSerif,
                fontSize: 48,
                fontWeight: FontWeight.w800,
                height: 1.05,
                color: white,
                shadows: [Shadow(color: Color(0x66000000), blurRadius: 16)],
              ),
            ),
            const SizedBox(height: 12),
            Text(
              l10n.loginTagline,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 15, height: 1.4, color: Colors.white70),
            ),
            const SizedBox(height: 16),
            // One quiet capability chip — ticket stub below owns Google/Apple.
            chip(Icons.balance_rounded, l10n.loginChipSplits),
            const Spacer(),
          ],
        ),
      ),
    );
    final sheet = Theme(
      data: AppTheme.dark(),
      child: Builder(
        builder: (context) => Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const ScallopEdge(),
            Container(
              width: double.infinity,
              color: boardingSheet,
              padding: EdgeInsets.fromLTRB(22, 6, 22, 14 + MediaQuery.paddingOf(context).bottom),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              l10n.loginPassenger.toUpperCase(),
                              style: const TextStyle(
                                fontFamily: AppTypography.fontMono,
                                fontSize: 11,
                                letterSpacing: 1.4,
                                color: Colors.white54,
                              ),
                            ),
                            Text(
                              l10n.loginPassengerYou,
                              style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: white),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      // Non-flex so STATUS / Not signed in hug the right edge (not a 50/50 Flexible half).
                      Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            l10n.loginStatus.toUpperCase(),
                            textAlign: TextAlign.end,
                            style: const TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontSize: 11,
                              letterSpacing: 1.4,
                              color: Colors.white54,
                            ),
                          ),
                          Text(
                            l10n.loginNotSignedIn,
                            textAlign: TextAlign.end,
                            style: const TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontSize: 12.5,
                              color: Colors.white60,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  if (paused)
                    _Banner(
                      key: const Key('paused-banner'),
                      text: l10n.authSignInsPaused,
                      color: context.tokens.accentOrange,
                    ),
                  if (_error != null)
                    _Banner(key: const Key('error-banner'), text: _error!, color: context.tokens.oweOnDark),
                  if (_detail != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: SelectableText(
                        _detail!,
                        key: const Key('error-detail'),
                        style: const TextStyle(fontSize: 11, color: Colors.white38),
                      ),
                    ),
                  _BoardButton(
                    key: const Key('board-google'),
                    label: l10n.loginBoardGoogle,
                    leading: const GoogleGlyph(),
                    onPressed: (paused || _busy) ? null : _google,
                    busy: _busy,
                  ),
                  if (apple) ...[
                    const SizedBox(height: 10),
                    _BoardButton(
                      key: const Key('board-apple'),
                      label: l10n.loginBoardApple,
                      leading: const Icon(Icons.apple, color: Colors.white),
                      dark: true,
                      onPressed: (paused || _busy) ? null : _apple,
                    ),
                  ],
                  const SizedBox(height: 12),
                  Wrap(
                    alignment: WrapAlignment.center,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(l10n.authLegal, style: const TextStyle(color: Colors.white54, fontSize: 12)),
                      TextButton(
                        style: TextButton.styleFrom(
                          minimumSize: const Size(0, 28),
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                        ),
                        onPressed: () => context.push('/terms'),
                        child: Text(l10n.authTerms, style: TextStyle(color: context.tokens.accentOnDark, fontSize: 12)),
                      ),
                      TextButton(
                        style: TextButton.styleFrom(
                          minimumSize: const Size(0, 28),
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                        ),
                        onPressed: () => context.push('/privacy'),
                        child: Text(
                          l10n.authPrivacy,
                          style: TextStyle(color: context.tokens.accentOnDark, fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  GateCodeField(controller: _code, onChanged: (_) => setState(() {}), onJoin: _goJoin),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      const SizedBox(width: 86, child: TicketBarcode(seed: 'trip-tracker-gate', height: 22)),
                      const Spacer(),
                      TextButton(
                        key: const Key('superadmin-toggle'),
                        onPressed: _busy
                            ? null
                            : () => setState(() {
                                _showAdmin = true;
                                _error = null;
                              }),
                        child: Text(
                          '${l10n.loginStaff} ›',
                          style: const TextStyle(color: Colors.white60, fontSize: 13, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
    return Scaffold(
      backgroundColor: boardingSheet,
      body: Stack(
        fit: StackFit.expand,
        children: [
          const BoardingBackdrop(),
          Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: CustomScrollView(
                keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                slivers: [
                  SliverFillRemaining(
                    hasScrollBody: false,
                    child: Column(
                      children: [
                        Expanded(child: hero),
                        sheet,
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Default product login: light itinerary-strip (Trip / Spend / Settle + Google).
  Widget _buildItineraryStrip(BuildContext context, {required bool paused, required bool apple}) {
    final l10n = context.l10n;
    const paper = Color(0xFFF7F6F2);
    const teal = AppColors.calmTeal;
    const tan = Color(0xFFB08A5A);
    const mute = AppColors.calmMute;

    Widget featureTile({
      required IconData icon,
      required Color iconBg,
      required Color iconFg,
      required String title,
      required String body,
    }) {
      return Expanded(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.calmLine),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(color: iconBg, borderRadius: BorderRadius.circular(11)),
                child: Icon(icon, size: 18, color: iconFg),
              ),
              const SizedBox(height: 8),
              Text(
                title,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: AppColors.calmInk,
                  height: 1.2,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                body,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 11.5, height: 1.35, color: mute),
              ),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: paper,
      body: _splitOnWide(
        context,
        SafeArea(
          child: SingleChildScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const _ItineraryRouteHero(),
                const SizedBox(height: 14),
                const Text.rich(
                  key: Key('itinerary-title'),
                  textAlign: TextAlign.center,
                  TextSpan(
                    style: TextStyle(
                      fontFamily: AppTypography.fontTitle,
                      fontSize: 32,
                      fontWeight: FontWeight.w800,
                      height: 1.1,
                      letterSpacing: -0.8,
                    ),
                    children: [
                      TextSpan(
                        text: 'Trip',
                        style: TextStyle(color: teal),
                      ),
                      TextSpan(text: ' '),
                      TextSpan(
                        text: 'Tracker',
                        style: TextStyle(color: tan),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Track trips. Split spends. Settle smart.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 13.5, height: 1.4, color: mute),
                ),
                const SizedBox(height: 12),
                Center(
                  child: Container(
                    width: 42,
                    height: 3,
                    decoration: BoxDecoration(color: teal, borderRadius: BorderRadius.circular(99)),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    featureTile(
                      icon: Icons.place_outlined,
                      iconBg: const Color(0xFFE4F3F0),
                      iconFg: teal,
                      title: 'Trip',
                      body: 'Plan stops & track the journey',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.account_balance_wallet_outlined,
                      iconBg: const Color(0xFFF4EBDD),
                      iconFg: const Color(0xFFA67C4A),
                      title: 'Spend',
                      body: 'Log & split in real time',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.groups_outlined,
                      iconBg: const Color(0xFFE4F3F0),
                      iconFg: teal,
                      title: 'Settle',
                      body: 'Close balances cleanly',
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    featureTile(
                      icon: Icons.ios_share_outlined,
                      iconBg: const Color(0xFFF4EBDD),
                      iconFg: const Color(0xFFA67C4A),
                      title: 'Invite',
                      body: 'Share a 6-digit join code',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.auto_awesome_outlined,
                      iconBg: const Color(0xFFE4F3F0),
                      iconFg: teal,
                      title: 'Offline',
                      body: 'Add spends with no signal',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.sync_outlined,
                      iconBg: const Color(0xFFF4EBDD),
                      iconFg: const Color(0xFFA67C4A),
                      title: 'Sync',
                      body: 'Everyone updates instantly',
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                if (paused)
                  _Banner(key: const Key('paused-banner'), text: l10n.authSignInsPaused, color: AppColors.calmWarn),
                if (_error != null) _Banner(key: const Key('error-banner'), text: _error!, color: AppColors.calmOwe),
                if (_detail != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: SelectableText(
                      _detail!,
                      key: const Key('error-detail'),
                      style: const TextStyle(fontSize: 11, color: mute),
                    ),
                  ),
                AppButton(
                  label: l10n.authContinueGoogle,
                  leading: const GoogleGlyph(size: 20),
                  isFullWidth: true,
                  onPressed: (paused || _busy) ? null : _google,
                ),
                if (apple) ...[
                  const SizedBox(height: 10),
                  AppButton(
                    label: l10n.authContinueApple,
                    icon: Icons.apple,
                    variant: AppButtonVariant.secondary,
                    isFullWidth: true,
                    onPressed: (paused || _busy) ? null : _apple,
                  ),
                ],
                const SizedBox(height: 10),
                Text(
                  l10n.authLegal,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: mute, fontSize: 12),
                ),
                Wrap(
                  alignment: WrapAlignment.center,
                  children: [
                    TextButton(
                      onPressed: () => context.push('/terms'),
                      child: Text(
                        l10n.authTerms,
                        style: const TextStyle(color: teal, fontSize: 12, fontWeight: FontWeight.w600),
                      ),
                    ),
                    TextButton(
                      onPressed: () => context.push('/privacy'),
                      child: Text(
                        l10n.authPrivacy,
                        style: const TextStyle(color: teal, fontSize: 12, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                AppTextField(
                  controller: _code,
                  hint: l10n.authTripCodeHint,
                  textInputAction: TextInputAction.go,
                  onSubmitted: _goJoin,
                  prefixIcon: const Icon(Icons.confirmation_number_outlined),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Plan better. Spend wiser. Travel more.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 11.5, color: Color(0xFF8A958F)),
                ),
                const SizedBox(height: 4),
                Center(
                  child: TextButton.icon(
                    key: const Key('superadmin-toggle'),
                    onPressed: _busy
                        ? null
                        : () => setState(() {
                            _showAdmin = true;
                            _error = null;
                          }),
                    icon: const Icon(Icons.person_outline_rounded, size: 16, color: mute),
                    label: const Text(
                      'Superadmin',
                      style: TextStyle(color: mute, fontSize: 13, fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// Superadmin Ops Deck — same itinerary shell as traveler (hero + brand + 6 tiles + form + Unlock).
  Widget _buildOpsDeck(BuildContext context) {
    final l10n = context.l10n;
    const paper = Color(0xFFF7F6F2);
    const teal = AppColors.calmTeal;
    const tan = Color(0xFFB08A5A);
    const mute = AppColors.calmMute;

    Widget featureTile({
      required IconData icon,
      required Color iconBg,
      required Color iconFg,
      required String title,
      required String body,
    }) {
      return Expanded(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.calmLine),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(color: iconBg, borderRadius: BorderRadius.circular(11)),
                child: Icon(icon, size: 18, color: iconFg),
              ),
              const SizedBox(height: 8),
              Text(
                title,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: AppColors.calmInk,
                  height: 1.2,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                body,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 11.5, height: 1.35, color: mute),
              ),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: paper,
      body: _splitOnWide(
        context,
        SafeArea(
          child: SingleChildScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const _ItineraryRouteHero(),
                const SizedBox(height: 14),
                const Text.rich(
                  key: Key('ops-deck-title'),
                  textAlign: TextAlign.center,
                  TextSpan(
                    style: TextStyle(
                      fontFamily: AppTypography.fontTitle,
                      fontSize: 32,
                      fontWeight: FontWeight.w800,
                      height: 1.1,
                      letterSpacing: -0.8,
                    ),
                    children: [
                      TextSpan(
                        text: 'Ops',
                        style: TextStyle(color: teal),
                      ),
                      TextSpan(text: ' '),
                      TextSpan(
                        text: 'Deck',
                        style: TextStyle(color: tan),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Staff credentials required',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 13.5, height: 1.4, color: mute),
                ),
                const SizedBox(height: 12),
                Center(
                  child: Container(
                    width: 42,
                    height: 3,
                    decoration: BoxDecoration(color: teal, borderRadius: BorderRadius.circular(99)),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    featureTile(
                      icon: Icons.shield_outlined,
                      iconBg: const Color(0xFFE4F3F0),
                      iconFg: teal,
                      title: 'Secure',
                      body: 'Encrypted staff access',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.person_outline_rounded,
                      iconBg: const Color(0xFFF4EBDD),
                      iconFg: const Color(0xFFA67C4A),
                      title: 'Roles',
                      body: 'Ops only for Superadmins',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.lock_outline_rounded,
                      iconBg: const Color(0xFFE4F3F0),
                      iconFg: teal,
                      title: 'Audit',
                      body: 'Actions leave a trail',
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    featureTile(
                      icon: Icons.auto_awesome_outlined,
                      iconBg: const Color(0xFFF4EBDD),
                      iconFg: const Color(0xFFA67C4A),
                      title: 'Flags',
                      body: 'Flip features live',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.settings_outlined,
                      iconBg: const Color(0xFFE4F3F0),
                      iconFg: teal,
                      title: 'Packs',
                      body: 'Ship Core / Trip / Pro',
                    ),
                    const SizedBox(width: 8),
                    featureTile(
                      icon: Icons.analytics_outlined,
                      iconBg: const Color(0xFFF4EBDD),
                      iconFg: const Color(0xFFA67C4A),
                      title: 'Triage',
                      body: 'Fleet health & bugs',
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                if (_error != null) _Banner(key: const Key('error-banner'), text: _error!, color: AppColors.calmOwe),
                if (_detail != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: SelectableText(
                      _detail!,
                      key: const Key('error-detail'),
                      style: const TextStyle(fontSize: 11, color: mute),
                    ),
                  ),
                AppCard(
                  key: const Key('superadmin-form'),
                  child: AutofillGroup(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        AppTextField(
                          controller: _email,
                          label: l10n.authEmail,
                          hint: l10n.authEmailHint,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          prefixIcon: const Icon(Icons.mail_outline_rounded),
                        ),
                        const SizedBox(height: 14),
                        AppTextField(
                          controller: _password,
                          label: l10n.authPassword,
                          obscureText: true,
                          textInputAction: TextInputAction.done,
                          onSubmitted: (_) => _submitSuperadmin(),
                          prefixIcon: const Icon(Icons.lock_outline_rounded),
                        ),
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton(
                            onPressed: () => context.push('/reset-password'),
                            child: Text(
                              l10n.authForgotPassword,
                              style: const TextStyle(color: teal, fontSize: 13, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                AppButton(
                  label: _busy ? 'Authenticating…' : 'Unlock Ops Deck',
                  icon: Icons.shield_outlined,
                  isLoading: _busy,
                  isFullWidth: true,
                  onPressed: _busy ? null : _submitSuperadmin,
                ),
                const SizedBox(height: 12),
                const Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.lock_outline_rounded, size: 12, color: Color(0xFF8A958F)),
                    SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        '256-bit encrypted · RLS protected',
                        style: TextStyle(fontSize: 11.5, color: Color(0xFF8A958F)),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Center(
                  child: TextButton(
                    key: const Key('ops-deck-back-traveler'),
                    onPressed: _busy
                        ? null
                        : () => setState(() {
                            _showAdmin = false;
                            _error = null;
                            _detail = null;
                          }),
                    child: const Text(
                      '← Traveler',
                      style: TextStyle(color: mute, fontSize: 13, fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _messages() => [
    if (_error != null) _Banner(key: const Key('error-banner'), text: _error!, color: AppColors.calmOwe),
    if (_detail != null)
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: SelectableText(
          _detail!,
          key: const Key('error-detail'),
          style: const TextStyle(fontSize: 11, color: AppColors.calmMute),
        ),
      ),
  ];

  /// Traveler sign-in — Stitch Option B: Live Trip Preview First (`node_307321012006520021`).
  Widget _buildWebTraveler(BuildContext context, {required bool paused, required bool apple}) {
    final l10n = context.l10n;
    const linkStyle = TextStyle(
      color: AppColors.calmTeal,
      fontSize: 12,
      fontWeight: FontWeight.w600,
    );
    return Scaffold(
      backgroundColor: AppColors.calmPaper,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final header = Row(
              children: [
                Container(
                  width: 28,
                  height: 28,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.calmNight,
                    borderRadius: BorderRadius.circular(9),
                  ),
                  child: const Icon(Icons.explore_outlined, size: 16, color: AppColors.calmPaper),
                ),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Trip Tracker',
                    key: Key('itinerary-title'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontFamily: AppTypography.fontSerif,
                      fontSize: 20,
                      fontWeight: FontWeight.w700,
                      color: AppColors.calmInk,
                      letterSpacing: -0.3,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: AppColors.calmLine),
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      SizedBox(
                        width: 6,
                        height: 6,
                        child: DecoratedBox(
                          decoration: BoxDecoration(color: AppColors.calmRunway, shape: BoxShape.circle),
                        ),
                      ),
                      SizedBox(width: 5),
                      Text(
                        'PASSPORT',
                        style: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.6,
                          color: AppColors.calmMute,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
            const headline = Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Travel together.\nSettle in seconds.',
                  textAlign: TextAlign.left,
                  style: TextStyle(
                    fontFamily: AppTypography.fontTitle,
                    fontSize: 30,
                    fontWeight: FontWeight.w800,
                    height: 1.08,
                    letterSpacing: -0.7,
                    color: AppColors.calmInk,
                  ),
                ),
                SizedBox(height: 6),
                Text(
                  'Shared expenses, live splits, and calm balances — even offline.',
                  style: TextStyle(
                    fontFamily: AppTypography.fontBody,
                    fontSize: 14,
                    height: 1.4,
                    color: AppColors.calmMute,
                  ),
                ),
              ],
            );
            final authControls = Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (paused)
                  _Banner(key: const Key('paused-banner'), text: l10n.authSignInsPaused, color: AppColors.calmWarn),
                ..._messages(),
                AppButton(
                  label: l10n.authContinueGoogle,
                  leading: const _GoogleBadge(),
                  isFullWidth: true,
                  onPressed: (paused || _busy) ? null : _google,
                ),
                if (apple) ...[
                  const SizedBox(height: 10),
                  AppButton(
                    label: l10n.authContinueApple,
                    icon: Icons.apple,
                    variant: AppButtonVariant.secondary,
                    isFullWidth: true,
                    onPressed: (paused || _busy) ? null : _apple,
                  ),
                ],
                const SizedBox(height: 16),
                const Text(
                  'HAVE A TRIP CODE?',
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.9,
                    color: AppColors.calmMute,
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Expanded(
                      child: JoinCodeBoxes(controller: _code, onSubmitted: _goJoin),
                    ),
                    const SizedBox(width: 8),
                    ValueListenableBuilder<TextEditingValue>(
                      valueListenable: _code,
                      builder: (context, value, _) => FilledButton(
                        key: const Key('join-code-button'),
                        onPressed: value.text.length == joinCodeLength ? () => _goJoin(_code.text) : null,
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.calmTeal,
                          foregroundColor: Colors.white,
                          disabledBackgroundColor: AppColors.calmLine,
                          disabledForegroundColor: AppColors.calmMute,
                          minimumSize: const Size(64, 48),
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          shape: const StadiumBorder(),
                        ),
                        child: const Text('Join', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  alignment: WrapAlignment.center,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(l10n.authLegal, style: const TextStyle(color: AppColors.calmMute, fontSize: 11.5)),
                    TextButton(
                      style: TextButton.styleFrom(
                        minimumSize: const Size(0, 32),
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                      ),
                      onPressed: () => context.push('/terms'),
                      child: Text(l10n.authTerms, style: linkStyle),
                    ),
                    TextButton(
                      style: TextButton.styleFrom(
                        minimumSize: const Size(0, 32),
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                      ),
                      onPressed: () => context.push('/privacy'),
                      child: Text(l10n.authPrivacy, style: linkStyle),
                    ),
                  ],
                ),
                const Divider(height: 16, color: AppColors.calmLine),
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Works offline · Free for groups',
                        style: TextStyle(
                          fontFamily: AppTypography.fontBody,
                          fontSize: 12,
                          color: AppColors.calmMute,
                        ),
                      ),
                    ),
                    Semantics(
                      label: 'Staff sign in',
                      button: true,
                      excludeSemantics: true,
                      onTap: _busy ? null : () => _showStaff(true),
                      child: TextButton(
                        key: const Key('superadmin-toggle'),
                        onPressed: _busy ? null : () => _showStaff(true),
                        style: TextButton.styleFrom(
                          minimumSize: const Size(48, 48),
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          foregroundColor: AppColors.calmMute,
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.lock_outline_rounded, size: 13),
                            SizedBox(width: 4),
                            Text(
                              'Staff',
                              style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                            ),
                            Icon(Icons.chevron_right_rounded, size: 14),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            );
            if (constraints.maxWidth >= 900) {
              return Center(
                child: ConstrainedBox(
                  key: const Key('login-two-column'),
                  constraints: const BoxConstraints(maxWidth: 960),
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(32),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              header,
                              const SizedBox(height: 28),
                              const _OptionBLivePreviewCard(),
                              const SizedBox(height: 24),
                              headline,
                            ],
                          ),
                        ),
                        const SizedBox(width: 48),
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.all(28),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(24),
                              border: Border.all(color: AppColors.calmLine),
                            ),
                            child: authControls,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }
            return Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 460),
                child: SingleChildScrollView(
                  keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                  padding: const EdgeInsets.fromLTRB(20, 14, 20, 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      header,
                      const SizedBox(height: 18),
                      const _OptionBLivePreviewCard(),
                      const SizedBox(height: 20),
                      headline,
                      const SizedBox(height: 18),
                      authControls,
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  /// Staff (Ops Deck) sign-in — Stitch `node_13017973358439081739`.
  Widget _buildWebStaff(BuildContext context) {
    final emailField = AppTextField(
      controller: _email,
      label: 'Work email',
      hint: 'admin@triptracker.local',
      keyboardType: TextInputType.emailAddress,
      textInputAction: _forgot ? TextInputAction.send : TextInputAction.next,
      onSubmitted: _forgot ? (_) => _sendReset() : null,
    );
    return Scaffold(
      backgroundColor: AppColors.calmPaper,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      key: const Key('ops-deck-back-traveler'),
                      onPressed: _busy ? null : () => _showStaff(false),
                      style: TextButton.styleFrom(
                        minimumSize: const Size(48, 48),
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                        foregroundColor: AppColors.calmInk2,
                      ),
                      icon: const Icon(Icons.arrow_back_rounded, size: 18),
                      label: const Text(
                        'Back to traveler sign-in',
                        style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
                    decoration: BoxDecoration(
                      color: AppColors.calmNight,
                      borderRadius: BorderRadius.circular(24),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 7,
                              height: 7,
                              decoration: const BoxDecoration(color: Color(0xFF4ADE9A), shape: BoxShape.circle),
                            ),
                            const SizedBox(width: 7),
                            const Text(
                              'OPS DECK · RESTRICTED ACCESS',
                              style: TextStyle(
                                fontFamily: AppTypography.fontMono,
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.9,
                                color: Color(0xFFB8EBD8),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        const Text(
                          'Staff sign in',
                          key: Key('ops-deck-title'),
                          style: TextStyle(
                            fontFamily: AppTypography.fontTitle,
                            fontSize: 28,
                            fontWeight: FontWeight.w800,
                            letterSpacing: -0.6,
                            color: AppColors.calmPaper,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Routes directly to the Superadmin dashboard.',
                          style: TextStyle(
                            fontFamily: AppTypography.fontBody,
                            fontSize: 13.5,
                            color: AppColors.calmPaper.withValues(alpha: 0.78),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    key: const Key('superadmin-form'),
                    padding: const EdgeInsets.fromLTRB(18, 18, 18, 20),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(color: AppColors.calmLine),
                    ),
                    child: AutofillGroup(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          ..._messages(),
                          if (_notice != null)
                            _Banner(key: const Key('notice-banner'), text: _notice!, color: AppColors.calmOwed),
                          emailField,
                          if (!_forgot) ...[
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                const Expanded(child: AppFieldLabel('Password')),
                                TextButton(
                                  key: const Key('staff-forgot'),
                                  onPressed: _busy ? null : () => _showForgot(true),
                                  style: TextButton.styleFrom(minimumSize: const Size(48, 44)),
                                  child: const Text(
                                    'Forgot?',
                                    style: TextStyle(
                                      color: AppColors.calmTeal,
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            Semantics(
                              label: 'Password',
                              child: AppTextField(
                                controller: _password,
                                hint: '••••••••••••',
                                obscureText: true,
                                textInputAction: TextInputAction.done,
                                onSubmitted: (_) => _submitSuperadmin(),
                              ),
                            ),
                          ],
                          const SizedBox(height: 18),
                          if (!_forgot)
                            AppButton(
                              label: _busy ? 'Authenticating…' : 'Sign in to Ops Deck',
                              icon: Icons.shield_outlined,
                              isFullWidth: true,
                              onPressed: _busy ? null : _submitSuperadmin,
                            )
                          else
                            Row(
                              children: [
                                Expanded(
                                  child: AppButton(
                                    label: 'Back',
                                    variant: AppButtonVariant.secondary,
                                    isFullWidth: true,
                                    onPressed: _busy ? null : () => _showForgot(false),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: AppButton(
                                    label: _busy ? 'Sending…' : 'Send reset link',
                                    isFullWidth: true,
                                    onPressed: _busy ? null : _sendReset,
                                  ),
                                ),
                              ],
                            ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.lock_outline_rounded, size: 13, color: AppColors.calmMute),
                      SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          'Encrypted staff session · Superadmin role required.',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 12, color: AppColors.calmMute),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final paused = ref.watch(signInsPausedProvider).value ?? false;
    final apple = ref.watch(socialAuthProvider).appleAvailable;
    final webStyle =
        ref.watch(flagProvider(('enableLoginRefresh', null))).value ??
        (defaultFeatureFlags['enableLoginRefresh'] ?? false);
    final boarding = ref.watch(boardingLoginProvider);
    if (_showAdmin) {
      if (!webStyle) return _buildOpsDeck(context);
      return Theme(
        data: webLoginTheme(),
        child: Builder(builder: _buildWebStaff),
      );
    }
    if (boarding) return _buildBoarding(context, paused: paused, apple: apple);
    if (!webStyle) return _buildItineraryStrip(context, paused: paused, apple: apple);
    return Theme(
      data: webLoginTheme(),
      child: Builder(
        builder: (context) => _buildWebTraveler(context, paused: paused, apple: apple),
      ),
    );
  }
}

class _OptionBLivePreviewCard extends StatelessWidget {
  const _OptionBLivePreviewCard();

  @override
  Widget build(BuildContext context) {
    Widget miniAvatar(String letter, Color bg) => Container(
      width: 24,
      height: 24,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: bg,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.calmNight, width: 1.5),
      ),
      child: Text(
        letter,
        style: const TextStyle(color: Colors.white, fontSize: 10.5, fontWeight: FontWeight.w700),
      ),
    );
    Widget previewRow({
      required Color bg,
      required Color fg,
      required IconData icon,
      required String title,
      required String sub,
      required String amount,
    }) => Row(
      children: [
        Container(
          width: 34,
          height: 34,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
          child: Icon(icon, size: 17, color: fg),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.calmInk),
              ),
              Text(sub, style: const TextStyle(fontSize: 11, color: AppColors.calmMute)),
            ],
          ),
        ),
        Text(
          amount,
          style: const TextStyle(
            fontFamily: AppTypography.fontMono,
            fontFeatures: AppTypography.tabularFigures,
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: AppColors.calmInk,
          ),
        ),
      ],
    );
    return ExcludeSemantics(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: AppColors.calmLine),
          boxShadow: [
            BoxShadow(
              color: AppColors.calmInk.withValues(alpha: 0.06),
              blurRadius: 20,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
              decoration: BoxDecoration(
                color: AppColors.calmNight,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'GOA ESCAPE · DEC 12–16',
                          style: TextStyle(
                            fontFamily: AppTypography.fontMono,
                            fontSize: 9.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.7,
                            color: Color(0xFFB8EBD8),
                          ),
                        ),
                        SizedBox(height: 3),
                        Text(
                          'Owed to you',
                          style: TextStyle(fontSize: 11.5, color: Color(0xFF9DDEBC), fontWeight: FontWeight.w600),
                        ),
                        Text(
                          '₹ 1,240.00',
                          style: TextStyle(
                            fontFamily: AppTypography.fontMono,
                            fontFeatures: AppTypography.tabularFigures,
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            letterSpacing: -0.4,
                            color: AppColors.calmPaper,
                          ),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(
                    width: 58,
                    height: 24,
                    child: Stack(
                      children: [
                        Positioned(left: 0, child: miniAvatar('R', const Color(0xFF0E6B5E))),
                        Positioned(left: 16, child: miniAvatar('A', const Color(0xFF8A3F1C))),
                        Positioned(left: 32, child: miniAvatar('K', const Color(0xFF285A80))),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            previewRow(
              bg: const Color(0xFFFFDCC8),
              fg: const Color(0xFF8A3F1C),
              icon: Icons.restaurant_rounded,
              title: 'Thalassa Dinner',
              sub: 'You paid · Split 3 ways',
              amount: '₹ 3,200',
            ),
            const Divider(height: 16, color: AppColors.calmLine),
            previewRow(
              bg: const Color(0xFFD6E8F6),
              fg: const Color(0xFF285A80),
              icon: Icons.bed_rounded,
              title: 'Beach Villa Stay',
              sub: 'Ananya paid · 4 nights',
              amount: '₹ 8,400',
            ),
          ],
        ),
      ),
    );
  }
}

class _GoogleBadge extends StatelessWidget {
  const _GoogleBadge();

  @override
  Widget build(BuildContext context) => const DecoratedBox(
    decoration: BoxDecoration(color: Colors.white, shape: BoxShape.circle),
    child: Padding(padding: EdgeInsets.all(3), child: GoogleGlyph(size: 18)),
  );
}

class _ItineraryRouteHero extends StatelessWidget {
  const _ItineraryRouteHero();

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('itinerary-route-hero'),
      height: 180,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFE8F6F4), Color(0xFFD2EBE7)],
        ),
      ),
      child: CustomPaint(painter: _RouteStripPainter(), child: const SizedBox.expand()),
    );
  }
}

class _RouteStripPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final hill = Paint()..color = const Color(0xFFB7D9D2).withValues(alpha: 0.9);
    final hill2 = Paint()..color = const Color(0xFF9FCDC4);
    final pathPaint = Paint()
      ..color = const Color(0xFFC4A882)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round;
    final pin = Paint()..color = AppColors.calmTeal;

    final p1 = Path()
      ..moveTo(0, h * 0.72)
      ..quadraticBezierTo(w * 0.25, h * 0.5, w * 0.5, h * 0.62)
      ..quadraticBezierTo(w * 0.75, h * 0.52, w, h * 0.68)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(p1, hill);

    final p2 = Path()
      ..moveTo(0, h * 0.8)
      ..quadraticBezierTo(w * 0.35, h * 0.65, w * 0.7, h * 0.74)
      ..quadraticBezierTo(w * 0.88, h * 0.7, w, h * 0.76)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(p2, hill2);

    final dash = Path()
      ..moveTo(w * 0.08, h * 0.72)
      ..cubicTo(w * 0.22, h * 0.55, w * 0.38, h * 0.78, w * 0.5, h * 0.62)
      ..cubicTo(w * 0.62, h * 0.5, w * 0.78, h * 0.7, w * 0.92, h * 0.58);
    canvas.drawPath(
      dash,
      pathPaint
        ..strokeWidth = 5
        ..color = const Color(0xFFC4A882),
    );

    void stop(double x, double y, String label) {
      canvas.drawCircle(Offset(x, y), 6, pin);
      final tp = TextPainter(
        text: TextSpan(
          text: label,
          style: const TextStyle(color: AppColors.calmTeal, fontSize: 11, fontWeight: FontWeight.w700),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(x - tp.width / 2, y - 28));
    }

    stop(w * 0.16, h * 0.7, 'Delhi');
    stop(w * 0.5, h * 0.62, 'Manali');
    stop(w * 0.84, h * 0.58, 'Shimla');
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _Banner extends StatelessWidget {
  const _Banner({required this.text, required this.color, super.key});
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 16),
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(12),
      border: Border.all(color: color.withValues(alpha: 0.4)),
    ),
    child: Text(text, style: TextStyle(color: color, fontSize: 13, height: 1.4)),
  );
}

/// Window width from which sign-in becomes a two-pane landing (board 08).
const double _kSplitBreakpoint = 1024;

/// Desktop landing: Night Sky pitch on the left, the sign-in form on the right.
Widget _splitOnWide(BuildContext context, Widget form) {
  if (MediaQuery.sizeOf(context).width < _kSplitBreakpoint) return form;
  return Row(
    children: [
      Expanded(
        child: DecoratedBox(
          key: const Key('login-hero'),
          decoration: BoxDecoration(color: context.tokens.tones.mint.bg),
          child: Padding(
            padding: const EdgeInsets.all(56),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.end,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // ponytail: English-only pitch until the ARB files are regenerated.
                Text(
                  'Plan it.\nSplit it.\nRemember it.',
                  style: TextStyle(
                    fontFamily: AppTypography.fontTitle,
                    fontSize: 56,
                    height: 1.02,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -1.5,
                    color: context.tokens.textPrimary,
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  'The shared wallet for every trip with friends: expenses, passes and memories in one place.',
                  style: TextStyle(fontSize: 17, color: context.tokens.textSecondary, height: 1.4),
                ),
              ],
            ),
          ),
        ),
      ),
      Expanded(
        child: Center(
          child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 460), child: form),
        ),
      ),
    ],
  );
}

/// A big pill action on the dark boarding sheet: white (primary) or outlined dark.
class _BoardButton extends StatelessWidget {
  const _BoardButton({
    required this.label,
    required this.leading,
    required this.onPressed,
    this.dark = false,
    this.busy = false,
    super.key,
  });

  final String label;
  final Widget leading;
  final VoidCallback? onPressed;
  final bool dark;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final fg = dark ? Colors.white : context.tokens.inkOnLight;
    return Opacity(
      opacity: onPressed == null && !busy ? 0.5 : 1,
      child: Material(
        color: dark ? Colors.transparent : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: dark ? BorderSide(color: Colors.white.withValues(alpha: 0.35)) : BorderSide.none,
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: onPressed,
          child: SizedBox(
            height: 56,
            child: Center(
              child: busy
                  ? SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: fg))
                  : Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        leading,
                        const SizedBox(width: 12),
                        Flexible(
                          child: Text(
                            label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(color: fg, fontSize: 16, fontWeight: FontWeight.w800),
                          ),
                        ),
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}
