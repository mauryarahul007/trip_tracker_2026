import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/format/money.dart';
import '../../../data/providers.dart';
import '../../../shared/widgets/undo_snackbar.dart';
import '../../../app/auth_state.dart';
import '../../../core/clock.dart';
import '../../../domain/logic/expense_form_logic.dart' show todayDateString;
import '../../../domain/logic/member_roles.dart';
import '../../../domain/logic/member_weights.dart';
import '../../../domain/logic/settlement.dart';
import '../../../domain/logic/trip_utilities.dart' show formatRelativeTime;
import '../../../domain/models/group.dart';
import '../../../domain/models/member.dart';
import '../../../l10n/app_localizations.dart';
import '../../../l10n/l10n_ext.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';
import '../../../shared/widgets/skeleton_loader.dart';
import '../../../shared/widgets/app_avatar.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/bento_tile.dart';
import '../../../shared/widgets/coach_hint.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/section_label.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../../shared/widgets/ask_text.dart';
import '../../expenses/application/expenses_providers.dart';
import '../../trips/application/trips_providers.dart' show pendingTripIdsProvider;
import '../../settings/presentation/settings_widgets.dart' show SettingsIcon;
import '../../trip_details/application/trip_nav.dart';
import '../../trips/presentation/widgets/share_trip_sheet.dart';
import 'widgets/cover_share_actions.dart';
import 'widgets/cover_share_dialog.dart';
import '../../../shared/widgets/animated_money_text.dart';

class MembersTab extends ConsumerStatefulWidget {
  const MembersTab({required this.tripId, super.key});
  final String tripId;

  @override
  ConsumerState<MembersTab> createState() => _MembersTabState();
}

class _MembersTabState extends ConsumerState<MembersTab> {
  String get tripId => widget.tripId;
  var _query = '';
  // Horizon People: Members or Groups segment.
  var _horizonGroups = false;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final membersAsync = ref.watch(tripMembersProvider(tripId));
    if (membersAsync.hasError && !membersAsync.hasValue) {
      return AsyncBody<List<Member>>(
        value: membersAsync,
        onRetry: () => ref.invalidate(tripMembersProvider(tripId)),
        builder: (_, _) => const SizedBox.shrink(),
      );
    }
    if (membersAsync.isLoading && !membersAsync.hasValue) {
      return const SkeletonPage(shape: SkeletonShape.people); // not an empty member list
    }
    final members = membersAsync.value ?? const <Member>[];
    final groups = ref.watch(tripGroupsProvider(tripId)).value ?? const <Group>[];
    final trip = ref.watch(tripProvider(tripId)).value;
    // The row's action sheet reads these with ref.read; watch them here so they are loaded before it opens.
    ref.watch(flagProvider(('enableMemberDelete', tripId)));
    ref.watch(flagProvider(('enableCoverOnRemove', tripId)));
    ref.watch(flagProvider(('enableMemberWeights', tripId)));
    ref.watch(flagProvider(('enableExtendedUndo', tripId))); // keep warm for deleteGroup undo
    // Compass money: each person shows who they owe or are owed, as in the design.
    const money = true;
    final settlement = ref.watch(tripSettlementProvider(tripId));
    final canManage =
        ref.watch(isTripAdminProvider(tripId)) ||
        canManageTrip(trip, ref.watch(myMemberIdProvider(tripId)), ref.watch(isTripAdminProvider(tripId)));
    final active = [
      for (final m in members)
        if (!m.archived) m,
    ];
    final q = _query.trim().toLowerCase();
    final shown = q.isNotEmpty
        ? [
            for (final m in active)
              if (m.name.toLowerCase().contains(q) || (m.email ?? '').toLowerCase().contains(q)) m,
          ]
        : active;
    final archived = [
      for (final m in members)
        if (m.archived) m,
    ];
    final balances = memberBalancesForDisplay(
      settlement?.balances ?? const <MemberBalance>[],
      ref.watch(tripGroupsProvider(tripId)).value ?? const <Group>[],
    );

    if (context.tokens.horizon && active.isNotEmpty) {
      return _horizonBody(
        context,
        active: shown,
        archived: archived,
        groups: groups,
        balances: balances,
        canManage: canManage,
        currency: trip?.baseCurrency ?? 'INR',
        searchable: active.length > 8,
      );
    }

