# What is not built yet

Snapshot: 2026-12-21, `origin/main` at `f816a2b4` (v3.124.2). Flag counts come from the code; the Stitch list comes from [PENDING_FLAGS_AND_STITCH_UI.md](PENDING_FLAGS_AND_STITCH_UI.md), not from Google Stitch itself (no Stitch connection is set up).

## 1. Screens and UI built locally (pending device check / commit)

- [x] **People / Invite / Sync screen** (`node_15733983185627157551`): added sync health banner (`people-sync-banner`), Invite hero card with join code, and Linked/Invited status pills in `members_tab.dart`.
- [x] **Receipt scanner: assign items to people** (`node_15994537701419039218`): added per-item interactive member toggle chips in `receipt_ocr_modal.dart` feeding `ReceiptItem.assignedMemberIds`.
- [x] **Settings profile header and storage/sync pill** (`node_18438088752448650219`): upgraded `SettingsProfileHeader` with storage usage and last-sync pill bar.
- [x] **Ops Deck: add a flag override from the Trip or User sheet.** Added inline `Add flag override` form (`trip-add-override-toggle` / `user-add-override-toggle`) reusing `setFlagOverride`.
- [x] **Ops Deck: Bug detail quick actions** (`Mark Fixed` / `Won't fix` / `Reopen` row) (`node_6590258112361165346`).
- [x] **Ops Deck: restyle `MorePage` & `FeaturesPage`** into Executive Paper hairline rows with mono tags and semantic dots (`analytics`, `audit`, `controls`, `tools` already use clean Material rows).

## 2. Built but not checked on a device

- [ ] **Dark mode Trip Home** (`node_7334284370894457193`): contrast, card borders, chart legibility.
- [ ] **Motion and smoothness** (`node_11973351228178166611`, `node_17086817451679428642`): hero transitions, scroll jank on long lists, chart frame times.

## 3. Flag cleanup status (**148 flags live**: 102 ON, 46 OFF; retired 11 in Batch 3 + `boardingPassLogin`, flipped 11 default-OFF flags ON for soak — 89 total retired from 237)

| Step | What is left | Notes |
|---|---|---|
| Retired in Batch 3 (11) | `enableGuestJoin`, `enableTripPolls`, `enableAmountKeypad`, `enableExpenseMultiSelect`, `enableExpenseQuickFilterChips`, `enableFirstRunTour`, `enablePassEditDelete`, `enableReceiptGallery`, `enableTripAccent`, `enableTripSwitcher`, `enableTripsOverview` | Clean 1–2 file Default-ON flags retired with obsolete `flagsOff` tests removed |
| Retired earlier (13) | `enableDesktopRail`, `enableVisualTravelTimeline`, `enableExpenseTypeFilter`, `enableMapCollapsedByDefault`, `enableQuickTripCreate`, `enableTravelerPassBack`, `enableHorizonHubWidgets`, `enableHorizonHubPin`, `enablePackingAssistant`, `enableMemberMoneyRow`, `enableTripCardQuickAdd`, `enableTripActivityLog`, `enableOnboardingArt` | Zero-conflict 2-file Default-ON flags baked cleanly across Web + Flutter |
| Leftover from Phase A | `enableTripGetStarted`, `enableJoinCodePreview` | Forced OFF in `pump_app.dart` test harness |
| Phase B remaining | 17 default-ON flags read in two files | Remaining 2-file flags carry multi-file tests or pre-load `?? false` semantics (`enableHorizonNav`) |
| Other default-ON | 28 in three files, 17 in four, 8 in five, 19 in six or more | Larger, plan one by one |
| Phase C | 2 pairs: spend insights/insights v2, summary collapse/summary focus | `enableTripCardQuickAdd` & `enableAmountKeypad` already retired |
| Phase D | Large shell flags: `enableHorizonUi` (47 files), `enableWebCalmDesk` (19), `enableMotionPolish` (12), `enableCalmPassportUi` (12), `enableWebVisualPolish` (9), `enableNavPolish` (9) | Keep as active rollback switches until final device QA |
| Phase E | 46 default-OFF flags | `boardingPassLogin` deleted; 11 everyday polish flags flipped Default ON for soak (`enableSimplifyDebtsToggle`, `enableStickyDayHeaders`, `enableCategoryColorRings`, `enableCategoryReorder`, `enableSyncQueueInspector`, `enableSettlementDateNote`, `enableBurnRateInsight`, `enableQuietHours`, `enableWhatsNewHub`, `enableFeatureSuggestions`, `enableAmbientOutboxDrawer`); 46 remain OFF |

