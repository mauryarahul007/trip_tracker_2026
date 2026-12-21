# Pending Feature Flag Cleanup & Stitch UI Build Tracker

**Last updated:** 2026-12-21  
**Baseline commit (`origin/main`):** `4e9aa4b6` (`v3.124.0`)  
**Google Stitch project:** `projects/11092132281039135773` (*"Flutter UI for trip tracker"*)  
**Target scope:** Shared flag registry (`src/types/admin.ts`, `src/utils/featureFlags.ts` → `node scripts/export-golden-fixtures.mjs`), Flutter app (`flutter_app/`), and Web app (`src/`).

> Everything listed as "Done (local)" below shipped in `4e9aa4b6` (`v3.124.0`), which is on `origin/main`. Work after that commit is local and uncommitted until you say "commit and push".

---

## 1. Feature Flag Registry Status

| Metric | Count |
| --- | ---: |
| Starting registry (before cleanup) | `237` |
| Retired so far (shipped in `v3.124.0`) | `25` |
| **Current live registry** | **`212`** |
| — Default **ON** | `154` |
| — Default **OFF** | `58` |
| — Dead flags (0 production refs) | `0` |
| Target lean registry | `~35–50` |

### Retired Already (25 flags — shipped in `v3.124.0`)
- **Dead flags (2):** `enableLifecycleNudges`, `enableWeatherItineraryNudges`
- **Batch 1 — Single-file Default-ON (11):** `cycleDestinationCovers`, `enableProgressiveNextUp`, `enableSpendWhoOwesWhom`, `enableAdvancedLocationSearch`, `enableSpendSectionChips`, `enableJumpToToday`, `enableSavedOfflineToast`, `enableGroupSpend`, `enablePassSorting`, `enableChecklistCategoryProgress`, `enableNotificationInboxPolish`
- **Batch 2 — 1–2 file Default-ON (12):** `enableTripsAppBarDiet`, `enableTidyMembers`, `enableLastSyncedCaption`, `enableOfflineFeedback`, `enableSettingsSearch`, `enableSettingsDataHub`, `enableSkeletonLoaders`, `enableShapedSkeletons`, `enableDeepLinkedTabs`, `enablePendingDots`, `enableHapticsSetting`, `enableSettingsSegmentedLists`

---

## 2. Pending Feature Flag Cleanup Plan (`212` → `~35–50`)

### Phase A — Remaining Small 1-File Default-ON Flags (43 total; 25 shown below)
Low-risk surgical retirements — bake each flag to `true`, remove dead fallback branch, update `src/utils/featureFlags.test.ts` and regenerate fixtures:
- `enableAppShortcuts` (`flutter_app/lib/app/deep_link_listener.dart`)
- `enableBalanceBars` (`flutter_app/lib/features/expenses/presentation/ledger_tab.dart`)
- `enableBalanceExplainer` (`flutter_app/lib/features/expenses/presentation/ledger_tab.dart`)
- `enableCloseoutPrompt` (`flutter_app/lib/features/expenses/presentation/ledger_tab.dart`)
- `enableCoachHints` (`flutter_app/lib/shared/widgets/coach_hint.dart`)
- `enableContextFab` (`flutter_app/lib/features/notes/presentation/notes_tab.dart`)
- `enableDailyTimeline` (`flutter_app/lib/features/expenses/presentation/ledger_tab.dart`)
- `enableExpenseHistory` (`flutter_app/lib/features/expenses/presentation/widgets/expense_detail_sheet.dart`)
- `enableGlobalSearch` (`flutter_app/lib/features/trips/presentation/trips_screen.dart`)
- `enableGuestJoin` (`flutter_app/lib/core/flags/compass_flags.dart`)
- `enableInteractiveCharts` (`flutter_app/lib/features/expenses/presentation/ledger_tab.dart`)
- `enableInviteCard` (`flutter_app/lib/features/trips/presentation/widgets/share_trip_sheet.dart`)
- `enableJoinCodePreview` (`flutter_app/lib/features/trips/presentation/widgets/join_code_sheet.dart`)
- `enableLiveLocationStaleAge` (`flutter_app/lib/features/travel/presentation/live_screen.dart`)
- `enableNotesQuickCapture` (`flutter_app/lib/features/notes/presentation/notes_tab.dart`)
- `enableNotificationActions` (`flutter_app/lib/features/notifications/presentation/notifications_screen.dart`)
- `enableNotificationDayGroups` (`flutter_app/lib/features/notifications/presentation/notifications_screen.dart`)
- `enablePartialSettleCoach` (`flutter_app/lib/features/expenses/presentation/widgets/settle_sheet.dart`)
- `enableQuickAmounts` (`flutter_app/lib/features/expenses/application/expense_form_controller.dart`)
- `enableSaveAndAddAnother` (`flutter_app/lib/features/expenses/application/expense_form_controller.dart`)
- `enableSavedFilters` (`flutter_app/lib/features/expenses/presentation/expenses_tab.dart`)
- `enableSettleAll` (`flutter_app/lib/features/expenses/presentation/ledger_tab.dart`)
- `enableSettleNudge` (`flutter_app/lib/features/expenses/presentation/widgets/settle_nudge_banner.dart`)
- `enableSettleRounding` (`flutter_app/lib/features/expenses/presentation/widgets/settle_sheet.dart`)
- `enableSettledCelebration` (`flutter_app/lib/features/expenses/presentation/ledger_tab.dart`)
- *(Run the Python audit script against `docs/flutter-migration/fixtures/flags.json` to pull the remaining 18 single-file flags.)*

