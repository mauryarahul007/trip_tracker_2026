import 'package:flutter/material.dart';

import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import 'analytics_page.dart';
import 'audit_page.dart';
import 'controls_page.dart';
import 'features_page.dart';
import 'tools_page.dart';

/// The rest of the Ops Deck console in Executive Paper hairline style.
class MorePage extends StatelessWidget {
  const MorePage({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    Widget entry(Key key, String tag, Color dot, IconData icon, String title, String sub, Widget page) => Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        key: key,
        color: t.bgSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: t.borderColor),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => _SubPage(title: title, child: page),
            ),
          ),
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
                          Container(width: 6, height: 6, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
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
    return ListView(
      key: const Key('admin-more'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        entry(
          const Key('more-analytics'),
          'METRICS',
          t.primaryAccent,
          Icons.insights_rounded,
          'Analytics',
          'Signups, retention, reliability, delivery',
          const AnalyticsPage(),
        ),
        entry(
          const Key('more-features'),
          'ROADMAP',
          t.colorSuccess,
          Icons.lightbulb_outline_rounded,
          'Features',
          'Roadmap and requests',
          const FeaturesPage(),
        ),
        entry(
          const Key('more-audit'),
          'LEDGER',
          t.colorWarning,
          Icons.fact_check_outlined,
          'Audit log',
          'Who did what, with retention purge',
          const AuditPage(),
        ),
        entry(
          const Key('more-controls'),
          'GATES',
          t.colorDanger,
          Icons.tune_rounded,
          'Controls',
          'Maintenance, sign-in gate, limits, landing copy',
          const ControlsPage(),
        ),
        entry(
          const Key('more-tools'),
          'OPS',
          t.textSecondary,
          Icons.build_outlined,
          'Tools',
          'Service health, recycle bin, password',
          const ToolsPage(),
        ),
      ],
    );
  }
}

class _SubPage extends StatelessWidget {
  const _SubPage({required this.title, required this.child});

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
