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

## 3. Flag cleanup status (**160 flags live**: 102 ON, 58 OFF; retired 13 more in this pass — 77 total retired from 237)

| Step | What is left | Notes |
|---|---|---|
| Retired just now (13) | `enableDesktopRail`, `enableVisualTravelTimeline`, `enableExpenseTypeFilter`, `enableMapCollapsedByDefault`, `enableQuickTripCreate`, `enableTravelerPassBack`, `enableHorizonHubWidgets`, `enableHorizonHubPin`, `enablePackingAssistant`, `enableMemberMoneyRow`, `enableTripCardQuickAdd`, `enableTripActivityLog`, `enableOnboardingArt` | All 13 had zero conflicting tests and were baked cleanly across Web + Flutter |
| Leftover from Phase A | `enableGuestJoin`, `enableTripPolls`, `enableTripGetStarted`, `enableJoinCodePreview` | Have explicit `flagsOff` / `pump_app.dart` test opt-ins |
| Phase B remaining | 25 default-ON flags read in two files | All remaining 2-file flags carry explicit widget tests or pre-load `?? false` semantics (`enableHorizonNav`) |
| Other default-ON | 29 in three files, 17 in four, 8 in five, 19 in six or more | Larger, plan one by one |
| Phase C | 4 pairs: docked/amount keypad, spend insights/insights v2, summary collapse/summary focus | `enableTripCardQuickAdd` already retired above |
| Phase D | Large shell flags: `enableHorizonUi` (47 files), `enableWebCalmDesk` (19), `enableMotionPolish` (12), `enableCalmPassportUi` (12), `enableWebVisualPolish` (9), `enableNavPolish` (9) | One at a time, after device QA |
| Phase E | 58 default-OFF flags | Needs product decision: turn ON, keep as switch, or delete |

## 4. Default-OFF features (hidden from travelers)

OFF does not mean unbuilt. "Code found" means the flag is referenced in app code; I did **not** test whether each feature works.

### Web and Flutter (36)

Referenced on both.

`boardingPassLogin`, `enableAchievements`, `enableAmoledTheme`, `enableBiometricAuth`, `enableBurnRateInsight`, `enableCategoryColorRings`, `enableCategoryReorder`, `enableChatFirstNav`, `enableChatOfflineOutbox`, `enableChatReactionsAndReplies`, `enableChatReadReceipts`, `enableCloseoutPulse`, `enableCrossTripSearch`, `enableDataSaverMode`, `enableDateRangeMembership`, `enableDemoSeeding`, `enableDigestNotifications`, `enableExpenseApprovalThreshold`, `enableExpenseDisputes`, `enableFeatureSuggestions`, `enableGrowthTelemetry`, `enableInChatEventCards`, `enableItemizedSplit`, `enableLiveLocationShare`, `enableMultiPayerExpenses`, `enableQuietHours`, `enableReceiptOcr`, `enableSettlementConfirmation`, `enableSettlementDateNote`, `enableSettlementHistory`, `enableSimplifyDebtsToggle`, `enableSplitExclusionDefaults`, `enableSplitwiseImport`, `enableStickyDayHeaders`, `enableSyncQueueInspector`, `enableWhatsNewHub`

### Web only (17)

Referenced only in the web app, so probably missing from Flutter.

`enableAutoCurrencyDetection`, `enableChatAttachments`, `enableChatTypingIndicators`, `enableChatUnreadOnNotes`, `enableChatVoiceNotes`, `enableDesktopCommandCenter`, `enableDocumentVault`, `enableExpensePhotoLinking`, `enableKeywordTagging`, `enableMemberLastSeen`, `enableOfflineMapTiles`, `enableOfflineSnapshot`, `enablePwaInstallNudge`, `enableRouteStops`, `enableTabBackHistory`, `enableTripStackSort`, `enableTripbotNlExpenses`

### Flutter only (4)

Referenced only in Flutter.

`enableAmbientOutboxDrawer`, `enableBentoHub`, `enableTripCoverHeader`, `enableTripHeaderStrip`

### Referenced in Admin Analytics Only (1)

Previously listed as unreferenced, actually checked in `src/components/admin/AdminAnalyticsPage.tsx:73`.

`enableMultiTripAnalytics`

## 5. Open bugs and loose ends

- [x] **BUG-379 (local fix):** warmed `enableExtendedUndo`, `enablePersistentExpenseDraft`, `enableTripSwitcher`, and `enableScrollCompressDock` via `ref.watch(flagProvider(...))` in `members_tab.dart`, `notes_tab.dart`, `trip_shell_screen.dart`, `trip_activity_pane.dart`, and `notifications_screen.dart`.
- [ ] **BUG-306** (critical, in progress — defensive guard added): guarded `_todayKey` uniqueness in `expenses_tab.dart` so it can never attach to duplicate `SliverList` rows inside `RepaintBoundary`. Keep under device watch since original crash trace lacked file/line numbers.
- [ ] **Simplified / Direct debt toggle** is no longer reachable from the new Flutter Trip Home. Decide whether that is intended.
- [ ] **Phone build:** your phone still has the earlier APK; rebuild/install to pick up `v3.124.2` member Delete fix + these local UI & bug fixes.
- [x] **`flutter_app/pubspec.yaml`** synced to `3.124.2+982`.
- [ ] **Full Flutter test run** (targeted 5-file batch executed locally; run full suite before next release if desired).