    final list = ListView(
      key: const Key('tab-members'),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      children: [
        Row(
          children: [
            Expanded(
              child: AppButton(
                key: const Key('member-add'),
                label: l10n.memAdd,
                variant: AppButtonVariant.secondary,
                onPressed: () => _add(context, ref),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: AppButton(
                key: const Key('member-invite'),
                label: l10n.memInvite,
                variant: AppButtonVariant.primary,
                onPressed: () => AppSheet.show<void>(
                  context: context,
                  title: l10n.inviteSheetTitle,
                  builder: (_) => ShareTripSheet(tripId: tripId),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (active.length > 8)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: TextField(
              key: const Key('member-search'),
              onChanged: (v) => setState(() => _query = v),
              decoration: InputDecoration(
                hintText: l10n.memSearchHint,
                prefixIcon: const Icon(Icons.search_rounded),
                isDense: true,
              ),
            ),
          ),
        if (shown.isEmpty && active.isEmpty)
          (ref.watch(flagProvider(('enableCoachEmptyStates', tripId))).value ?? true)
              ? EmptyState(
                  key: const Key('members-empty'),
                  icon: Icons.group_add_rounded,
                  title: l10n.coachMembersTitle,
                  subtitle: l10n.coachMembersBody,
                  action: AppButton(
                    key: const Key('members-empty-invite'),
                    label: l10n.coachMembersCta,
                    icon: Icons.person_add_alt_1_rounded,
                    onPressed: () => AppSheet.show<void>(
                      context: context,
                      title: l10n.inviteSheetTitle,
                      builder: (_) => ShareTripSheet(tripId: tripId),
                    ),
                  ),
                )
              : Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Text(l10n.memEmptyPlain, style: TextStyle(color: context.tokens.textSecondary, fontSize: 14)),
                ),
        for (final m in shown)
          _row(context, ref, m, balances[m.id], money, canManage, trip?.baseCurrency ?? 'INR', tidy: true),
        if (archived.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.only(top: 16, bottom: 4),
            child: Text(l10n.memArchived, style: _sectionStyle(context)),
          ),
          for (final m in archived)
            _row(context, ref, m, balances[m.id], false, canManage, trip?.baseCurrency ?? 'INR'),
        ],
        Padding(
          padding: const EdgeInsets.only(top: 20, bottom: 8),
          child: Text(l10n.memGroups, style: _sectionStyle(context)),
        ),
        AppButton(
          key: const Key('member-group-add'),
          label: l10n.memAddGroup,
          variant: AppButtonVariant.secondary,
          onPressed: () => _addGroup(context, ref, active),
        ),
        if (groups.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: CoachHint(hintKey: 'groups-tap', text: l10n.hintTapGroup),
          ),
        for (final g in groups)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: BentoTile(
              tone: BentoTone.lilac,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
              child: ListTile(
                key: Key('group-${g.id}'),
                contentPadding: EdgeInsets.zero,
                leading: const SettingsIcon(Icons.groups_2_outlined),
                title: Text(g.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(l10n.memGroupMembers(g.memberIds.length)),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => _openGroup(context, ref, g, active),
              ),
            ),
          ),
      ],
    );
    // One Add per screen: the top Add / Invite row is the primary action, so no floating button on top of it.
    return list;
  }

  static TextStyle _sectionStyle(BuildContext context) => sectionLabelStyle(context);

  /// Horizon People ("People" mockup): Members · N / Groups · N segment, one card of people with what each paid
  /// and their net on the right, then "Add a person" and "Invite with link" rows.
  Widget _horizonBody(
    BuildContext context, {
    required List<Member> active,
    required List<Member> archived,
    required List<Group> groups,
    required Map<String, double> balances,
    required bool canManage,
    required String currency,
    required bool searchable,
  }) {
    final l10n = context.l10n;
    final t = context.tokens;
    final me = ref.watch(myMemberIdProvider(tripId));
    final trip = ref.watch(tripProvider(tripId)).value;
    final expenses = ref.watch(tripExpensesProvider(tripId)).value ?? const [];
    final paid = <String, double>{};
    for (final e in expenses) {
      if (e.isSettlement || e.currency != currency) continue;
      final shares = e.paidByShares;
      if (shares != null && shares.isNotEmpty) {
        shares.forEach((id, v) => paid[id] = (paid[id] ?? 0) + v);
      } else {
        paid[e.paidBy] = (paid[e.paidBy] ?? 0) + e.amount;
      }
    }
    void invite() => AppSheet.show<void>(
      context: context,
      title: l10n.inviteSheetTitle,
      builder: (_) => ShareTripSheet(tripId: tripId),
    );
    Widget card(List<Widget> rows) => Material(
      color: t.bgSurface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(color: t.borderColor),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          for (final (i, r) in rows.indexed) ...[if (i > 0) Divider(height: 1, indent: 64, color: t.borderColor), r],
        ],
      ),
    );
    Widget person(Member m) {
      final role = getMemberRole(trip, m.id);
      final bal = balances[m.id] ?? 0;
      final p = paid[m.id] ?? 0;
      final sub = [
        _roleLabel(l10n, role),
        ?_weightNote(ref, m.id),
        if (p >= 0.005) l10n.horizonPeoplePaid(formatMoney(context, p, currency)),
      ].join(' · ');
      final settled = bal.abs() < 0.005;
      return InkWell(
        key: Key('member-${m.id}'),
        onTap: canManage ? () => _actions(context, ref, m, role) : null,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          child: Row(
            children: [
              AppAvatar(name: m.name, avatarUrl: m.avatarUrl, size: 38),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      m.id == me ? l10n.horizonYou : m.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: AppTypography.fontBody,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: m.archived ? t.textMuted : t.textPrimary,
                      ),
                    ),
                    Text(
                      sub,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textSecondary),
                    ),
                    if (m.id != me && (m.linkedUserId != null || (m.email ?? '').isNotEmpty)) ...[
                      const SizedBox(height: 3),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(
                              color: m.linkedUserId != null ? t.colorSuccess : t.colorWarning,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 5),
                          Text(
                            m.linkedUserId != null ? 'Linked' : 'Invited',
                            style: TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: m.linkedUserId != null ? t.colorSuccess : t.colorWarning,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Text(
                settled
                    ? l10n.horizonPeopleSettled
                    : '${bal > 0 ? '+' : '−'}${formatMoney(context, bal.abs(), currency)}',
                key: Key('member-balance-${m.id}'),
                style: TextStyle(
                  fontFamily: AppTypography.fontMono,
                  fontFeatures: AppTypography.tabularFigures,
                  fontSize: settled ? 12 : 14,
                  fontWeight: FontWeight.w700,
                  color: settled ? t.textMuted : (bal > 0 ? t.colorSuccess : t.colorDanger),
                ),
              ),
            ],
          ),
        ),
      );
    }

    Widget action(String key, IconData icon, String label, VoidCallback onTap) => Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Material(
        color: t.primaryAccentLight,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          key: Key(key),
          borderRadius: BorderRadius.circular(16),
          onTap: onTap,
          child: SizedBox(
            height: 50,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: 20, color: t.primaryAccent),
                const SizedBox(width: 8),
                Text(
                  label,
                  style: TextStyle(
                    fontFamily: AppTypography.fontBody,
                    fontWeight: FontWeight.w700,
                    color: t.primaryAccent,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    final segment = SegmentedButton<bool>(
      key: const Key('people-segment'),
      showSelectedIcon: false,
      style: SegmentedButton.styleFrom(
        textStyle: const TextStyle(fontFamily: AppTypography.fontBody, fontWeight: FontWeight.w700),
      ),
      segments: [
        ButtonSegment(value: false, label: Text(l10n.horizonPeopleMembers(active.length))),
        ButtonSegment(
          value: true,
          label: Text(l10n.horizonPeopleGroups(groups.length), key: const Key('people-groups')),
        ),
      ],
      selected: {_horizonGroups},
      onSelectionChanged: (v) => setState(() => _horizonGroups = v.first),
    );

    final lastSynced = ref.watch(lastSyncedProvider);
    final pendingSync = ref.watch(pendingTripIdsProvider).contains(tripId);
    final linkedCount = active.where((m) => m.linkedUserId != null || m.id == me).length;
    final inviteCard = Material(
      color: t.bgSurface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(color: t.borderColor),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: const Key('member-invite'),
        onTap: invite,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(color: t.primaryAccentLight, borderRadius: BorderRadius.circular(12)),
                child: Icon(Icons.link_rounded, size: 20, color: t.primaryAccent),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l10n.horizonPeopleInvite,
                      style: TextStyle(
                        fontFamily: AppTypography.fontBody,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w800,
                        color: t.textPrimary,
                      ),
                    ),
                    Text(
                      (trip?.joinCode ?? '').isNotEmpty
                          ? 'Code ${trip!.joinCode} · Tap to share link'
                          : 'Share a link or join code with your group',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textSecondary),
                    ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, size: 18, color: t.textMuted),
            ],
          ),
        ),
      ),
    );
    final syncBanner = Container(
      key: const Key('people-sync-banner'),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: t.bgSurfaceHover,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: t.borderColor),
      ),
      child: Row(
        children: [
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(color: pendingSync ? t.colorWarning : t.colorSuccess, shape: BoxShape.circle),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              pendingSync
                  ? 'Changes waiting to sync'
                  : lastSynced != null
                  ? 'Synced ${formatRelativeTime(lastSynced.millisecondsSinceEpoch)}'
                  : 'All changes saved locally',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: AppTypography.fontMono,
                fontSize: 10.5,
                fontWeight: FontWeight.w600,
                color: t.textSecondary,
              ),
            ),
          ),
          Text(
            '$linkedCount/${active.length} linked',
            style: TextStyle(
              fontFamily: AppTypography.fontMono,
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              color: t.textMuted,
            ),
          ),
        ],
      ),
    );

    return ListView(
      key: const Key('tab-members'),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
      children: [
        syncBanner,
        const SizedBox(height: 10),
        segment,
        const SizedBox(height: 14),
        if (!_horizonGroups) ...[
          if (searchable)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: TextField(
                key: const Key('member-search'),
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  hintText: l10n.memSearchHint,
                  prefixIcon: const Icon(Icons.search_rounded),
                  isDense: true,
                ),
              ),
            ),
          if (active.isNotEmpty) card([for (final m in active) person(m)]),
          const SizedBox(height: 10),
          inviteCard,
          action('member-add', Icons.person_add_alt_1_outlined, l10n.horizonPeopleAdd, () => _add(context, ref)),
          if (archived.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.only(top: 20, bottom: 8),
              child: Text(l10n.memArchived, style: _sectionStyle(context)),
            ),
            card([for (final m in archived) person(m)]),
          ],
        ] else ...[
          if (groups.isNotEmpty)
            card([
              for (final g in groups)
                ListTile(
                  key: Key('group-${g.id}'),
                  leading: Container(
                    width: 38,
                    height: 38,
                    decoration: BoxDecoration(
                      color: t.tones[BentoTone.lilac].bg,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(Icons.groups_2_outlined, size: 20, color: t.tones[BentoTone.lilac].accent),
                  ),
                  title: Text(
                    g.name,
                    style: const TextStyle(fontFamily: AppTypography.fontBody, fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(l10n.memGroupMembers(g.memberIds.length)),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: () => _openGroup(context, ref, g, active),
                ),
            ]),
          action('member-group-add', Icons.group_add_outlined, l10n.memAddGroup, () => _addGroup(context, ref, active)),
        ],
      ],
    );
  }

  Widget _row(
    BuildContext context,
    WidgetRef ref,
    Member m,
    double? balance,
    bool money,
    bool canManage,
    String currency, {
    bool tidy = false,
  }) {
    final l10n = context.l10n;
    final role = getMemberRole(ref.watch(tripProvider(tripId)).value, m.id);
    if (tidy) return _tidyRow(context, ref, m, balance, money, canManage, currency, role);
    String? moneyText;
    if (money && balance != null && balance.abs() >= 0.005) {
      final amount = formatMoney(context, balance.abs(), currency);
      moneyText = balance > 0 ? l10n.ledOwed(amount) : l10n.ledOwes(amount);
    }
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: BentoTile(
        tone: toneFor(m.id),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
        child: ListTile(
          key: Key('member-${m.id}'),
          contentPadding: EdgeInsets.zero,
          leading: AppAvatar(name: m.name, avatarUrl: m.avatarUrl, size: 40),
          title: Text(m.name, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (m.email != null && m.email!.isNotEmpty) ...[
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      m.linkedUserId != null ? Icons.check_circle_outline_rounded : Icons.schedule_rounded,
                      size: 12,
                      color: m.linkedUserId != null ? context.tokens.colorSuccess : context.tokens.textMuted,
                    ),
                    const SizedBox(width: 4),
                    Flexible(
                      child: Text(
                        m.email!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 11, color: context.tokens.textMuted, fontWeight: FontWeight.w500),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 1),
              ],
              Text(moneyText == null ? _roleLabel(l10n, role) : '${_roleLabel(l10n, role)} · $moneyText'),
            ],
          ),
          onTap: canManage ? () => _actions(context, ref, m, role) : null,
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (money && balance != null && balance.abs() >= 0.005)
                AnimatedMoneyText(
                  value: balance.abs(),
                  format: (v) => '${balance > 0 ? '+' : '-'}${formatMoney(context, v, currency)}',
                  style: TextStyle(
                    fontFeatures: AppTypography.tabularFigures,
                    fontWeight: FontWeight.w800,
                    color: context.tokens.textPrimary, // sign and wording carry the meaning; ink reads on every tile
                  ),
                ),
              if (canManage)
                IconButton(
                  tooltip: 'Member actions',
                  key: Key('member-actions-${m.id}'),
                  icon: const Icon(Icons.more_horiz_rounded),
                  onPressed: () => _actions(context, ref, m, role),
                ),
            ],
          ),
        ),
      ),
    );
  }

  /// Flat list tile: avatar, name, role chip and Gmail state; balance chip and actions on the right.
  Widget _tidyRow(
    BuildContext context,
    WidgetRef ref,
    Member m,
    double? balance,
    bool money,
    bool canManage,
    String currency,
    String role,
  ) {
    final l10n = context.l10n;
    final t = context.tokens;
    final showBalance = money && balance != null && balance.abs() >= 0.005;
    final isOwed = (balance ?? 0) > 0;
    Widget chip(String label, Color fg, Color bg, {Key? key}) => Container(
      key: key,
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
      child: Text(
        label,
        style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: fg),
      ),
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: m.archived ? t.bgSurfaceHover : t.bgSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(t.radiusMd),
          side: BorderSide(color: t.borderColor),
        ),
        clipBehavior: Clip.antiAlias,
        child: ListTile(
          key: Key('member-${m.id}'),
          leading: AppAvatar(name: m.name, avatarUrl: m.avatarUrl, size: 40),
          title: Text(
            m.name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontWeight: FontWeight.w600, color: t.textPrimary),
          ),
          subtitle: Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Wrap(
              spacing: 6,
              runSpacing: 4,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                chip(
                  _roleLabel(l10n, role),
                  role == 'organizer' ? t.primaryAccent : t.textSecondary,
                  role == 'organizer' ? t.primaryAccent.withValues(alpha: 0.14) : t.bgSurfaceHover,
                  key: Key('member-role-chip-${m.id}'),
                ),
                if (_weightNote(ref, m.id) case final note?)
                  chip(note, t.textSecondary, t.bgSurfaceHover, key: Key('member-weight-chip-${m.id}')),
                if (showBalance)
                  chip(
                    isOwed
                        ? l10n.ledOwed(formatMoney(context, balance.abs(), currency))
                        : l10n.ledOwes(formatMoney(context, balance.abs(), currency)),
                    isOwed ? t.colorSuccess : t.colorDanger,
                    (isOwed ? t.colorSuccess : t.colorDanger).withValues(alpha: 0.12),
                    key: Key('member-balance-${m.id}'),
                  ),
                if (m.email != null && m.email!.isNotEmpty)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        m.linkedUserId != null ? Icons.check_circle_outline_rounded : Icons.schedule_rounded,
                        size: 12,
                        color: m.linkedUserId != null ? t.colorSuccess : t.textMuted,
                      ),
                      const SizedBox(width: 3),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 160),
                        child: Text(
                          m.email!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 11.5, color: t.textMuted),
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
          onTap: canManage ? () => _actions(context, ref, m, role) : null,
          trailing: canManage
              ? IconButton(
                  tooltip: 'Member actions',
                  key: Key('member-actions-${m.id}'),
                  icon: const Icon(Icons.more_horiz_rounded),
                  onPressed: () => _actions(context, ref, m, role),
                )
              : null,
        ),
      ),
    );
  }

  /// Flag `enableMemberWeights`: "Counts as 2" for a payer, "Paid for by Rahul" for someone covered, else null.
  String? _weightNote(WidgetRef ref, String memberId) {
    if (!(ref.watch(flagProvider(('enableMemberWeights', tripId))).value ?? false)) return null;
    final trip = ref.watch(tripProvider(tripId)).value;
    if (trip == null) return null;
    final names = {for (final x in ref.watch(tripMembersProvider(tripId)).value ?? const <Member>[]) x.id: x.name};
    return memberWeightNote(
      memberId: memberId,
      weights: trip.memberWeights,
      covers: trip.memberCovers,
      nameOf: (id) => names[id] ?? 'someone',
    );
  }

  /// Couples count as 2: "Pays for" (other trip members whose share this member carries) and extra people who
  /// are not in the trip. Each tap saves and closes the sheet.
  List<Widget> _weightControls(BuildContext sheetCtx, WidgetRef ref, Member m) {
    final trip = ref.read(tripProvider(tripId)).value;
    if (trip == null) return const [];
    final covers = trip.memberCovers;
    final coveredBy = covers[m.id];
    final others = [
      for (final o in ref.read(tripMembersProvider(tripId)).value ?? const <Member>[])
        // Not themselves, not archived, not someone who pays for others, not covered by a third person.
        if (o.id != m.id && !o.archived && !covers.values.contains(o.id) && (covers[o.id] ?? m.id) == m.id) o,
    ];
    final muted = TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: sheetCtx.tokens.textMuted);
    void saveCovers(Map<String, String> next) {
      Navigator.of(sheetCtx).pop();
      unawaited(ref.read(tripRepositoryProvider).setMemberCovers(tripId, next));
    }

    if (coveredBy != null) {
      final payer = (ref.read(tripMembersProvider(tripId)).value ?? const <Member>[])
          .where((x) => x.id == coveredBy)
          .firstOrNull;
      return [
        const SizedBox(height: 16),
        Text('Paid for by ${payer?.name ?? 'someone'}', style: _sectionStyle(sheetCtx)),
        const SizedBox(height: 2),
        Text('New expenses charge their share to ${payer?.name ?? 'them'}.', style: muted),
        const SizedBox(height: 8),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(
            key: Key('member-uncover-${m.id}'),
            onPressed: () => saveCovers({...covers}..remove(m.id)),
            child: const Text('Charge them on their own'),
          ),
        ),
      ];
    }
    final extra = ((trip.memberWeights[m.id] ?? 1) - 1).round().clamp(0, 3);
    return [
      const SizedBox(height: 16),
      Text('Pays for', style: _sectionStyle(sheetCtx)),
      const SizedBox(height: 2),
      Text('Like a couple: their share moves to ${m.name} on new expenses, so ${m.name} counts as 2.', style: muted),
      const SizedBox(height: 8),
      if (others.isEmpty)
        Text('No one else to pick.', style: muted)
      else
        Wrap(
          spacing: 8,
          runSpacing: 4,
          children: [
            for (final o in others)
              FilterChip(
                key: Key('member-covers-${m.id}-${o.id}'),
                showCheckmark: true,
                shape: const StadiumBorder(),
                label: Text(o.name),
                selected: covers[o.id] == m.id,
                onSelected: (on) {
                  final next = {...covers}..remove(o.id);
                  if (on) next[o.id] = m.id;
                  saveCovers(next);
                },
              ),
          ],
        ),
      const SizedBox(height: 14),
      Text('People not in the trip', style: _sectionStyle(sheetCtx)),
      const SizedBox(height: 2),
      Text('Someone ${m.name} pays for who has no place in the trip, like a child.', style: muted),
      const SizedBox(height: 8),
      Wrap(
        spacing: 8,
        children: [
          for (final n in const [0, 1, 2, 3])
            ChoiceChip(
              key: Key('member-extra-${m.id}-$n'),
              showCheckmark: false,
              shape: const StadiumBorder(),
              label: Text(n == 0 ? 'None' : '+$n'),
              selected: extra == n,
              onSelected: (_) {
                Navigator.of(sheetCtx).pop();
                final next = {...trip.memberWeights}..remove(m.id);
                if (n > 0) next[m.id] = n + 1.0;
                unawaited(ref.read(tripRepositoryProvider).setMemberWeights(tripId, next));
              },
            ),
        ],
      ),
    ];
  }

  /// Board 07 "Member actions": role chips, rename, archive / restore in one sheet.
  Future<void> _actions(BuildContext context, WidgetRef ref, Member m, String role) {
    final l10n = context.l10n;
    return AppSheet.show<void>(
      context: context,
      title: m.name,
      builder: (sheetCtx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Role', style: _sectionStyle(sheetCtx)),
            if (m.email != null && m.email!.isNotEmpty) ...[
              const SizedBox(height: 4),
              Row(
                children: [
                  Icon(
                    m.linkedUserId != null ? Icons.check_circle_outline_rounded : Icons.schedule_rounded,
                    size: 14,
                    color: m.linkedUserId != null ? sheetCtx.tokens.colorSuccess : sheetCtx.tokens.textMuted,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    '${m.email!} · ${m.linkedUserId != null ? l10n.memGmailLinked : l10n.memGmailPending}',
                    style: TextStyle(
                      fontFamily: AppTypography.fontBody,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: sheetCtx.tokens.textMuted,
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                for (final r in const ['organizer', 'contributor', 'viewer'])
                  ChoiceChip(
                    key: Key('member-role-${m.id}-$r'),
                    showCheckmark: false,
                    shape: const StadiumBorder(),
                    label: Text(_roleLabel(l10n, r)),
                    selected: role == r,
                    onSelected: (_) {
                      Navigator.of(sheetCtx).pop();
                      ref.read(tripRepositoryProvider).setMemberRole(tripId, m.id, r);
                    },
                  ),
              ],
            ),
            if (ref.read(flagProvider(('enableMemberWeights', tripId))).value ?? false)
              ..._weightControls(sheetCtx, ref, m),
            const SizedBox(height: 12),
            ListTile(
              key: Key('member-rename-${m.id}'),
              contentPadding: EdgeInsets.zero,
              leading: const SettingsIcon(Icons.edit_outlined),
              title: const Text('Rename'),
              onTap: () {
                Navigator.of(sheetCtx).pop();
                _rename(context, ref, m);
              },
            ),
            ListTile(
              key: Key('member-archive-${m.id}'),
              contentPadding: EdgeInsets.zero,
              leading: SettingsIcon(m.archived ? Icons.unarchive_outlined : Icons.archive_outlined),
              title: Text(m.archived ? 'Restore' : 'Archive'),
              onTap: () {
                Navigator.of(sheetCtx).pop();
                unawaited(_toggleArchive(context, ref, m));
              },
            ),
            if (_canDelete(ref, m))
              ListTile(
                key: Key('member-delete-${m.id}'),
                contentPadding: EdgeInsets.zero,
                leading: SettingsIcon(Icons.delete_outline_rounded, color: sheetCtx.tokens.colorDanger),
                title: Text('Delete', style: TextStyle(color: sheetCtx.tokens.colorDanger)),
                onTap: () {
                  Navigator.of(sheetCtx).pop();
                  unawaited(_delete(context, ref, m));
                },
              ),
          ],
        ),
      ),
    );
  }

  String _roleLabel(AppLocalizations l10n, String role) => switch (role) {
    'organizer' => l10n.memRoleOrganizer,
    'viewer' => l10n.memRoleViewer,
    _ => l10n.memRoleContributor,
  };

  Future<void> _add(BuildContext context, WidgetRef ref) async {
    final draft = await AppSheet.show<_AddMemberDraft>(
      context: context,
      title: context.l10n.memAdd,
      builder: (_) => const _AddMemberSheet(),
    );
    if (draft == null || draft.name.isEmpty) return;
    await ref
        .read(memberRepositoryProvider)
        .addMember(
          tripId,
          draft.name,
          email: draft.email.isEmpty ? null : draft.email,
          linkedUserId: draft.linkedUserId,
        );
  }

  Future<void> _toggleArchive(BuildContext context, WidgetRef ref, Member m) async {
    if (!m.archived && await _coverAndArchive(context, ref, m)) return;
    await ref.read(memberRepositoryProvider).setArchived(m.id, !m.archived);
  }

  /// Flag `enableCoverOnRemove`: asks who takes over [m]'s balance, records that, then archives. False when there is
  /// nothing to ask (flag off, square, or nobody to take it over), so the caller carries on as before.
  Future<bool> _coverAndArchive(BuildContext context, WidgetRef ref, Member m) async {
    if (m.archived || !(ref.read(flagProvider(('enableCoverOnRemove', tripId))).value ?? false)) return false;
    final balance =
        ref.read(tripSettlementProvider(tripId))?.balances.where((b) => b.memberId == m.id).firstOrNull?.balance ?? 0;
    final members = ref.read(tripMembersProvider(tripId)).value ?? const <Member>[];
    final takers = [
      for (final x in members)
        if (!x.archived && x.id != m.id) x,
    ];
    if (balance.abs() < 0.01 || takers.isEmpty) return false;

    final currency = ref.read(tripProvider(tripId)).value?.baseCurrency ?? 'INR';
    final choice = await showCoverShareDialog(
      context,
      name: m.name,
      amount: formatMoney(context, balance.abs(), currency),
      owes: balance < 0,
      takers: takers,
    );
    if (choice == null || !context.mounted) return true;

    final messenger = ScaffoldMessenger.of(context);
    final memberRepo = ref.read(memberRepositoryProvider);
    final expenseRepo = ref.read(expenseRepositoryProvider);
    final userId = ref.read(authStateProvider).userId ?? '';
    final date = todayDateString(ref.read(nowProvider)());
    if (choice != coverKeep) {
      final ok = await recordCover(
        expenseRepo,
        tripId: tripId,
        userId: userId,
        currency: currency,
        date: date,
        leaver: (id: m.id, name: m.name),
        balance: balance,
        takerIds: choice == coverSplit ? [for (final x in takers) x.id] : [choice],
        names: {for (final x in members) x.id: x.name},
      );
      if (!ok) {
        messenger.showSnackBar(SnackBar(content: Text('Could not record it, so ${m.name} was not archived.')));
        return true;
      }
    }
    await memberRepo.setArchived(m.id, true);
    messenger.showSnackBar(SnackBar(content: Text('${m.name} archived')));
    return true;
  }

  /// Flag `enableMemberDelete`: never yourself or the trip owner.
  bool _canDelete(WidgetRef ref, Member m) {
    if (!(ref.read(flagProvider(('enableMemberDelete', tripId))).value ?? false)) return false;
    if (m.id == ref.read(myMemberIdProvider(tripId))) return false;
    final owner = ref.read(tripProvider(tripId)).value?.ownerId;
    return owner == null || m.linkedUserId != owner;
  }

  /// Deletes a member who is on no expense (after a confirm); anyone on an expense can only be archived, so
  /// balances never move. Also clears any "pays for" / extra-people setting that names them.
  Future<void> _delete(BuildContext context, WidgetRef ref, Member m) async {
    final expenses = ref.read(tripExpensesProvider(tripId)).value ?? const [];
    if (memberOnAnyExpense(m.id, expenses)) {
      // Someone on bills can only be archived; if money is open, ask who takes it over.
      if (await _coverAndArchive(context, ref, m) || !context.mounted) return;
      final archive = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          key: const Key('member-delete-blocked'),
          title: Text("Can't delete ${m.name}"),
          content: Text(
            '${m.name} is on expenses in this trip. Deleting them would change everyone\'s balances. '
            'Archive hides them from new expenses and keeps the history.',
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            if (!m.archived)
              FilledButton(
                key: const Key('member-delete-archive'),
                onPressed: () => Navigator.pop(ctx, true),
                child: const Text('Archive'),
              ),
          ],
        ),
      );
      if (archive == true) await ref.read(memberRepositoryProvider).setArchived(m.id, true);
      return;
    }
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Delete ${m.name}?'),
        content: Text(
          '${m.name} is removed from this trip for good. They are on no expenses, so balances stay the same.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            key: const Key('member-delete-confirm'),
            style: FilledButton.styleFrom(backgroundColor: context.tokens.colorDanger),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    final trip = ref.read(tripProvider(tripId)).value;
    final trips = ref.read(tripRepositoryProvider);
    if (trip != null) {
      final covers = {...trip.memberCovers}..removeWhere((k, v) => k == m.id || v == m.id);
      if (covers.length != trip.memberCovers.length) await trips.setMemberCovers(tripId, covers);
      if (trip.memberWeights.containsKey(m.id)) {
        await trips.setMemberWeights(tripId, {...trip.memberWeights}..remove(m.id));
      }
    }
    await ref.read(memberRepositoryProvider).deleteMember(m.id);
  }

  Future<void> _rename(BuildContext context, WidgetRef ref, Member m) async {
    final name = await askText(context, context.l10n.memName, initial: m.name);
    if (name == null || name.isEmpty) return;
    await ref.read(memberRepositoryProvider).updateMember(m.id, name: name);
  }

  Future<void> _addGroup(BuildContext context, WidgetRef ref, List<Member> active) async {
    final created = await AppSheet.show<_GroupDraft>(
      context: context,
      title: context.l10n.memAddGroup,
      builder: (ctx) => _GroupDialog(members: active),
    );
    if (created == null || created.name.isEmpty || created.memberIds.length < 2) return;
    await ref.read(memberRepositoryProvider).createGroup(tripId, created.name, created.memberIds);
  }

  Future<void> _openGroup(BuildContext context, WidgetRef ref, Group g, List<Member> active) async {
    final action = await AppSheet.show<String>(
      context: context,
      title: g.name,
      builder: (_) => _GroupDetail(
        group: g,
        members: [
          for (final m in active)
            if (g.memberIds.contains(m.id)) m,
        ],
      ),
    );
    if (!context.mounted) return;
    if (action == 'edit') {
      await _editGroup(context, ref, g, active);
    } else if (action == 'delete') {
      await _deleteGroup(context, ref, g);
    }
  }

  /// Deletes at once; with `enableExtendedUndo` an Undo puts the same group (name and people) back.
  Future<void> _deleteGroup(BuildContext context, WidgetRef ref, Group g) async {
    final repo = ref.read(memberRepositoryProvider);
    await repo.deleteGroup(g.id);
    if (!context.mounted) return;
    if (!(ref.read(flagProvider(('enableExtendedUndo', tripId))).value ?? true)) return;
    UndoSnackbar.show(
      context: context,
      message: context.l10n.memGroupDeleted(g.name),
      onUndo: () => unawaited(repo.createGroup(tripId, g.name, g.memberIds)),
    );
  }

  Future<void> _editGroup(BuildContext context, WidgetRef ref, Group g, List<Member> active) async {
    final edited = await AppSheet.show<_GroupDraft>(
      context: context,
      title: context.l10n.memEditGroup,
      builder: (_) => _GroupDialog(members: active, initial: g),
    );
    if (edited == null || edited.name.isEmpty) return;
    final repo = ref.read(memberRepositoryProvider);
    if (edited.memberIds.length < 2) {
      await repo.deleteGroup(g.id);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(context.l10n.memGroupDissolved(g.name))));
      }
      return;
    }
    await repo.updateGroup(g.id, edited.name, edited.memberIds);
  }
}

