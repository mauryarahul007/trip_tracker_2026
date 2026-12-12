# Flutter Parity Plan — Webapp Upgrades (`v3.114.6` → `v3.120.0`)

**Target Scope:** Flutter app (`flutter_app/`) parity with recent webapp upgrades, reconciled with [`flutter_ui_enhancements_plan.md`](../flutter_ui_enhancements_plan.md).
**Flag Strategy:** Shared cross-platform Core flags — reuse `enableWebTealTheme` and `enableWebCalmDesk` across both Web and Flutter (regenerated into `flutter_app/lib/domain/logic/flag_defaults.g.dart` via `node scripts/export-golden-fixtures.mjs`), with updated Superadmin copy describing both platforms.

---

## Already Synced on Flutter (No Action Needed)

- Refreshed Sign-in + Staff pages (`enableLoginRefresh`, `v3.117.0`)
- Spaced currency formatting (`₹ 1,234.50`, `v3.117.0`)
- Spend Expand/Collapse all one-tap (`v3.114.10`)
- Map peek then auto-expand sheet (`enableMapPeekThenExpand`, `v3.118.0`)
- Shared server-saved trip budget (`BUG-371` / migration 0125, `v3.118.1`)

---

## Reconciliation with `flutter_ui_enhancements_plan.md`

- **Keep & pair:** Phase 1 rendering wins (remove dock `BackdropFilter`, downscale `TripBackdrop`, `RepaintBoundary` on heroes, zero-`saveLayer` shimmer) and Phase 3 micro-interactions (`SpendDonut` animation, sliding pill, `AnimatedSize`, `AppTapScale`, softer `openTripFresh`).
- **Supersede §2.2:** Skip vertical dividers on the old 3-column `HorizonPositionHero` — build the unified Calm Balances Hero directly with the 2-column `You paid` / `Your share` + right-aligned `Why` pill layout so large amounts (6–8 digits) never wrap awkwardly.
- **Loading chrome:** Keep Flutter's upgraded shimmer skeletons (`flutter_ui_enhancements_plan.md` §1.3) rather than replacing them with web's `PulseLoader`.

---

## Phase 1 — Calm Passport Colour Overlay + Unified Calm Balances Hero *(Implemented locally)*

**Flags:** `enableWebTealTheme` (colour profile over Horizon layouts) + `enableWebCalmDesk` (Balances hero & empty trip frame), both requiring `enableHorizonUi`.

### 1.1 Calm Passport Colour Profile over Horizon Layouts
- **Files:** `flutter_app/lib/shared/theme/app_tokens.dart`, `flutter_app/lib/shared/theme/app_theme.dart`, `flutter_app/lib/app/app.dart`, `src/utils/featureFlags.ts`, `flutter_app/lib/domain/logic/flag_defaults.g.dart`
- **Changes:**
  - When `enableHorizonUi && enableWebTealTheme` are ON, overlay Calm Passport colours (`calmPaper` `#F4F3EE` / `calmDarkGround` `#0D1311`, `calmTeal` `#0E6B5E` / `calmDarkTeal` `#4FD1C1`, `calmNight` `#0F1F1B` heroes, `calmOwe` / `calmOwed`) onto Horizon radii, typography, and dock layout (light, dark, and AMOLED).
  - Flag OFF (`enableWebTealTheme == false`) restores Horizon cobalt, navy heroes, and sunset orange accents.

### 1.2 Unified Calm Balances Hero
- **Files:** `flutter_app/lib/features/expenses/presentation/widgets/horizon_position_hero.dart`, `flutter_app/lib/features/expenses/presentation/ledger_tab.dart`, `flutter_app/lib/features/trip_details/presentation/widgets/trip_get_started.dart`
- **Changes:**
  - Single night-green card frame for open, settled (`₹ 0.00`), group, and empty (`Nothing logged yet`) trips.
  - Visual hierarchy:
    1. Status eyebrow (`Owed to you` green / `You owe` red / `You're settled` paper)
    2. Centered unsigned mono headline figure wrapped in `FittedBox(fit: BoxFit.scaleDown)` (prevents clipping on 7–8 digit amounts)
    3. Counterparty line (`Upama ₹ 166.67 · Suyog ₹ 166.66`, 1–3 people, non-breaking amount spans; never bare names)
    4. Subtle top hairline + **2-column `You paid` / `Your share` metric strip + right-aligned `Why` pill** (tapping opens existing `_showBalanceExplainer`)
    5. Full-width primary **Settle up** CTA when open
    6. Quiet `Updated Xd ago` freshness line and transient 3s settle receipt banner
  - Empty trip (`TripGetStarted`): matches the same night-green hero frame (`Nothing logged yet`, `₹ 0.00`, `Add expense` primary, `Invite your group` text action, quiet setup steps below).
- **Verification:** Widget tests for open / settled / group / empty hero + large amounts (`₹ 12,34,567.89`) + WCAG contrast tests + flag-OFF fallback.

---

## Phase 2 — Step-Through Settle Sheet + Quieter Balances Hierarchy *(Implemented locally)*

