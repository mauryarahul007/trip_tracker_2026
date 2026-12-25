import 'package:flutter/material.dart';

import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import 'analytics_page.dart';
import 'audit_page.dart';
import 'bug_ledger_page.dart';
import 'controls_page.dart';
import 'features_page.dart';
import 'flags_page.dart';
import 'testing_page.dart';
import 'tools_page.dart';
import 'trips_page.dart';
import 'users_page.dart';

/// Pushes a full Ops Deck page above the tab shell, with a back affordance.
class AdminSubPage extends StatelessWidget {
  const AdminSubPage({required this.title, required this.child, super.key});

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Scaffold(
      backgroundColor: t.bgApp,
      appBar: AppBar(
        backgroundColor: t.bgApp,
        surfaceTintColor: Colors.transparent,
        title: Text(
          title,
          style: TextStyle(fontWeight: FontWeight.w800, color: t.textPrimary),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, color: t.borderColor),
        ),
      ),
      body: child,
    );
  }
}

void openAdminPage(BuildContext context, String title, Widget page) {
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => AdminSubPage(title: title, child: page),
    ),
  );
}

class _HubEntry extends StatelessWidget {
  const _HubEntry({
    required this.entryKey,
    required this.tag,
    required this.dot,
    required this.icon,
    required this.title,
    required this.sub,
    required this.onTap,
  });

  final Key entryKey;
  final String tag;
  final Color dot;
  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        key: entryKey,
        color: t.bgSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: t.borderColor),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: t.bgSurfaceHover,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: t.borderColor),
                  ),
                  child: Icon(icon, size: 19, color: t.textPrimary),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            tag,
                            style: TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontSize: 9.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.7,
                              color: t.textMuted,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 2),
                      Text(
                        title,
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: t.textPrimary),
                      ),
                      Text(sub, style: TextStyle(fontSize: 12, color: t.textSecondary)),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, size: 18, color: t.textMuted),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Flags, trips, features, plus a Bugs shortcut so the operations map stays complete.
class RunHubPage extends StatelessWidget {
  const RunHubPage({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return ListView(
      key: const Key('admin-run'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        _HubEntry(
          entryKey: const Key('run-flags'),
          tag: 'FLAGS',
          dot: t.colorWarning,
          icon: Icons.flag_outlined,
          title: 'Flags',
          sub: 'Global, trip, and person overrides',
          onTap: () => openAdminPage(context, 'Flags', const FlagsPage()),
        ),
        _HubEntry(
          entryKey: const Key('run-trips'),
          tag: 'TRIPS',
          dot: t.colorSuccess,
          icon: Icons.luggage_outlined,
          title: 'Trips',
          sub: 'Ground, archive, delete, overrides',
          onTap: () => openAdminPage(context, 'Trips', const TripsPage()),
        ),
        _HubEntry(
          entryKey: const Key('run-bugs'),
          tag: 'BUGS',
          dot: t.colorDanger,
          icon: Icons.bug_report_outlined,
          title: 'Bugs',
          sub: 'Also on the Bugs tab',
          onTap: () => openAdminPage(context, 'Bugs', const BugLedgerPage()),
        ),
        _HubEntry(
          entryKey: const Key('more-features'),
          tag: 'ROADMAP',
          dot: t.colorSuccess,
          icon: Icons.lightbulb_outline_rounded,
          title: 'Features',
          sub: 'Roadmap and requests',
          onTap: () => openAdminPage(context, 'Features', const FeaturesPage()),
        ),
      ],
    );
  }
}

/// Users and the audit trail.
class PeopleHubPage extends StatelessWidget {
  const PeopleHubPage({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return ListView(
      key: const Key('admin-people'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        _HubEntry(
          entryKey: const Key('people-users'),
          tag: 'USERS',
          dot: t.primaryAccent,
          icon: Icons.people_outline_rounded,
          title: 'Users',
          sub: 'Ban, delete, broadcast, overrides',
          onTap: () => openAdminPage(context, 'Users', const UsersPage()),
        ),
        _HubEntry(
          entryKey: const Key('more-audit'),
          tag: 'LEDGER',
          dot: t.colorWarning,
          icon: Icons.fact_check_outlined,
          title: 'Audit log',
          sub: 'Who did what, with retention purge',
          onTap: () => openAdminPage(context, 'Audit log', const AuditPage()),
        ),
      ],
    );
  }
}

/// Controls, tools, and analytics.
class SystemHubPage extends StatelessWidget {
  const SystemHubPage({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return ListView(
      key: const Key('admin-system'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        _HubEntry(
          entryKey: const Key('more-controls'),
          tag: 'GATES',
          dot: t.colorDanger,
          icon: Icons.tune_rounded,
          title: 'Controls',
          sub: 'Maintenance, sign-in gate, limits, landing copy',
          onTap: () => openAdminPage(context, 'Controls', const ControlsPage()),
        ),
        _HubEntry(
          entryKey: const Key('more-tools'),
          tag: 'OPS',
          dot: t.textSecondary,
          icon: Icons.build_outlined,
          title: 'Tools',
          sub: 'Service health, recycle bin, password',
          onTap: () => openAdminPage(context, 'Tools', const ToolsPage()),
        ),
        _HubEntry(
          entryKey: const Key('more-testing'),
          tag: 'LAB',
          dot: t.colorSuccess,
          icon: Icons.science_outlined,
          title: 'Testing',
          sub: 'Tagging rules, integrity scan, demo trip, webhook',
          onTap: () => openAdminPage(context, 'Testing', const TestingPage()),
        ),
        _HubEntry(
          entryKey: const Key('more-analytics'),
          tag: 'METRICS',
          dot: t.primaryAccent,
          icon: Icons.insights_rounded,
          title: 'Analytics',
          sub: 'Signups, retention, reliability, delivery',
          onTap: () => openAdminPage(context, 'Analytics', const AnalyticsPage()),
        ),
      ],
    );
  }
}