class _GroupDraft {
  _GroupDraft(this.name, this.memberIds);
  final String name;
  final List<String> memberIds;
}

class _GroupDetail extends StatelessWidget {
  const _GroupDetail({required this.group, required this.members});
  final Group group;
  final List<Member> members;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l10n.memGroupMembers(members.length), style: sectionLabelStyle(context)),
          const SizedBox(height: 8),
          for (final m in members)
            ListTile(
              key: Key('group-member-${m.id}'),
              contentPadding: EdgeInsets.zero,
              leading: AppAvatar(name: m.name, size: 36),
              title: Text(m.name, style: const TextStyle(fontWeight: FontWeight.w600)),
            ),
          const SizedBox(height: 12),
          AppButton(
            key: const Key('group-edit'),
            label: l10n.memEditGroup,
            onPressed: () => Navigator.pop(context, 'edit'),
          ),
          TextButton.icon(
            key: const Key('group-delete'),
            icon: const Icon(Icons.delete_outline),
            label: Text(l10n.actionDelete),
            onPressed: () => Navigator.pop(context, 'delete'),
          ),
        ],
      ),
    );
  }
}

class _GroupDialog extends StatefulWidget {
  const _GroupDialog({required this.members, this.initial});
  final List<Member> members;
  final Group? initial;

