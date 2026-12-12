import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../app/auth_state.dart';
import '../../../../core/flags/compass_flags.dart' show calmDeskProvider;
import '../../../../data/providers.dart';
import '../../../../domain/logic/currency.dart' show defaultExchangeRates;
import '../../../../domain/logic/trip_templates.dart';
import '../../../../domain/models/checklist_item.dart';
import '../../../../domain/models/trip.dart' show Trip;
import '../../../../domain/logic/place_suggest.dart' show PlaceSuggestion, currencyForCountry;
import '../../../../core/settings/app_settings.dart';
import '../../../../domain/logic/trip_utilities.dart' show formatDateRange, guessTripCurrency, suggestTripName;
import '../../../../l10n/l10n_ext.dart';
import '../../../../shared/widgets/app_button.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../expenses/application/trip_budget.dart';
import '../../../../domain/logic/currency.dart' show getCurrencySymbol;
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/section_label.dart';
import '../../application/trips_providers.dart' show tripsProvider, tripColorsProvider;
import 'destination_field.dart';
import '../../../../shared/widgets/discard_guard.dart';

/// Seam so tests can pick dates without driving the Material picker.
final dateRangePickerProvider = Provider<Future<DateTimeRange?> Function(BuildContext, DateTime, DateTimeRange?)>(
  (ref) =>
      (context, today, initial) => showDateRangePicker(
        context: context,
        firstDate: DateTime(today.year - 1),
        lastDate: DateTime(today.year + 5),
        initialDateRange: initial,
      ),
);