### Phase B — Remaining 2-File Default-ON Flags (38 total; high-value picks)
- `enableAmountKeypad` (`expense_form_controller.dart` + `flags_page.dart` static cluster list)
- `enableCleanTopBar` (`trip_shell_screen.dart`, `trip_header_actions.dart`)
- `enableCompassMoney` (`compass_flags.dart` + `flags_page.dart` static cluster list)
- `enableDesktopRail` (`src/App.tsx`, `src/components/NavTabs.tsx`)
- `enableExpenseMultiSelect` (`expenses_tab.dart`, `expense_selection_bar.dart`)
- `enableExpenseTypeFilter` (`src/App.tsx`, `ExpenseFilterDrawer.tsx`)
- `enableFirstRunTour` (`onboarding_state.dart`, `trips_screen.dart`)
- `enableHorizonHubPin` / `enableHorizonHubWidgets` (`TripHubTab.tsx` + `flags_page.dart`)
- `enableHorizonNav` (`home_dock.dart` + `flags_page.dart`)
- `enableMapCollapsedByDefault` (`trip_shell_screen.dart`, `src/App.tsx`)
- `enableMemberDelete` (`member_roles.dart`, `members_tab.dart`)
- `enableOnboardingArt` (`onboarding_art.dart`, `onboarding_screen.dart`)
- `enablePassEditDelete` (`notes_tab.dart`, `pass_card.dart`)
- `enableQuickTripCreate` (`TripsListScreen.tsx`, `tripSuggest.ts`)
- `enableReceiptGallery` (`expenses_tab.dart`, `receipt_gallery_screen.dart`)
- Plus cross-platform Web+Flutter flags (`enableAdvancedSplits`, `enableCompactExpenseForm`, `enableDuplicateDetector`, `enableExpenseQuickFilterChips`, `enableItineraryPlanner`, `enableMemberMoneyRow`, `enableNotificationTypePrefs`, `enablePackingAssistant`, `enablePredictiveChips`).

### Phase C — Duplicate / Superseded Flag Pairs (Still Listed in `FlagCleanupSheet`)
1. `enableDockedKeypad ↔ enableAmountKeypad`
2. `enableSpendInsights ↔ enableInsightsV2`
3. `enableTripCardQuickAdd ↔ enableQuickAddSpeedDial`
4. `enableSummaryCollapse ↔ enableSummaryFocus`

### Phase D — Large Overlapping UI / Shell Flags (Dedicated Refactor Pass — Do NOT Bulk-Regex)
| Flag | Prod Files | Recommended Strategy |
| --- | ---: | --- |
| `enableHorizonUi` | `47` | Freeze Horizon as default shell once visual QA passes; collapse sequentially feature-by-feature |
| `enableWebCalmDesk` | `19` | Merge into standard Calm Desk layout after confirming `/ledger` test migration |
| `enableCalmPassportUi` | `12` | Keep as single top-level rollback switch until final shell graduation, then delete |
| `enableMotionPolish` | `12` | Graduate to always-ON (`enableReduceMotion` already covers accessibility opt-out) |
| `enableWebVisualPolish` | `9` | Graduate alongside `enableWebCalmDesk` |
| `enableNavPolish` | `9` | Collapse into default nav after `enableHorizonUi` |
| `enableCompassNav` | `7` | Retire once legacy `tab-menu` tests are updated |
| `enableWebTealTheme` | `5` | Graduate into default Calm Teal palette |