  @override
  State<_GroupDialog> createState() => _GroupDialogState();
}

class _GroupDialogState extends State<_GroupDialog> {
  late final _name = TextEditingController(text: widget.initial?.name);
  late final _picked = <String>{...?widget.initial?.memberIds};

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            key: const Key('group-name'),
            controller: _name,
            decoration: InputDecoration(labelText: l10n.memName),
          ),
          const SizedBox(height: 8),
          for (final m in widget.members)
            CheckboxListTile(
              key: Key('group-pick-${m.id}'),
              contentPadding: EdgeInsets.zero,
              secondary: AppAvatar(name: m.name, size: 32),
              value: _picked.contains(m.id),
              title: Text(m.name),
              onChanged: (v) => setState(() => v == true ? _picked.add(m.id) : _picked.remove(m.id)),
            ),
          const SizedBox(height: 12),
          if (_picked.length < 2)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(
                widget.initial == null ? l10n.memGroupNeedTwo : l10n.memGroupWillDissolve,
                key: const Key('group-hint'),
                style: TextStyle(fontSize: 12, color: context.tokens.textSecondary),
              ),
            ),
          AppButton(
            key: const Key('group-save'),
            label: l10n.actionSave,
            onPressed: widget.initial == null && _picked.length < 2
                ? null
                : () => Navigator.pop(context, _GroupDraft(_name.text.trim(), _picked.toList())),
          ),
        ],
      ),
    );
  }
}