## 4. Default-OFF features (hidden from travelers)

OFF does not mean unbuilt. "Code found" means the flag is referenced in app code; I did **not** test whether each feature works.

### Web and Flutter (25 remaining OFF)

Referenced on both.

`enableAchievements`, `enableAmoledTheme`, `enableBiometricAuth`, `enableChatFirstNav`, `enableChatOfflineOutbox`, `enableChatReactionsAndReplies`, `enableChatReadReceipts`, `enableCloseoutPulse`, `enableCrossTripSearch`, `enableDataSaverMode`, `enableDateRangeMembership`, `enableDemoSeeding`, `enableDigestNotifications`, `enableExpenseApprovalThreshold`, `enableExpenseDisputes`, `enableGrowthTelemetry`, `enableInChatEventCards`, `enableItemizedSplit`, `enableLiveLocationShare`, `enableMultiPayerExpenses`, `enableReceiptOcr`, `enableSettlementConfirmation`, `enableSettlementHistory`, `enableSplitExclusionDefaults`, `enableSplitwiseImport`

### Web only (17)

Referenced only in the web app, so probably missing from Flutter.

`enableAutoCurrencyDetection`, `enableChatAttachments`, `enableChatTypingIndicators`, `enableChatUnreadOnNotes`, `enableChatVoiceNotes`, `enableDesktopCommandCenter`, `enableDocumentVault`, `enableExpensePhotoLinking`, `enableKeywordTagging`, `enableMemberLastSeen`, `enableOfflineMapTiles`, `enableOfflineSnapshot`, `enablePwaInstallNudge`, `enableRouteStops`, `enableTabBackHistory`, `enableTripStackSort`, `enableTripbotNlExpenses`

### Flutter only (3 remaining OFF)

Referenced only in Flutter.

`enableBentoHub`, `enableTripCoverHeader`, `enableTripHeaderStrip`

### Referenced in Admin Analytics Only (1)

Previously listed as unreferenced, actually checked in `src/components/admin/AdminAnalyticsPage.tsx:73`.

`enableMultiTripAnalytics`

## 5. Open bugs and loose ends

- [x] **BUG-379 (local fix):** warmed `enableExtendedUndo`, `enablePersistentExpenseDraft`, `enableTripSwitcher`, and `enableScrollCompressDock` via `ref.watch(flagProvider(...))` in `members_tab.dart`, `notes_tab.dart`, `trip_shell_screen.dart`, `trip_activity_pane.dart`, and `notifications_screen.dart`.
- [ ] **BUG-306** (critical, in progress — defensive guard added): guarded `_todayKey` uniqueness in `expenses_tab.dart` so it can never attach to duplicate `SliverList` rows inside `RepaintBoundary`. Keep under device watch since original crash trace lacked file/line numbers.
- [ ] **Simplified / Direct debt toggle:** `enableSimplifyDebtsToggle` is now **Default ON** in Trip Settings; verify reachability on device from the Horizon flow.
- [ ] **Phone build:** your phone still has the earlier APK; rebuild/install to pick up `v3.124.2` member Delete fix + these local UI & bug fixes.
- [x] **`flutter_app/pubspec.yaml`** synced to `3.124.2+982`.
- [ ] **Full Flutter test run** (targeted 5-file batch executed locally; run full suite before next release if desired).