### Phase E — Product Decision Needed on Default-OFF Flags (58 flags)
Evaluate each group: **Promote to Default ON**, **Keep as Operational Toggle / Experiment**, or **Delete**:
- **Experimental / Pro / Beta:** `enableRouteStops`, `enableOfflineMapTiles`, `enableDataSaverMode`, `enableItemizedSplit`, `enableReceiptOcr`, `enableMultiTripAnalytics`, `enableBiometricAuth`, `enableDocumentVault`, `enableBurnRateInsight`, `enableDateRangeMembership`, `enableAutoCurrencyDetection`, `enableSplitExclusionDefaults`, `enableMultiPayerExpenses`, `enableSimplifyDebtsToggle`, `enableSplitwiseImport`, `enableCrossTripSearch`, `enableAmoledTheme`, `enableKeywordTagging`, `enableExpensePhotoLinking`, `enableExpenseDisputes`, `enableExpenseApprovalThreshold`, `enableDesktopCommandCenter`, `enableBentoHub`, `enableAmbientOutboxDrawer`, `enableChatFirstNav`, `enableChatReactionsAndReplies`, `enableChatOfflineOutbox`, `enableInChatEventCards`.
- **Keep intentionally as permanent kill switches / ops gates:** `boardingPassLogin`, `enablePwaInstallNudge`, `enableTripChat`, `enableCurrencyFx`, `enableTripCloseout`, `enableGeotagging`, `enableReduceMotion`, `enableVoiceInput`, `enableTripShareLink`.

---

## 3. Stitch UI Implementation Status (`projects/11092132281039135773`)

### Implemented & Included in This Local APK Build
| Surface | Stitch Node | Status | Notes |
| --- | --- | --- | --- |
| Trip Home (hero + counterparty + `Settle up` + sync pill) | `node_3369631452576791004` | Done | Shipped in `v3.123.0` (`285e079e`) |
| Trips Home (perforated dashed stubs + `Join` pill + `FittedBox`) | `node_13566062680695349771` | Done | Shipped in `v3.123.0` (`285e079e`) |
| Quick Add Expense (Option A 1-tap `+`, switcher, `Clone last`, `Date`, `Adjust`) | `node_12072367081273793738` | Done | Shipped in `v3.123.0` (`285e079e`) |
| Settle Up Sheet (animated capsule dots + `Full`/`Half` chips) | `node_7576706972856621509` | Done (local) | `horizon_settle_list.dart` |
| Itinerary Timeline (`AnimatedSwitcher` + `+ Add stop` ghost slot) | `node_3767290325329092271` | Done (local) | `horizon_itinerary.dart` |
| Checklist Flow (inline `"Add item..."` + animated progress + `AnimatedSize` `Done`) | `node_2328215240926210391` | Done (local) | `notes_tab.dart` |
| Expense Detail Receipt (dashed rule + proportional split bars) | `node_13215900279274345122` | Done (local) | `expense_detail_sheet.dart` |
| Chat & Polls (`TweenAnimationBuilder` poll bar fill) | `node_2604455148195393959` | Done (local) | `chat_pane.dart` |
| Custom Split Sheet (mode switcher height/motion) | `node_14313623621661337449` | Done (local) | `horizon_split_view.dart` |
| Trip Insights (`RepaintBoundary` on all 4 charts) | `node_6227282745456905427` | Done (local) | `spend_insights_v2.dart` |
| Receipt Scanner Sheet (dark-pine line-item cards + share bars) | `node_15994537701419039218` | Done (local) | `receipt_ocr_modal.dart` |
| Settings Me Hub (`HorizonThemePicker` Paper/Pine/Auto swatches) | `node_18438088752448650219` | Done (local) | `settings_widgets.dart` |
| Option B Onboarding + Staff Login (`Sign in to Ops Deck`) | `node_307321012006520021`, `node_13017973358439081739` | Done (local) | `login_screen.dart` |
| Ops Deck v2 Overview + 5-slot dock (`More` in AppBar) | `node_1377708237677921558` | Done (local) | `admin_home_screen.dart`, `overview_page.dart` |
| Ops Deck v2 Flags Console + `Global \| By Trip \| By Person` + Cleanup Audit Sheet | `node_12173677398457073961`, `node_4843458979545096007`, `node_1730713870682143760` | Done (local) | `flags_page.dart` |
| Ops Deck v2 Bug Ledger + Bug Detail Sheet | `node_5724153573024080311`, `node_6590258112361165346` | Done (local) | `bug_ledger_page.dart` |
| Ops Deck v2 Trips + Trip Diagnostics Sheet (with inline overrides) | `node_13683756450881933797`, `node_11738623663686470744` | Done (local) | `trips_page.dart` |
| Ops Deck v2 Users + User Detail Sheet (with inline overrides) | `node_4498551428384647385`, `node_658087379136824169` | Done (local) | `users_page.dart` |
| Ops Deck v2 Flag Detail Sheet (`TRAVELER IMPACT` card) | `node_14372411019793505600` | Done (local) | `flags_page.dart` |