class _AddMemberDraft {
  const _AddMemberDraft({required this.name, required this.email, this.linkedUserId});

  final String name;
  final String email;
  final String? linkedUserId;
}

class _AddMemberSheet extends ConsumerStatefulWidget {
  const _AddMemberSheet();

  @override
  ConsumerState<_AddMemberSheet> createState() => _AddMemberSheetState();
}

class _AddMemberSheetState extends ConsumerState<_AddMemberSheet> {
  final _nameController = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }

  void _submit() {
    final name = _nameController.text.trim();
    final l10n = context.l10n;
    if (name.isEmpty) {
      setState(() => _error = l10n.memName);
      return;
    }
    Navigator.of(context).pop(_AddMemberDraft(name: name, email: '', linkedUserId: null));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final tokens = context.tokens;

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            key: const Key('ask-field'),
            controller: _nameController,
            autofocus: true,
            textCapitalization: TextCapitalization.words,
            decoration: InputDecoration(labelText: l10n.memName, prefixIcon: const Icon(Icons.person_outline)),
            onSubmitted: (_) => _submit(),
          ),
          const SizedBox(height: 8),
          Text(
            'They pick up their email when they join with Google.',
            style: TextStyle(fontSize: 12, color: tokens.textMuted),
          ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(
              _error!,
              style: TextStyle(color: tokens.colorDanger, fontSize: 12, fontWeight: FontWeight.w600),
            ),
          ],
          const SizedBox(height: 16),
          AppButton(key: const Key('ask-ok'), label: l10n.actionSave, onPressed: _submit),
        ],
      ),
    );
  }
}