**Flags:** `enableWebCalmDesk` (needs `enableHorizonUi`).

### 2.1 Step-Through Settle Flow
- **Files:** `flutter_app/lib/features/expenses/presentation/widgets/horizon_settle_list.dart`, `flutter_app/lib/features/expenses/presentation/ledger_tab.dart`
- **Changes:**
  - Walk through one transfer at a time (`1 of N`) with editable partial amount ("Rest stays open"), UPI / Pay rails **only when you owe**, `Remind {name}` when owed to a linked user, and `Skip` / `Next` controls.
  - Closing mid-flow leaves unpaid rows on the plan; recording a payment triggers the 3s hero settle receipt.
  - Flag OFF restores the full-list `HorizonSettleList`.

### 2.2 Quieter Balances Hierarchy
- **Files:** `flutter_app/lib/features/expenses/presentation/ledger_tab.dart`, `flutter_app/lib/features/expenses/presentation/widgets/horizon_ledger.dart`
- **Changes:**
  - Move Simplified / Direct toggle into a quiet Settle plan header control (drop loud top segment + "How it works" explainer card).
  - Spending breakdown starts collapsed (retains session expand state).
  - Add `quiet` single-line mode to `HorizonBudgetPace` for settled trips.
- **Verification:** Widget tests for step-settle partial amounts, UPI-only-when-you-owe guard, collapsed breakdown default, and flag-OFF fallback.

---

## Phase 3 — Home / Trips List Calm Refresh + Spend & Data Parity *(Implemented locally)*

**Flags:** `enableWebCalmDesk` (UI); settlement identity rule applies unconditionally across data logic.

### 3.1 Home & Trips List Calm Refresh
- **Files:** `flutter_app/lib/features/trips/presentation/widgets/horizon_home_hero.dart`, `flutter_app/lib/features/trips/presentation/widgets/horizon_home.dart`, `flutter_app/lib/features/trips/presentation/trips_screen.dart`
- **Changes:**
  - Across-trips hero uses calm status-first eyebrow (`Owed to you` / `You owe` / `You're settled`) with unsigned amount.
  - `HorizonLiveTripCard` footer shows personal net (`Owed to you` / `You owe` / `Settled`); dim past trip cards.
  - `HorizonEmptyHome`: inline destination field on card, one filled `Start a trip` button, quiet text `Join with code`.
  - Wide/tablet layout: calm side panel showing last-opened trip status + 1-tap `Add expense`.

### 3.2 Spend Cumulative Headers & Settlement Identity Parity
- **Files:** `flutter_app/lib/domain/models/expense.dart`, `flutter_app/lib/domain/logic/settlement.dart`, `flutter_app/lib/features/expenses/presentation/expenses_tab.dart`
- **Changes:**
  - Align settlement identity rule with web (`isSettlement || title.startsWith('Settlement:')`) across settlement calculation, totals, budget, CSV, and activity log.
  - Spend day headers show single-line `Day N · Sat` with day total + quieter mono cumulative trip spend through that day; teal save-flash on newly added rows.
  - Verify `_SettlementFeedTile` always lists repeat payments between the same pair on individual rows (matching web `BUG-370`).
- **Verification:** Domain unit tests for `Settlement:` prefix parity, cumulative day spend tests, Home calm widget tests.

---

## Phase 4 — Add Expense Polish, Empty Chat Chips & Single Status-Line Rule *(Implemented locally)*

**Flags:** `enableWebCalmDesk` (needs `enableHorizonUi`).

### 4.1 Add Expense Chips & Inline Share Preview
- **Files:** `flutter_app/lib/features/expenses/presentation/widgets/horizon_amount_first.dart`, `flutter_app/lib/features/expenses/presentation/expense_form_screen.dart`
- **Changes:**
  - Horizontal scrollable category `ChoiceChip` strip (`⋯` opens full category picker) above centered **You paid** / **Equal · N** `ActionChip`s.
  - Live per-person equal-share caption (`₹ X each`) directly below the chips when splitting equally among 2+.
  - Short-form single-notice banner prioritizing duplicate warning over restored draft (`v3.116.0`).

### 4.2 Empty Chat Money Chips
- **Files:** `flutter_app/lib/features/chat/presentation/chat_pane.dart`
- **Changes:**
  - Add quiet `Check balances` and `Settle up` navigation chips to empty trip chat (switches tab / opens settle sheet without posting chat messages).

### 4.3 Single Status-Line Rule
- **Files:** `flutter_app/lib/features/trip_details/presentation/trip_shell_screen.dart` (offline / data-saver / reconnect banners)
- **Changes:**
  - Ensure only one status banner renders at a time (reconnect replaces offline; offline suppresses data-saver suggestion).

---

## Verification Checklist (Every Phase)

- `flutter analyze` — zero warnings/errors.
- `flutter test` — unit, widget, accessibility/WCAG, and flag-OFF regression suites green.
- Manual QA steps appended to `docs/FEATURE_TEST_STEPS.md`.
- Hardware builds always pass `--dart-define-from-file=env/dev.json`.