String _iso(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// Create-trip form. Pops the new trip id.
class CreateTripSheet extends ConsumerStatefulWidget {
  const CreateTripSheet({this.today, this.initialDestination, super.key});

  /// Injectable for tests.
  final DateTime? today;

  /// Optional destination/name prefilled from Calm Desk empty home card.
  final String? initialDestination;

  @override
  ConsumerState<CreateTripSheet> createState() => _CreateTripSheetState();
}

class _CreateTripSheetState extends ConsumerState<CreateTripSheet> {
  final _name = TextEditingController();
  final _destination = TextEditingController();
  final _budget = TextEditingController(); // Horizon: optional, kept on this device like Set budget
  DateTimeRange? _range;
  String _currency = 'INR';
  bool _currencyTouched = false;
  bool _nameTouched = false;
  bool _busy = false;
  String? _template; // a starter kit id (flag `enableTripTemplates`)
  BentoTone? _cover; // Horizon cover colour, kept on this device only
  String? _nameError;
  String? _dateError;

  DateTime get _today => widget.today ?? DateTime.now();

  @override
  void initState() {
    super.initState();
    // A default currency chosen in Settings beats the destination guess.
    final preferred = ref.read(defaultCurrencyPrefProvider);
    if (preferred != null && defaultExchangeRates.containsKey(preferred)) {
      _currency = preferred;
      _currencyTouched = true;
    }
    final seed = widget.initialDestination?.trim() ?? '';
    if (seed.isNotEmpty) {
      _destination.text = seed;
      _name.text = seed;
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _destination.dispose();
    _budget.dispose();
    super.dispose();
  }

  void _onDestinationChanged(String v) {
    if (!_currencyTouched) {
      final guess = guessTripCurrency(v);
      if (guess != null && defaultExchangeRates.containsKey(guess)) setState(() => _currency = guess);
    }
    // Suggest a trip name from the destination until the traveler types their own.
    if (!_nameTouched) _name.text = suggestTripName(v);
  }

  void _onPlacePicked(PlaceSuggestion s) {
    final code = currencyForCountry(s.countryCode);
    if (!_currencyTouched && code != null && defaultExchangeRates.containsKey(code)) setState(() => _currency = code);
  }

  Future<void> _pickDates() async {
    final r = await ref.read(dateRangePickerProvider)(context, _today, _range);
    if (r == null) return;
    setState(() {
      _range = r;
      _dateError = null;
    });
  }

  Future<void> _submit() async {
    final l10n = context.l10n;
    final destination = _destination.text.trim();
    var name = _name.text.trim();
    if (name.isEmpty && destination.isNotEmpty && _range != null) {
      name = suggestTripName(destination, _iso(_range!.start), _iso(_range!.end));
    }
    setState(() {
      _nameError = name.isEmpty ? l10n.createTripNameRequired : null;
      _dateError = _range == null ? l10n.createTripDatesRequired : null;
    });
    if (_nameError != null || _dateError != null) return;

    final user = ref.read(authStateProvider).user!;
    setState(() => _busy = true);
    final id = await ref
        .read(tripRepositoryProvider)
        .createTrip(
          name: name,
          startDate: _iso(_range!.start),
          endDate: _iso(_range!.end),
          baseCurrency: _currency,
          ownerId: user.id,
          creatorName: user.displayName ?? user.email?.split('@').first ?? 'Me',
          destination: destination.isEmpty ? null : destination,
        );
    // Only the Horizon sheet shows the picker, so a picked colour means Horizon is on.
    if (_cover != null) {
      ref.read(tripColorsProvider.notifier).set(id, _cover!.name);
    }
    final budget = double.tryParse(_budget.text.trim().replaceAll(',', ''));
    if (budget != null && budget > 0) await ref.read(tripBudgetProvider(id).notifier).set(budget);
    if (_template != null && (ref.read(flagProvider(('enableTripTemplates', null))).value ?? true)) {
      await _applyTemplate(id, tripTemplateById(_template));
    }
    if (mounted) Navigator.of(context).pop(id);
  }

  /// Adds the template's extra categories and its starter checklist to the new trip.
  Future<void> _applyTemplate(String tripId, TripTemplate? t) async {
    if (t == null) return;
    final cats = ref.read(categoryRepositoryProvider);
    final have = [for (final c in await cats.watch(tripId).first) c.name];
    for (final name in newCategoryNames(t, have)) {
      await cats.add(tripId, name);
    }
    final now = DateTime.now().millisecondsSinceEpoch;
    await ref.read(tripRepositoryProvider).setChecklist(tripId, [
      for (final (i, item) in t.checklist.indexed)
        ChecklistItem(id: const Uuid().v4(), text: item.$1, category: item.$2, createdAt: now + i, updatedAt: now + i),
    ]);
  }

  String _templateLabel(String id) => switch (id) {
    'weekend' => context.l10n.templateWeekend,
    'roadtrip' => context.l10n.templateRoadTrip,
    _ => context.l10n.templateGroupStay,
  };

  static const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  String _short(DateTime d) => '${d.day} ${_months[d.month - 1]}';

  InputDecoration _boxDecoration(String label, {String? error, String? prefix}) {
    final t = context.tokens;
    OutlineInputBorder b(Color c, [double w = 1]) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: BorderSide(color: c, width: w),
    );
    return InputDecoration(
      labelText: label,
      floatingLabelBehavior: FloatingLabelBehavior.always,
      errorText: error,
      prefixText: prefix,
      filled: true,
      fillColor: t.bgSurface,
      border: b(t.borderColor),
      enabledBorder: b(t.borderColor),
      focusedBorder: b(t.primaryAccent, 2),
      labelStyle: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 14, color: t.textSecondary),
      contentPadding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
    );
  }

  Widget _dateBox(Key key, String label, DateTime? d) {
    final t = context.tokens;
    return InkWell(
      key: key,
      borderRadius: BorderRadius.circular(14),
      onTap: _pickDates,
      child: InputDecorator(
        decoration: _boxDecoration(label),
        child: Text(
          d == null ? '—' : _short(d),
          style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 16, color: t.textPrimary),
        ),
      ),
    );
  }

  /// Horizon ("New trip" mockup): Trip name, Starts / Ends, Currency and Budget side by side, cover colours and
  /// "Create and invite". Destination and templates stay, under the form.
  Widget _horizon(BuildContext context, bool templatesOn) {
    final l10n = context.l10n;
    final t = context.tokens;
    final body = TextStyle(fontFamily: AppTypography.fontBody, fontSize: 16, color: t.textPrimary);
    return DiscardGuard(
      controllers: [_name, _destination],
      initial: const ['', ''],
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
        child: SingleChildScrollView(
          key: const Key('horizon-create-trip'),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                key: const Key('create-trip-name'),
                controller: _name,
                style: body,
                textInputAction: TextInputAction.next,
                decoration: _boxDecoration(
                  l10n.fieldTripName,
                  error: _nameError,
                ).copyWith(hintText: l10n.fieldTripNameHint),
                onChanged: (v) => _nameTouched = v.trim().isNotEmpty,
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: _dateBox(const Key('create-trip-starts'), l10n.horizonStarts, _range?.start)),
                  const SizedBox(width: 10),
                  Expanded(child: _dateBox(const Key('create-trip-ends'), l10n.horizonEnds, _range?.end)),
                ],
              ),
              if (_dateError != null)
                Padding(
                  padding: const EdgeInsets.only(top: 6, left: 4),
                  child: Text(_dateError!, style: TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 12)),
                ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      key: const Key('create-trip-currency'),
                      isExpanded: true,
                      initialValue: _currency,
                      style: body,
                      borderRadius: BorderRadius.circular(14),
                      decoration: _boxDecoration(l10n.fieldCurrency),
                      items: [
                        for (final c in defaultExchangeRates.keys)
                          DropdownMenuItem(value: c, child: Text('${getCurrencySymbol(c)} $c')),
                      ],
                      onChanged: (v) => setState(() {
                        _currency = v ?? _currency;
                        _currencyTouched = true;
                      }),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      key: const Key('create-trip-budget'),
                      controller: _budget,
                      style: body.copyWith(fontFamily: AppTypography.fontMono),
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      decoration: _boxDecoration(l10n.horizonBudgetOptional, prefix: getCurrencySymbol(_currency)),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              _CoverPicker(value: _cover, onChanged: (v) => setState(() => _cover = v)),
              const SizedBox(height: 16),
              AppButton(
                key: const Key('create-trip-submit'),
                label: l10n.horizonCreateAndInvite,
                isLoading: _busy,
                isFullWidth: true,
                onPressed: _busy ? null : _submit,
              ),
              const SizedBox(height: 18),
              SectionLabel(l10n.createTripSectionWhere),
              DestinationField(
                controller: _destination,
                label: l10n.fieldDestination,
                enabled: ref.watch(flagProvider(('enableDestinationAutocomplete', null))).value ?? true,
                pastDestinations: [
                  for (final t in ref.watch(tripsProvider).value ?? const <Trip>[])
                    if ((t.destination ?? '').trim().isNotEmpty) t.destination!.trim(),
                ],
                onChanged: _onDestinationChanged,
                onPicked: _onPlacePicked,
              ),
              if (templatesOn) ...[
                const SizedBox(height: 14),
                Text(l10n.templateTitle, style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    for (final tp in tripTemplates)
                      ChoiceChip(
                        key: Key('template-${tp.id}'),
                        showCheckmark: false,
                        shape: const StadiumBorder(),
                        label: Text(_templateLabel(tp.id)),
                        selected: _template == tp.id,
                        onSelected: (on) => setState(() => _template = on ? tp.id : null),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  void _applyQuickStart(String id) {
    final p = templatePrefill(id, _today);
    if (p == null) return;
    setState(() {
      _template = id;
      _nameTouched = true;
      _name.text = p.name;
      _destination.text = p.destination;
      _range = DateTimeRange(start: p.start, end: p.end);
      _dateError = null;
      _nameError = null;
      if (p.currency != null) _currency = p.currency!;
    });
  }

  static const _quickStart = {
    'weekend': ('Weekend Getaway', Icons.wb_sunny_outlined),
    'roadtrip': ('Road Trip', Icons.directions_car_outlined),
    'groupstay': ('Shared Flat', Icons.home_outlined),
    'international': ('International', Icons.flight_outlined),
  };

  Widget _monoLabel(String text) {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(
        text,
        style: TextStyle(
          fontFamily: AppTypography.fontMono,
          fontSize: 12,
          fontWeight: FontWeight.w600,
          letterSpacing: 1.4,
          color: t.textSecondary,
        ),
      ),
    );
  }

  Widget _perforation() {
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 14),
      child: LayoutBuilder(
        builder: (_, c) => Row(
          children: [
            for (var i = 0; i < (c.maxWidth / 6).floor(); i++)
              Container(width: 3, height: 1, margin: const EdgeInsets.only(right: 3), color: t.borderColor),
          ],
        ),
      ),
    );
  }

  /// Web "Dates *" ticket: Depart ○ ─ ─ ✈ ─ ─ ○ Return, tap anywhere to pick the range.
  Widget _dateTicket() {
    final t = context.tokens;
    final mono = TextStyle(fontFamily: AppTypography.fontMono, fontSize: 13, color: t.textSecondary);
    final picked = mono.copyWith(color: t.textPrimary, fontWeight: FontWeight.w700);
    Widget end(String label, DateTime? d, CrossAxisAlignment align) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: align,
      children: [
        Icon(d == null ? Icons.circle_outlined : Icons.circle, size: 12, color: t.textSecondary),
        const SizedBox(height: 4),
        Text(d == null ? label : _short(d), style: d == null ? mono : picked),
      ],
    );
    return InkWell(
      key: const Key('create-trip-dates'),
      borderRadius: BorderRadius.circular(14),
      onTap: _pickDates,
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
        decoration: BoxDecoration(
          color: t.bgSurface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: _dateError != null ? Theme.of(context).colorScheme.error : t.borderColor),
        ),
        child: Row(
          children: [
            end('Depart', _range?.start, CrossAxisAlignment.start),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: Row(
                  children: [
                    Expanded(child: Divider(color: t.borderColor)),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 6),
                      child: Icon(Icons.flight_rounded, size: 18, color: t.primaryAccent),
                    ),
                    Expanded(child: Divider(color: t.borderColor)),
                  ],
                ),
              ),
            ),
            end('Return', _range?.end, CrossAxisAlignment.end),
            const SizedBox(width: 10),
            Icon(Icons.calendar_today_outlined, size: 18, color: t.textSecondary),
          ],
        ),
      ),
    );
  }

  /// Calm Desk (flag `enableWebCalmDesk`): the web "Create New Trip" card, field for field.
  Widget _calmDesk(BuildContext context, bool templatesOn) {
    final l10n = context.l10n;
    final t = context.tokens;
    final body = TextStyle(fontFamily: AppTypography.fontBody, fontSize: 16, color: t.textPrimary);
    return DiscardGuard(
      controllers: [_name, _destination],
      initial: const ['', ''],
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
        child: SingleChildScrollView(
          key: const Key('calm-create-trip'),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'TRIP TRACKER · ${_today.year}',
                          style: TextStyle(
                            fontFamily: AppTypography.fontMono,
                            fontSize: 12,
                            letterSpacing: 1.4,
                            color: t.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Create New Trip',
                          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: t.textPrimary),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(color: t.primaryAccent, borderRadius: BorderRadius.circular(14)),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.flight_rounded, size: 13, color: Theme.of(context).colorScheme.onPrimary),
                        const SizedBox(width: 4),
                        Text(
                          'NEW',
                          style: TextStyle(
                            fontFamily: AppTypography.fontMono,
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1,
                            color: Theme.of(context).colorScheme.onPrimary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              if (templatesOn) ...[
                const SizedBox(height: 16),
                Row(
                  children: [
                    Icon(Icons.bolt_outlined, size: 14, color: t.textSecondary),
                    const SizedBox(width: 4),
                    _monoLabel('QUICK START TEMPLATES'),
                  ],
                ),
                SizedBox(
                  key: const Key('quick-start-templates'),
                  height: 44,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: [
                      for (final id in quickStartTemplateIds)
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            key: Key('template-$id'),
                            showCheckmark: false,
                            shape: const StadiumBorder(),
                            avatar: Icon(_quickStart[id]!.$2, size: 16),
                            label: Text(_quickStart[id]!.$1),
                            selected: _template == id,
                            onSelected: (_) => _applyQuickStart(id),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 16),
              DestinationField(
                key: const Key('create-trip-destination'),
                controller: _destination,
                label: 'WHERE TO?',
                hint: 'e.g. Manali, Himachal or Kyoto, Japan',
                enabled: ref.watch(flagProvider(('enableDestinationAutocomplete', null))).value ?? true,
                pastDestinations: [
                  for (final t in ref.watch(tripsProvider).value ?? const <Trip>[])
                    if ((t.destination ?? '').trim().isNotEmpty) t.destination!.trim(),
                ],
                onChanged: _onDestinationChanged,
                onPicked: _onPlacePicked,
              ),
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  'Auto-fetches tourism photography & route maps',
                  style: TextStyle(fontSize: 12, color: t.textSecondary),
                ),
              ),
              const SizedBox(height: 16),
              AppTextField(
                key: const Key('create-trip-name'),
                controller: _name,
                label: 'TRIP NAME *',
                hint: 'e.g. Goa Trip 2026',
                errorText: _nameError,
                onChanged: (v) => _nameTouched = v.trim().isNotEmpty,
                textInputAction: TextInputAction.next,
              ),
              _perforation(),
              _monoLabel('DATES *'),
              _dateTicket(),
              if (_dateError != null)
                Padding(
                  padding: const EdgeInsets.only(top: 6, left: 4),
                  child: Text(_dateError!, style: TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 12)),
                ),
              const SizedBox(height: 16),
              _monoLabel('BASE CURRENCY'),
              DropdownButtonFormField<String>(
                key: const Key('create-trip-currency'),
                isExpanded: true,
                initialValue: _currency,
                style: body,
                borderRadius: BorderRadius.circular(14),
                decoration: appFieldDecoration(t),
                items: [
                  for (final c in defaultExchangeRates.keys)
                    DropdownMenuItem(value: c, child: Text('$c (${getCurrencySymbol(c)})')),
                ],
                onChanged: (v) => setState(() {
                  _currency = v ?? _currency;
                  _currencyTouched = true;
                }),
              ),
              const SizedBox(height: 20),
              Row(
                children: [
                  Expanded(
                    child: AppButton(
                      key: const Key('create-trip-submit'),
                      label: _busy ? 'Saving…' : 'Save Trip',
                      isLoading: _busy,
                      isFullWidth: true,
                      onPressed: _busy ? null : _submit,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: AppButton(
                      key: const Key('create-trip-cancel'),
                      label: l10n.actionCancel,
                      variant: AppButtonVariant.secondary,
                      isFullWidth: true,
                      onPressed: _busy ? null : () => Navigator.of(context).maybePop(),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final templatesOn = ref.watch(flagProvider(('enableTripTemplates', null))).value ?? true;
    if (context.tokens.horizon && ref.watch(calmDeskProvider(null))) return _calmDesk(context, templatesOn);
    if (context.tokens.horizon) return _horizon(context, templatesOn);
    return DiscardGuard(
      controllers: [_name, _destination],
      initial: const ['', ''],
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (templatesOn) ...[
                Text(l10n.templateTitle, style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    for (final t in tripTemplates)
                      ChoiceChip(
                        key: Key('template-${t.id}'),
                        showCheckmark: false,
                        shape: const StadiumBorder(),
                        label: Text(_templateLabel(t.id)),
                        selected: _template == t.id,
                        // Tap the chosen one again to start empty.
                        onSelected: (on) => setState(() => _template = on ? t.id : null),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
              ],
              SectionLabel(l10n.createTripSectionWhere),
              DestinationField(
                controller: _destination,
                label: l10n.fieldDestination,
                enabled: ref.watch(flagProvider(('enableDestinationAutocomplete', null))).value ?? true,
                pastDestinations: [
                  for (final t in ref.watch(tripsProvider).value ?? const <Trip>[])
                    if ((t.destination ?? '').trim().isNotEmpty) t.destination!.trim(),
                ],
                onChanged: _onDestinationChanged,
                onPicked: _onPlacePicked,
              ),
              const SizedBox(height: 12),
              AppTextField(
                controller: _name,
                label: l10n.fieldTripName,
                hint: l10n.fieldTripNameHint,
                errorText: _nameError,
                // Typing a name stops the suggestion; clearing it brings the suggestion back.
                onChanged: (v) => _nameTouched = v.trim().isNotEmpty,
                textInputAction: TextInputAction.next,
              ),
              const SizedBox(height: 16),
              SectionLabel(l10n.createTripSectionWhen),
              OutlinedButton.icon(
                onPressed: _pickDates,
                icon: const Icon(Icons.date_range_rounded),
                label: Text(_range == null ? l10n.fieldDates : formatDateRange(_iso(_range!.start), _iso(_range!.end))),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(56),
                  alignment: Alignment.centerLeft,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                ),
              ),
              if (_dateError != null)
                Padding(
                  padding: const EdgeInsets.only(top: 6, left: 4),
                  child: Text(_dateError!, style: TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 12)),
                ),
              const SizedBox(height: 16),
              SectionLabel(l10n.createTripSectionMoney),
              AppFieldLabel(l10n.fieldCurrency),
              const SizedBox(height: 6),
              DropdownButtonFormField<String>(
                isExpanded: true,
                initialValue: _currency,
                borderRadius: BorderRadius.circular(context.tokens.radiusSm + 4),
                decoration: appFieldDecoration(context.tokens),
                items: [for (final c in defaultExchangeRates.keys) DropdownMenuItem(value: c, child: Text(c))],
                onChanged: (v) => setState(() {
                  _currency = v ?? _currency;
                  _currencyTouched = true;
                }),
              ),
              if (context.tokens.horizon) ...[
                const SizedBox(height: 16),
                _CoverPicker(value: _cover, onChanged: (v) => setState(() => _cover = v)),
              ],
              const SizedBox(height: 20),
              AppButton(
                label: l10n.actionCreateTrip,
                isLoading: _busy,
                isFullWidth: true,
                onPressed: _busy ? null : _submit,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Horizon cover colour swatches (flag `enableHorizonUi`). Tap one to pick it, tap it again to go back to the
/// automatic colour. Saved on this device only: the trip itself has no colour field.
class _CoverPicker extends StatelessWidget {
  const _CoverPicker({required this.value, required this.onChanged});

  final BentoTone? value;
  final ValueChanged<BentoTone?> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l10n = context.l10n;
    return Column(
      key: const Key('cover-picker'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SectionLabel(t.horizon ? l10n.horizonCover : l10n.horizonCoverColour),
        Wrap(
          spacing: 10,
          runSpacing: 8,
          children: [
            for (final tone in BentoTone.values)
              Semantics(
                button: true,
                selected: value == tone,
                label: l10n.horizonToneName(tone.name),
                child: InkResponse(
                  key: Key('cover-${tone.name}'),
                  onTap: () => onChanged(value == tone ? null : tone),
                  radius: 26,
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 150),
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: t.tones[tone].accent,
                      shape: BoxShape.circle,
                      border: Border.all(color: value == tone ? t.textPrimary : Colors.transparent, width: 3),
                    ),
                    child: value == tone ? const Icon(Icons.check_rounded, color: Colors.white, size: 22) : null,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 4),
        Text(l10n.horizonCoverColourHint, style: TextStyle(fontSize: 12, color: t.textSecondary)),
      ],
    );
  }
}
