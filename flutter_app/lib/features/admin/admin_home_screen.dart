import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/platform/external_launcher.dart';
import '../../data/providers.dart';
import '../../l10n/l10n_ext.dart';
import '../../shared/theme/app_colors.dart';
import '../../shared/theme/app_tokens.dart';
import '../../shared/theme/app_typography.dart';
import '../../shared/widgets/app_sheet.dart';
import 'admin_mode.dart';
import 'ops_deck_link.dart';
import 'presentation/bug_ledger_page.dart';
import 'presentation/flags_page.dart';
import 'presentation/more_page.dart';
import 'presentation/overview_page.dart';
import 'presentation/trips_page.dart';
import 'presentation/users_page.dart';

/// The web Ops Deck still has Analytics, Audit and Tools; the app hands the session over to it for those.
/// This is the EC2 deployment (deploy-ec2.yml), built with the real Supabase project. The GitHub Pages copy is a
/// dummy build and can never sign anyone in. Override per build with `--dart-define=WEB_APP_URL=...`.
const _webAppUrl = String.fromEnvironment('WEB_APP_URL', defaultValue: 'https://trip-tracker.blackmaroon.in/');

/// The native Superadmin portal a superadmin lands on after the admin sign-in: Executive Paper Console with a
/// clean 5-slot floating pill dock (`Overview | Bugs | Users | Trips | Flags`). `More`, `Open web Ops Deck`, and
/// `Sign out` live in the header bar so navigation never crowds 6 tabs.
class AdminHomeScreen extends ConsumerStatefulWidget {
  const AdminHomeScreen({super.key});

  @override
  ConsumerState<AdminHomeScreen> createState() => _AdminHomeScreenState();
}

class _AdminHomeScreenState extends ConsumerState<AdminHomeScreen> {
  int _tab = 0;

  static const _titles = ['Overview', 'Bugs', 'Users', 'Trips', 'Flags'];
  static const _icons = [
    (Icons.dashboard_outlined, Icons.dashboard_rounded),
    (Icons.bug_report_outlined, Icons.bug_report_rounded),
    (Icons.people_outline_rounded, Icons.people_alt_rounded),
    (Icons.luggage_outlined, Icons.luggage_rounded),
    (Icons.flag_outlined, Icons.flag_rounded),
  ];

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final t = context.tokens;
    final email = ref.watch(authRepositoryProvider).currentUser?.email;
    final pages = <Widget>[
      OverviewPage(onGo: (i) => setState(() => _tab = i)),
      const BugLedgerPage(),
      const UsersPage(),
      const TripsPage(),
      const FlagsPage(),
    ];
    return Scaffold(
      key: const Key('admin-portal'),
      backgroundColor: t.bgPage,
      extendBody: false,
      appBar: AppBar(
        backgroundColor: t.bgPage,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        titleSpacing: 16,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${l10n.adminTitle} · ${_titles[_tab]}',
              style: TextStyle(
                fontFamily: AppTypography.fontTitle,
                fontWeight: FontWeight.w800,
                fontSize: 19,
                letterSpacing: -0.3,
                color: t.textPrimary,
              ),
            ),
            if (email != null)
              Text(
                email,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: AppTypography.fontMono,
                  fontSize: 11,
                  color: t.textMuted,
                ),
              ),
          ],
        ),
        actions: [
          IconButton(
            key: const Key('admin-more-tools'),
            tooltip: 'More tools',
            icon: const Icon(Icons.tune_rounded, size: 21),
            onPressed: () => AppSheet.show<void>(
              context: context,
              title: 'Ops Deck · More',
              builder: (_) => const SizedBox(height: 520, child: MorePage()),
            ),
          ),
          IconButton(
            key: const Key('admin-open-ops-deck'),
            tooltip: l10n.adminOpenOpsDeck,
            icon: const Icon(Icons.open_in_new_rounded, size: 20),
            onPressed: () async {
              // Hand the session to the web portal so the superadmin is not asked to sign in twice.
              final tokens = await ref.read(authRepositoryProvider).sessionTokens();
              await ref.read(externalLauncherProvider)(opsDeckUri(Uri.parse(_webAppUrl), tokens));
            },
          ),
          IconButton(
            key: const Key('admin-sign-out'),
            tooltip: l10n.adminSignOut,
            icon: const Icon(Icons.logout_rounded, size: 20),
            onPressed: () async {
              ref.read(adminModeProvider.notifier).set(false);
              await ref.read(authRepositoryProvider).signOut();
            },
          ),
        ],
      ),
      body: IndexedStack(index: _tab, children: pages),
      bottomNavigationBar: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
          child: Container(
            key: const Key('admin-nav'),
            height: 62,
            padding: const EdgeInsets.symmetric(horizontal: 6),
            decoration: BoxDecoration(
              color: t.bgSurface,
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: t.borderColor),
              boxShadow: [
                BoxShadow(
                  color: t.shadowBase.withValues(alpha: 0.08),
                  blurRadius: 16,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Row(
              children: [
                for (var i = 0; i < _titles.length; i++)
                  Expanded(
                    child: Semantics(
                      button: true,
                      selected: _tab == i,
                      label: _titles[i],
                      child: InkWell(
                        borderRadius: BorderRadius.circular(999),
                        onTap: () => setState(() => _tab = i),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          height: 48,
                          margin: const EdgeInsets.symmetric(horizontal: 2),
                          decoration: BoxDecoration(
                            color: _tab == i ? AppColors.calmNight : Colors.transparent,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                _tab == i ? _icons[i].$2 : _icons[i].$1,
                                size: 19,
                                color: _tab == i ? AppColors.calmPaper : t.textSecondary,
                              ),
                              const SizedBox(height: 1),
                              Text(
                                _titles[i],
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontFamily: AppTypography.fontBody,
                                  fontSize: 10,
                                  fontWeight: _tab == i ? FontWeight.w700 : FontWeight.w500,
                                  color: _tab == i ? AppColors.calmPaper : t.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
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
}
