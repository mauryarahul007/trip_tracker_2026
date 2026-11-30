import 'package:flutter/material.dart';

import '../../../../shared/theme/app_tokens.dart';

/// Horizon Hub tile: a tinted square with an icon, a title in the tone's ink and one fact under it. A null [tone]
/// is the neutral grey tile (Tools).
class HorizonHubTile extends StatelessWidget {
  const HorizonHubTile({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.tone,
    required this.onTap,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final BentoTone? tone;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final bg = tone == null ? t.bgSurfaceHover : t.tones[tone!].bg;
    final ink = tone == null ? t.textSecondary : t.tones[tone!].accent;
    return Semantics(
      button: true,
      label: '$title. $subtitle',
      excludeSemantics: true,
      child: Material(
        color: bg,
        borderRadius: BorderRadius.circular(18),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 112),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icon, size: 24, color: ink),
                  const SizedBox(height: 14),
                  Text(
                    title,
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: ink),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 12.5, color: ink.withValues(alpha: 0.85)),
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