### Pending / Remaining Stitch UI Polish Items
- [ ] **Dark Mode Trip Home QA** (`node_7334284370894457193`): Tokens match (`#0D1311`, `#17201D`, `#26322E`, `#ECF3EF`, `#4FD1C1`, `#4ADE9A`, `#FF8A75`), but needs visual pass on physical device for contrast, card borders, and chart legibility.
- [ ] **People / Invite / Sync screen** (`node_15733983185627157551`): Member list still uses functional tidy rows; full Stitch visual polish (status pills, invite hero card, sync health banner) is pending.
- [ ] **Receipt Scanner interactive member assignment pills** (`node_15994537701419039218`): Line-item cards and share bars are done; per-item member chip assignment to feed itemized splits directly is still pending.
- [ ] **Settings Me Hub full header/storage polish** (`node_18438088752448650219`): Theme swatches are done; passport-style profile header card and live storage/sync status pill bar are still pending.
- [ ] **Ops Deck inline override *creation* inside Trip/User Detail Sheets**: Viewing and 1-tap resetting active overrides is implemented; adding a *new* override directly from the Trip/User sheet (without switching to the Flags tab `By Trip` / `By Person`) is still pending.
- [ ] **Ops Deck `BugDetailSheet` quick status action buttons**: Status stepper + chips + `Save` are done; sticky bottom `Mark Fixed` / `Won't fix` / `Reopen` quick-action row from `node_6590258112361165346` is still pending.
- [ ] **Ops Deck `More` sheet visual polish**: `MorePage` opens cleanly from the AppBar `More` button, but its inner rows/sub-pages (`Analytics`, `Audit`, `Controls`, `Tools`, `Features`) have not yet been restyled to the Executive Paper Console cards.
- [ ] **Motion & smoothness audit on physical device** (`node_11973351228178166611`, `node_17086817451679428642`): Verify hero transitions, 120Hz scroll jank on long expense lists, and chart frame times.

---

## 4. Test Cleanup (11 stale assertions — fixed locally, step 1 of the ship plan)

All 11 were stale test setup, not app bugs. Fixed in tests only:

| Test file | Count | Cause | Fix |
| --- | ---: | --- | --- |
| `test/features/ux_batch3_test.dart` | `4` | The router redirect reads `enableHorizonUi` once, before any screen watches it. `flagProvider` is auto-dispose, so it saw "not loaded", fell back to the registry default (ON) and sent `/expenses` to `/ledger`, so `tab-menu` never rendered | `seedTrip` (`test/support/seed.dart`) now holds the trip's `enableHorizonUi` flag open |
| `test/features/ui_polish_test.dart` | `3` | Same redirect for `jump to today`; `notes-fab` and `checklist-empty` tests assumed Notes opens on Checklist, but it opens on Passes | Same `seedTrip` fix; tests now select the Checklist pane first |
| `test/features/horizon_screens_test.dart` | `4` | Trip Home hero is the Stitch progress flow: no `horizon-position-eyebrow/why/settle/receipt`, no settle plan or Simplify toggle on Home | Assertions moved to `horizon-hero-settle`, `horizon-hero-who`, `horizon-position-progress`, `YOU PAID`/`YOUR SHARE` |

Analyzer is clean (`flutter analyze`: 0 issues), including the old `trips_screen.dart:766` info.

**Product note:** the Simplified/Direct debt toggle (`horizon-simplify-toggle`) is no longer reachable from Trip Home (`progressHome` hides the settle plan). Confirm that is intended.

## 5. Build, Deploy & Git Checklist

```bash
# Build & install Flutter dev APK (mandatory flags)
export PATH="$HOME/development/flutter/bin:$HOME/Android/Sdk/platform-tools:$PATH"
cd flutter_app
flutter build apk --flavor dev --debug --dart-define-from-file=env/dev.json
adb install -r build/app/outputs/flutter-apk/app-dev-debug.apk
adb shell monkey -p com.triptracker.app.dev2 -c android.intent.category.LAUNCHER 1
```

Before committing/pushing to GitHub (only when explicitly commanded):
1. Bump version (`npm run release:minor` or `release:patch`), update `src/utils/changelog.ts`, and log an ADR in `decisions.md`.
2. Re-run full `npm run build && npm test` (verify all `114/114` test files pass).
3. Commit with thematic narrative commit message body.
