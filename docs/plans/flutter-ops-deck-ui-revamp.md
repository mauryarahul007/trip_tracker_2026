# Flutter Ops Deck UI revamp: implementation plan

Status: waiting for a design choice (directions A-F, dashboards G-L). No UI code changed yet.

Scope: `flutter_app/lib/features/admin/` only. Look and layout change; data, repository calls, confirms and widget keys stay.

## Phases

| # | Change | Files | Done when |
|---|--------|-------|-----------|
| 1 | Ops theme: colours, type, radii as a theme scoped to the admin shell, light and dark | new `presentation/ops_theme.dart`, `admin_home_screen.dart` | Traveller screens look unchanged |
| 2 | Shared parts: list row, stat block, section label, chips, pill, toggle row, empty and error states | `presentation/admin_widgets.dart` | Parts used by at least one page; 360 px has no overflow |
| 3 | Shell and dashboard (chosen Home design) | `admin_home_screen.dart`, `overview_page.dart`, `command_center.dart` | Every old Home action still reachable |
| 4 | Triage: bugs and bug detail | `bug_ledger_page.dart` | Filters, bulk, export, detail actions still pass tests |
| 5 | Run: flags, recipes, trips, inspector, features | `flags_page.dart`, `flag_recipes_sheet.dart`, `trips_page.dart`, `trip_inspector.dart`, `features_page.dart` | Same |
| 6 | People and system: users, audit, analytics, controls, tools, testing, covers | remaining pages | Same |
| 7 | Verify: `flutter analyze`, full `flutter test`, device pass, update `docs/FEATURE_TEST_STEPS.md` | | All green; screenshots of each page |

Each phase ends with the admin tests green, so work can stop after any phase.

## Risks
- Widget tests find some things by text; restyling can break them without a behaviour change.
- New fonts must be bundled as assets (app size) or the existing app fonts reused. Default: reuse, unless the chosen design depends on its type.
- A dark-only design (B, F, I) needs a light variant or a forced-dark admin shell.
- New dashboard figures (for example week-on-week change) need real calculations and tests; nothing is shown that cannot be computed.

No feature flag: superadmin-only screens.

## Not part of the revamp (needs a separate decision)
- Forwarding alerts to the saved webhook (server work).
- Sharing keyword rules across devices (stored in `app_config`).
- A real "repair splits" action (rewrites money records).
