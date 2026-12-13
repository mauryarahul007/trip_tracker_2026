import 'package:flutter/material.dart';

import '../../../../shared/theme/app_colors.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_avatar.dart';

/// Section title on the Horizon Trips home ("Live now", "Upcoming", "Past trips"), with an optional action on the
/// right ("See all").
class HorizonSectionTitle extends StatelessWidget {
  const HorizonSectionTitle(this.title, {super.key, this.action, this.onAction});
  final String title;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.fromLTRB(0, 8, 0, 8),
      child: Row(
        children: [
          Expanded(
            child: Text(
              title,
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: t.textPrimary),
            ),
          ),
          if (action != null)
            TextButton(
              key: Key('section-action-$title'),
              style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
              onPressed: onAction,
              child: Text(
                action!,
                style: TextStyle(fontWeight: FontWeight.w700, color: t.primaryAccent),
              ),
            ),
        ],
      ),
    );
  }
}

/// The trip happening now: same teal gradient family as Trip Home progress bento.
class HorizonLiveTripCard extends StatelessWidget {
  const HorizonLiveTripCard({
    super.key,
    required this.tripId,
    required this.name,
    required this.liveLabel,
    required this.spentToday,
    required this.youGet,
    required this.peopleCount,
    required this.onTap,
    required this.onAddExpense,
    this.onLongPress,
    this.route = '',
  });

  final String tripId;
  final String name;
  final String liveLabel;
  final String spentToday;
  final String youGet;
  final int peopleCount;
  final VoidCallback onTap;
  final VoidCallback onAddExpense;
  final VoidCallback? onLongPress;
  final String route;

  static const _paper = AppColors.calmPaper;
  static const _mint = Color(0xFFB8EBD8);
  static const _ink = AppColors.calmNight;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: RepaintBoundary(
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                AppColors.calmTealLight.withValues(alpha: 0.92),
                AppColors.calmTeal.withValues(alpha: 0.88),
                AppColors.calmNight.withValues(alpha: 0.9),
              ],
              stops: const [0.0, 0.45, 1.0],
            ),
            border: Border.all(color: _paper.withValues(alpha: 0.22)),
            boxShadow: [
              BoxShadow(
                color: AppColors.calmTeal.withValues(alpha: 0.28),
                blurRadius: 18,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Material(
            color: Colors.transparent,
            clipBehavior: Clip.antiAlias,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
            child: InkWell(
              key: Key('trip-row-$tripId'),
              onTap: onTap,
              onLongPress: onLongPress,
              child: Padding(
                key: const Key('horizon-live-trip'),
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            liveLabel,
                            style: const TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: _mint,
                            ),
                          ),
                        ),
                        Text(
                          '$peopleCount people',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: _paper.withValues(alpha: 0.7)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: AppTypography.fontTitle,
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: _paper,
                      ),
                    ),
                    if (route.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(route, style: TextStyle(fontSize: 13, color: _paper.withValues(alpha: 0.72))),
                    ],
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            children: [
                              Text(
                                'Spent today',
                                style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: _paper.withValues(alpha: 0.7)),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                spentToday,
                                key: const Key('horizon-live-spent'),
                                style: const TextStyle(
                                  fontFamily: AppTypography.fontMono,
                                  fontFeatures: AppTypography.tabularFigures,
                                  fontSize: 18,
                                  fontWeight: FontWeight.w700,
                                  color: _paper,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Expanded(
                          child: Column(
                            children: [
                              Text(
                                'You get',
                                style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: _paper.withValues(alpha: 0.7)),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                youGet,
                                key: const Key('trip-money'),
                                style: const TextStyle(
                                  fontFamily: AppTypography.fontMono,
                                  fontFeatures: AppTypography.tabularFigures,
                                  fontSize: 18,
                                  fontWeight: FontWeight.w700,
                                  color: _paper,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          flex: 3,
                          child: FilledButton(
                            key: const Key('horizon-live-add'),
                            style: FilledButton.styleFrom(
                              backgroundColor: _paper,
                              foregroundColor: _ink,
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            onPressed: onAddExpense,
                            child: const Text('Add expense'),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          flex: 2,
                          child: OutlinedButton(
                            key: const Key('horizon-live-open'),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: _paper,
                              side: BorderSide(color: _paper.withValues(alpha: 0.32)),
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            onPressed: onTap,
                            child: const Text('Open'),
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
      ),
    );
  }
}

/// Up to five overlapping avatars and a "+N" for the rest.
class HorizonAvatarRow extends StatelessWidget {
  const HorizonAvatarRow({super.key, required this.names, this.size = 30});
  final List<String> names;
  final double size;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final shown = names.take(5).toList();
    final extra = names.length - shown.length;
    final step = size * 0.72;
    final width = step * (shown.length - 1) + size + (extra > 0 ? step : 0);
    return SizedBox(
      key: const Key('trip-avatars'),
      width: width,
      height: size,
      child: Stack(
        children: [
          for (final (i, n) in shown.indexed)
            Positioned(
              left: i * step,
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: t.bgSurface, width: 2),
                ),
                child: AppAvatar(name: n, size: size - 4),
              ),
            ),
          if (extra > 0)
            Positioned(
              left: shown.length * step,
              child: Container(
                width: size,
                height: size,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: t.bgPage,
                  border: Border.all(color: t.bgSurface, width: 2),
                ),
                child: Text(
                  '+$extra',
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: t.textSecondary),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// A compact trip row on the Horizon Trips home (upcoming and past trips): tinted icon tile, name, one fact line,
/// the trip total on the right and a small status pill under it.
class HorizonTripListRow extends StatelessWidget {
  const HorizonTripListRow({
    super.key,
    required this.tripId,
    required this.name,
    required this.subtitle,
    required this.tone,
    required this.onTap,
    this.onLongPress,
    this.total,
    this.pill,
    this.pillColor,
    this.dimmed = false,
  });

  final String tripId;
  final String name;
  final String subtitle;
  final BentoTone tone;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  final String? total;
  final String? pill;
  final Color? pillColor;

  /// Calm desk (`enableWebCalmDesk`): quiet muted appearance for past trips.
  final bool dimmed;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final tint = t.tones[tone];
    final pc = pillColor ?? t.colorSuccess;
    final card = Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: t.bgSurface,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: t.borderColor),
        ),
        child: InkWell(
          key: Key('trip-row-$tripId'),
          onTap: onTap,
          onLongPress: onLongPress,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(color: tint.bg, borderRadius: BorderRadius.circular(14)),
                  child: Icon(Icons.near_me_outlined, color: tint.accent, size: 22),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: t.textPrimary),
                      ),
                      if (subtitle.isNotEmpty)
                        Text(
                          subtitle,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 12, color: t.textSecondary),
                        ),
                    ],
                  ),
                ),
                if (total != null || pill != null) ...[
                  const SizedBox(width: 8),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      if (total != null)
                        Text(
                          total!,
                          style: TextStyle(
                            fontFamily: AppTypography.fontMono,
                            fontFeatures: AppTypography.tabularFigures,
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                            color: t.textPrimary,
                          ),
                        ),
                      if (pill != null)
                        Container(
                          key: const Key('trip-money'),
                          margin: const EdgeInsets.only(top: 3),
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: pc.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(99),
                          ),
                          child: Text(
                            pill!,
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: pc),
                          ),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
    return dimmed ? Opacity(opacity: 0.76, child: card) : card;
  }
}

/// Calm desk (`enableWebCalmDesk` + `enableHorizonUi`) empty home card:
/// night-green hero with an inline destination input, one filled Start a trip CTA, and quiet Join with code link.
class HorizonEmptyHome extends StatefulWidget {
  const HorizonEmptyHome({
    super.key,
    required this.onStartTrip,
    required this.onJoinCode,
    this.onTrySample,
    this.sampleLabel,
  });

  final ValueChanged<String> onStartTrip;
  final VoidCallback onJoinCode;
  final VoidCallback? onTrySample;
  final String? sampleLabel;

  @override
  State<HorizonEmptyHome> createState() => _HorizonEmptyHomeState();
}

class _HorizonEmptyHomeState extends State<HorizonEmptyHome> {
  final _dest = TextEditingController();

  static const _night = Color(0xFF0F1F1B);
  static const _paper = Color(0xFFF4F3EE);

  @override
  void dispose() {
    _dest.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Padding(
      key: const Key('horizon-empty-home'),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Material(
            color: _night,
            borderRadius: BorderRadius.circular(20),
            clipBehavior: Clip.antiAlias,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(18, 20, 18, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Where are you headed?',
                    style: TextStyle(
                      fontFamily: AppTypography.fontTitle,
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: _paper,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Track shared expenses and settle up cleanly.',
                    style: TextStyle(
                      fontFamily: AppTypography.fontBody,
                      fontSize: 13.5,
                      color: _paper.withValues(alpha: 0.72),
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    key: const Key('empty-home-destination'),
                    controller: _dest,
                    textCapitalization: TextCapitalization.words,
                    style: const TextStyle(color: _paper, fontSize: 15, fontWeight: FontWeight.w600),
                    decoration: InputDecoration(
                      hintText: 'Goa, Coorg, Tokyo…',
                      hintStyle: TextStyle(color: _paper.withValues(alpha: 0.48)),
                      filled: true,
                      fillColor: _paper.withValues(alpha: 0.1),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(color: _paper.withValues(alpha: 0.2)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(color: _paper.withValues(alpha: 0.2)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(color: _paper.withValues(alpha: 0.65)),
                      ),
                    ),
                    onSubmitted: (v) => widget.onStartTrip(v.trim()),
                  ),
                  const SizedBox(height: 14),
                  FilledButton(
                    key: const Key('empty-home-start'),
                    style: FilledButton.styleFrom(
                      backgroundColor: _paper,
                      foregroundColor: _night,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      textStyle: const TextStyle(
                        fontFamily: AppTypography.fontBody,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    onPressed: () => widget.onStartTrip(_dest.text.trim()),
                    child: const Text('Start a trip'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Center(
            child: TextButton(
              key: const Key('empty-home-join'),
              onPressed: widget.onJoinCode,
              child: Text(
                'Join with code',
                style: TextStyle(fontWeight: FontWeight.w600, color: t.primaryAccent),
              ),
            ),
          ),
          if (widget.onTrySample != null && widget.sampleLabel != null)
            Center(
              child: TextButton(
                key: const Key('try-sample-trip'),
                onPressed: widget.onTrySample,
                child: Text(widget.sampleLabel!, style: TextStyle(color: t.textSecondary)),
              ),
            ),
        ],
      ),
    );
  }
}

class HorizonOwedPerson {
  const HorizonOwedPerson({required this.id, required this.name, required this.amount, required this.onRemind});
  final String id;
  final String name;
  final String amount;
  final VoidCallback onRemind;
}

/// People-first strip: who owes you, with Remind on each tile.
class HorizonWhoOwesBlock extends StatelessWidget {
  const HorizonWhoOwesBlock({super.key, required this.people, required this.summary, required this.onRemindAll});

  final List<HorizonOwedPerson> people;
  final String summary;
  final VoidCallback onRemindAll;

  @override
  Widget build(BuildContext context) {
    if (people.isEmpty) return const SizedBox.shrink();
    final t = context.tokens;
    return Padding(
      key: const Key('horizon-who-owes'),
      padding: const EdgeInsets.only(top: 4, bottom: 8),
      child: Semantics(
        label: summary,
        child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Who owes you',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: t.textPrimary),
                ),
              ),
              TextButton(
                key: const Key('horizon-remind-all'),
                onPressed: onRemindAll,
                child: const Text(
                  'Remind all',
                  style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF1B5C4A)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          LayoutBuilder(
            builder: (context, box) {
              const gap = 10.0;
              final shown = people.take(6).toList();
              final n = shown.length;
              final cols = n == 4 ? 2 : 3;
              final tileW = (box.maxWidth - gap * (cols - 1)) / cols;
              const fills = [
                Color(0xFFD7E8F8),
                Color(0xFFF5DCC8),
                Color(0xFFE6D7F5),
                Color(0xFFD4EFE4),
                Color(0xFFF5D6DE),
              ];
              const inks = [
                Color(0xFF3A6A9A),
                Color(0xFF9A5A32),
                Color(0xFF6B4A9A),
                Color(0xFF2F6B54),
                Color(0xFF8A3A54),
              ];
              const remindGreen = Color(0xFF1B5C4A);
              Widget tile(HorizonOwedPerson p) {
                final first = p.name.split(RegExp(r'\s+')).first;
                final i = AppAvatar.colorForNameIndex(p.name) % fills.length;
                final letter = first.isEmpty ? '?' : first[0].toUpperCase();
                return SizedBox(
                  width: tileW,
                  child: Material(
                    color: t.bgSurface,
                    clipBehavior: Clip.antiAlias,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(18),
                      side: BorderSide(color: t.borderColor),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(10, 14, 10, 12),
                      child: Column(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(color: fills[i], shape: BoxShape.circle),
                            child: Text(
                              letter,
                              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: inks[i]),
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            first,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: t.textPrimary),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            p.amount,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontFeatures: AppTypography.tabularFigures,
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: t.colorSuccess,
                            ),
                          ),
                          const SizedBox(height: 10),
                          SizedBox(
                            width: double.infinity,
                            child: FilledButton(
                              key: Key('horizon-remind-${p.id}'),
                              style: FilledButton.styleFrom(
                                backgroundColor: remindGreen,
                                foregroundColor: Colors.white,
                                minimumSize: const Size(0, 34),
                                padding: const EdgeInsets.symmetric(horizontal: 8),
                                shape: const StadiumBorder(),
                                textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                              ),
                              onPressed: p.onRemind,
                              child: const Text('Remind'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              }

              return Wrap(
                alignment: n < 3 ? WrapAlignment.center : WrapAlignment.start,
                spacing: gap,
                runSpacing: gap,
                children: [for (final p in shown) tile(p)],
              );
            },
          ),
        ],
      ),
      ),
    );
  }
}
