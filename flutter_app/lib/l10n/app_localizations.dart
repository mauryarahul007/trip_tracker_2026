import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations? of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
  }

  static const LocalizationsDelegate<AppLocalizations> delegate = _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates = <LocalizationsDelegate<dynamic>>[
    delegate,
    GlobalMaterialLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
  ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[Locale('en')];

  /// The title of the application
  ///
  /// In en, this message translates to:
  /// **'Trip Tracker'**
  String get appTitle;

  /// No description provided for @navTrips.
  ///
  /// In en, this message translates to:
  /// **'Trips'**
  String get navTrips;

  /// No description provided for @navChat.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get navChat;

  /// No description provided for @navExpenses.
  ///
  /// In en, this message translates to:
  /// **'Expenses'**
  String get navExpenses;

  /// No description provided for @navSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get navSummary;

  /// No description provided for @navAlerts.
  ///
  /// In en, this message translates to:
  /// **'Alerts'**
  String get navAlerts;

  /// No description provided for @navYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get navYou;

  /// No description provided for @navWallet.
  ///
  /// In en, this message translates to:
  /// **'Wallet'**
  String get navWallet;

  /// No description provided for @navActivity.
  ///
  /// In en, this message translates to:
  /// **'Activity'**
  String get navActivity;

  /// No description provided for @navMe.
  ///
  /// In en, this message translates to:
  /// **'Me'**
  String get navMe;

  /// No description provided for @ledHeroYouOwed.
  ///
  /// In en, this message translates to:
  /// **'You are owed'**
  String get ledHeroYouOwed;

  /// No description provided for @ledHeroYouOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe'**
  String get ledHeroYouOwe;

  /// No description provided for @ledHeroGroupOwed.
  ///
  /// In en, this message translates to:
  /// **'{name} is owed'**
  String ledHeroGroupOwed(String name);

  /// No description provided for @ledHeroGroupOwes.
  ///
  /// In en, this message translates to:
  /// **'{name} owes'**
  String ledHeroGroupOwes(String name);

  /// No description provided for @ledHeroSquare.
  ///
  /// In en, this message translates to:
  /// **'All square'**
  String get ledHeroSquare;

  /// No description provided for @ledHeroSquareOthers.
  ///
  /// In en, this message translates to:
  /// **'You\'re square · others still owe'**
  String get ledHeroSquareOthers;

  /// No description provided for @ledHeroOutstanding.
  ///
  /// In en, this message translates to:
  /// **'Still to settle'**
  String get ledHeroOutstanding;

  /// No description provided for @ledYourMoney.
  ///
  /// In en, this message translates to:
  /// **'Your money'**
  String get ledYourMoney;

  /// No description provided for @ledToReceive.
  ///
  /// In en, this message translates to:
  /// **'To receive'**
  String get ledToReceive;

  /// No description provided for @ledToPay.
  ///
  /// In en, this message translates to:
  /// **'To pay'**
  String get ledToPay;

  /// No description provided for @tripsStackAddClosed.
  ///
  /// In en, this message translates to:
  /// **'Add expense · trip closed'**
  String get tripsStackAddClosed;

  /// No description provided for @tripsStackAddArchived.
  ///
  /// In en, this message translates to:
  /// **'Add expense · trip archived'**
  String get tripsStackAddArchived;

  /// No description provided for @ledStubSpent.
  ///
  /// In en, this message translates to:
  /// **'Spent'**
  String get ledStubSpent;

  /// No description provided for @ledStubSettled.
  ///
  /// In en, this message translates to:
  /// **'Settled'**
  String get ledStubSettled;

  /// No description provided for @ledStubPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get ledStubPending;

  /// No description provided for @ledStubPayments.
  ///
  /// In en, this message translates to:
  /// **'{n, plural, =0{All paid} =1{1 payment} other{{n} payments}}'**
  String ledStubPayments(int n);

  /// No description provided for @ledNetOwed.
  ///
  /// In en, this message translates to:
  /// **'You\'re owed'**
  String get ledNetOwed;

  /// No description provided for @ledNetOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe'**
  String get ledNetOwe;

  /// No description provided for @ledNetSquare.
  ///
  /// In en, this message translates to:
  /// **'Square'**
  String get ledNetSquare;

  /// No description provided for @ledSettlementsSoFar.
  ///
  /// In en, this message translates to:
  /// **'Payments already recorded move this by {amount}.'**
  String ledSettlementsSoFar(String amount);

  /// No description provided for @ledGroupNoteOwed.
  ///
  /// In en, this message translates to:
  /// **'Your group {group} is owed {amount} in total. This page shows only you.'**
  String ledGroupNoteOwed(String group, String amount);

  /// No description provided for @ledGroupNoteOwes.
  ///
  /// In en, this message translates to:
  /// **'Your group {group} owes {amount} in total. This page shows only you.'**
  String ledGroupNoteOwes(String group, String amount);

  /// No description provided for @ledHowWorked.
  ///
  /// In en, this message translates to:
  /// **'How is this worked out?'**
  String get ledHowWorked;

  /// No description provided for @ledSettleStatus.
  ///
  /// In en, this message translates to:
  /// **'Settle-up'**
  String get ledSettleStatus;

  /// No description provided for @ledSettledOf.
  ///
  /// In en, this message translates to:
  /// **'{settled} of {total} settled'**
  String ledSettledOf(String settled, String total);

  /// No description provided for @ledStillToMove.
  ///
  /// In en, this message translates to:
  /// **'{amount} still to move'**
  String ledStillToMove(String amount);

  /// No description provided for @ledAllSquare.
  ///
  /// In en, this message translates to:
  /// **'Everyone is square'**
  String get ledAllSquare;

  /// No description provided for @ledConfirmedCount.
  ///
  /// In en, this message translates to:
  /// **'{count} confirmed'**
  String ledConfirmedCount(int count);

  /// No description provided for @ledWaitingOnYou.
  ///
  /// In en, this message translates to:
  /// **'{count} waiting on you'**
  String ledWaitingOnYou(int count);

  /// No description provided for @ledWaitingOnOthers.
  ///
  /// In en, this message translates to:
  /// **'{count} waiting on others'**
  String ledWaitingOnOthers(int count);

  /// No description provided for @ledPaymentsRecorded.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 payment recorded} other{{count} payments recorded}}'**
  String ledPaymentsRecorded(int count);

  /// No description provided for @ledYouPaidName.
  ///
  /// In en, this message translates to:
  /// **'You paid {name}'**
  String ledYouPaidName(String name);

  /// No description provided for @ledNamePaidYou.
  ///
  /// In en, this message translates to:
  /// **'{name} paid you'**
  String ledNamePaidYou(String name);

  /// No description provided for @ledStatusConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Confirmed'**
  String get ledStatusConfirmed;

  /// No description provided for @ledStatusPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get ledStatusPending;

  /// No description provided for @ledNoPaymentsYet.
  ///
  /// In en, this message translates to:
  /// **'No payments yet. Recorded settle-ups show here.'**
  String get ledNoPaymentsYet;

  /// No description provided for @ledMorePayments.
  ///
  /// In en, this message translates to:
  /// **'+{count} more in the history below'**
  String ledMorePayments(int count);

  /// No description provided for @ledYouPaid.
  ///
  /// In en, this message translates to:
  /// **'You paid'**
  String get ledYouPaid;

  /// No description provided for @ledYourShare.
  ///
  /// In en, this message translates to:
  /// **'Your share'**
  String get ledYourShare;

  /// No description provided for @ledDifference.
  ///
  /// In en, this message translates to:
  /// **'Difference'**
  String get ledDifference;

  /// No description provided for @ledPaidMore.
  ///
  /// In en, this message translates to:
  /// **'You paid more than your share, so others owe you (before settlements)'**
  String get ledPaidMore;

  /// No description provided for @ledPaidLess.
  ///
  /// In en, this message translates to:
  /// **'You paid less than your share, so you owe others (before settlements)'**
  String get ledPaidLess;

  /// No description provided for @ledPaidEven.
  ///
  /// In en, this message translates to:
  /// **'You paid exactly your share'**
  String get ledPaidEven;

  /// No description provided for @ledExplainTitle.
  ///
  /// In en, this message translates to:
  /// **'How your balance adds up'**
  String get ledExplainTitle;

  /// No description provided for @ledExplainTap.
  ///
  /// In en, this message translates to:
  /// **'Tap to see which expenses'**
  String get ledExplainTap;

  /// No description provided for @ledExplainEmpty.
  ///
  /// In en, this message translates to:
  /// **'No expenses move your balance yet'**
  String get ledExplainEmpty;

  /// No description provided for @ledExplainRow.
  ///
  /// In en, this message translates to:
  /// **'Paid {paid} · share {share}'**
  String ledExplainRow(String paid, String share);

  /// No description provided for @expSavedOffline.
  ///
  /// In en, this message translates to:
  /// **'Saved on this phone. It will sync when you\'re back online.'**
  String get expSavedOffline;

  /// No description provided for @ledProgress.
  ///
  /// In en, this message translates to:
  /// **'Settlement progress'**
  String get ledProgress;

  /// No description provided for @ledProgressLine.
  ///
  /// In en, this message translates to:
  /// **'{done} of {total} settled'**
  String ledProgressLine(String done, String total);

  /// No description provided for @ledProgressLeft.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 payment left} other{{count} payments left}} to square up'**
  String ledProgressLeft(int count);

  /// No description provided for @ledProgressDone.
  ///
  /// In en, this message translates to:
  /// **'Everyone is square'**
  String get ledProgressDone;

  /// No description provided for @ledSpendReport.
  ///
  /// In en, this message translates to:
  /// **'Spend report'**
  String get ledSpendReport;

  /// No description provided for @ledByCategory.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get ledByCategory;

  /// No description provided for @ledByPerson.
  ///
  /// In en, this message translates to:
  /// **'People'**
  String get ledByPerson;

  /// No description provided for @ledAllExpenses.
  ///
  /// In en, this message translates to:
  /// **'All expenses'**
  String get ledAllExpenses;

  /// No description provided for @ledShareOfTotal.
  ///
  /// In en, this message translates to:
  /// **'{percent}% of total'**
  String ledShareOfTotal(int percent);

  /// No description provided for @ledInsightTop.
  ///
  /// In en, this message translates to:
  /// **'Biggest spend: {name} at {percent}%'**
  String ledInsightTop(String name, int percent);

  /// No description provided for @ledPassTitle.
  ///
  /// In en, this message translates to:
  /// **'Settlement pass'**
  String get ledPassTitle;

  /// No description provided for @ledHeroTravellers.
  ///
  /// In en, this message translates to:
  /// **'Travellers'**
  String get ledHeroTravellers;

  /// No description provided for @ledSpendByCategory.
  ///
  /// In en, this message translates to:
  /// **'Spend by category'**
  String get ledSpendByCategory;

  /// No description provided for @ledWhoPaid.
  ///
  /// In en, this message translates to:
  /// **'Who paid'**
  String get ledWhoPaid;

  /// No description provided for @ledSpendMembers.
  ///
  /// In en, this message translates to:
  /// **'Members'**
  String get ledSpendMembers;

  /// No description provided for @ledSpendGroups.
  ///
  /// In en, this message translates to:
  /// **'Groups'**
  String get ledSpendGroups;

  /// No description provided for @ledSpendShare.
  ///
  /// In en, this message translates to:
  /// **'Their part {amount}'**
  String ledSpendShare(String amount);

  /// No description provided for @ledPaidLegend.
  ///
  /// In en, this message translates to:
  /// **'Bar = money they paid. Their part = their cut of all the costs.'**
  String get ledPaidLegend;

  /// No description provided for @mapNoRoute.
  ///
  /// In en, this message translates to:
  /// **'No route yet'**
  String get mapNoRoute;

  /// No description provided for @mapNoRouteHint.
  ///
  /// In en, this message translates to:
  /// **'Add the places you will visit to see the trip on a map.'**
  String get mapNoRouteHint;

  /// No description provided for @mapAddStops.
  ///
  /// In en, this message translates to:
  /// **'Add stops'**
  String get mapAddStops;

  /// No description provided for @mapOpenRoute.
  ///
  /// In en, this message translates to:
  /// **'Open route'**
  String get mapOpenRoute;

  /// No description provided for @ledStampSettled.
  ///
  /// In en, this message translates to:
  /// **'Settled'**
  String get ledStampSettled;

  /// No description provided for @ledStampNotSettled.
  ///
  /// In en, this message translates to:
  /// **'Not settled'**
  String get ledStampNotSettled;

  /// No description provided for @ledHeroTrip.
  ///
  /// In en, this message translates to:
  /// **'Trip'**
  String get ledHeroTrip;

  /// No description provided for @ledHeroOpen.
  ///
  /// In en, this message translates to:
  /// **'Open payments'**
  String get ledHeroOpen;

  /// No description provided for @ledFrom.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get ledFrom;

  /// No description provided for @ledTo.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get ledTo;

  /// No description provided for @ledModeFewest.
  ///
  /// In en, this message translates to:
  /// **'Fewest payments'**
  String get ledModeFewest;

  /// No description provided for @ledModePerPerson.
  ///
  /// In en, this message translates to:
  /// **'Per person'**
  String get ledModePerPerson;

  /// No description provided for @ledCountsSame.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 payment} other{{count} payments}} either way for this trip'**
  String ledCountsSame(int count);

  /// No description provided for @ledCountsSaves.
  ///
  /// In en, this message translates to:
  /// **'{simple, plural, =1{1 payment} other{{simple} payments}} instead of {direct}'**
  String ledCountsSaves(int simple, int direct);

  /// No description provided for @ledOthers.
  ///
  /// In en, this message translates to:
  /// **'Everyone else'**
  String get ledOthers;

  /// No description provided for @ledAllSettledYou.
  ///
  /// In en, this message translates to:
  /// **'You are all settled up'**
  String get ledAllSettledYou;

  /// No description provided for @ledNumbers.
  ///
  /// In en, this message translates to:
  /// **'Trip numbers'**
  String get ledNumbers;

  /// No description provided for @ledOpenInsights.
  ///
  /// In en, this message translates to:
  /// **'Open spend insights'**
  String get ledOpenInsights;

  /// No description provided for @navBalances.
  ///
  /// In en, this message translates to:
  /// **'Balances'**
  String get navBalances;

  /// No description provided for @navMembers.
  ///
  /// In en, this message translates to:
  /// **'Members'**
  String get navMembers;

  /// No description provided for @navNotes.
  ///
  /// In en, this message translates to:
  /// **'Notes'**
  String get navNotes;

  /// No description provided for @navSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get navSettings;

  /// No description provided for @actionCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get actionCancel;

  /// No description provided for @actionConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get actionConfirm;

  /// No description provided for @actionSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get actionSave;

  /// No description provided for @actionDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get actionDelete;

  /// No description provided for @actionUndo.
  ///
  /// In en, this message translates to:
  /// **'Undo'**
  String get actionUndo;

  /// No description provided for @actionRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get actionRetry;

  /// No description provided for @actionBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get actionBack;

  /// No description provided for @actionSignIn.
  ///
  /// In en, this message translates to:
  /// **'Sign In'**
  String get actionSignIn;

  /// No description provided for @actionSignOut.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get actionSignOut;

  /// No description provided for @actionClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get actionClose;

  /// No description provided for @actionCreateTrip.
  ///
  /// In en, this message translates to:
  /// **'Create Trip'**
  String get actionCreateTrip;

  /// No description provided for @statusOffline.
  ///
  /// In en, this message translates to:
  /// **'You are offline'**
  String get statusOffline;

  /// No description provided for @statusOfflineSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Changes will be queued and synced when reconnected'**
  String get statusOfflineSubtitle;

  /// No description provided for @statusConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected'**
  String get statusConnected;

  /// No description provided for @errorGenericTitle.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong'**
  String get errorGenericTitle;

  /// No description provided for @errorGenericMessage.
  ///
  /// In en, this message translates to:
  /// **'An unexpected error occurred. Please try again.'**
  String get errorGenericMessage;

  /// No description provided for @errorBoundaryTitle.
  ///
  /// In en, this message translates to:
  /// **'Application Error'**
  String get errorBoundaryTitle;

  /// No description provided for @errorBoundarySubtitle.
  ///
  /// In en, this message translates to:
  /// **'We encountered an unexpected problem. You can retry or return home.'**
  String get errorBoundarySubtitle;

  /// No description provided for @emptyTripsTitle.
  ///
  /// In en, this message translates to:
  /// **'No trips yet'**
  String get emptyTripsTitle;

  /// No description provided for @emptyTripsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Start by creating a trip or joining an existing one with an invite code.'**
  String get emptyTripsSubtitle;

  /// No description provided for @authWelcome.
  ///
  /// In en, this message translates to:
  /// **'Welcome to Trip Tracker'**
  String get authWelcome;

  /// No description provided for @authSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Plan trips, split expenses, and travel seamlessly together.'**
  String get authSubtitle;

  /// No description provided for @authTileSplit.
  ///
  /// In en, this message translates to:
  /// **'Split every cost'**
  String get authTileSplit;

  /// No description provided for @authTileFlights.
  ///
  /// In en, this message translates to:
  /// **'Boarding passes'**
  String get authTileFlights;

  /// No description provided for @authTileSettle.
  ///
  /// In en, this message translates to:
  /// **'Settle up fast'**
  String get authTileSettle;

  /// No description provided for @authTileOffline.
  ///
  /// In en, this message translates to:
  /// **'Works offline'**
  String get authTileOffline;

  /// No description provided for @authTileCrew.
  ///
  /// In en, this message translates to:
  /// **'Plan with your crew'**
  String get authTileCrew;

  /// No description provided for @authResetPassword.
  ///
  /// In en, this message translates to:
  /// **'Reset Password'**
  String get authResetPassword;

  /// No description provided for @authTerms.
  ///
  /// In en, this message translates to:
  /// **'Terms of Service'**
  String get authTerms;

  /// No description provided for @authPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get authPrivacy;

  /// No description provided for @authDeleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete Account'**
  String get authDeleteAccount;

  /// No description provided for @joinTripTitle.
  ///
  /// In en, this message translates to:
  /// **'Join Trip'**
  String get joinTripTitle;

  /// No description provided for @shareTripTitle.
  ///
  /// In en, this message translates to:
  /// **'Share Trip'**
  String get shareTripTitle;

  /// No description provided for @liveLocationTitle.
  ///
  /// In en, this message translates to:
  /// **'Live Location'**
  String get liveLocationTitle;

  /// No description provided for @smokeTestTitle.
  ///
  /// In en, this message translates to:
  /// **'Staging Smoke Test'**
  String get smokeTestTitle;

  /// No description provided for @smokeTestStatusConnecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting to Supabase staging...'**
  String get smokeTestStatusConnecting;

  /// No description provided for @smokeTestStatusSuccess.
  ///
  /// In en, this message translates to:
  /// **'Successfully connected and verified row read.'**
  String get smokeTestStatusSuccess;

  /// No description provided for @smokeTestStatusError.
  ///
  /// In en, this message translates to:
  /// **'Smoke test failed: '**
  String get smokeTestStatusError;

  /// No description provided for @authContinueGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get authContinueGoogle;

  /// No description provided for @authContinueApple.
  ///
  /// In en, this message translates to:
  /// **'Continue with Apple'**
  String get authContinueApple;

  /// No description provided for @authSignInsPaused.
  ///
  /// In en, this message translates to:
  /// **'New sign-ins are temporarily paused. Please check back shortly.'**
  String get authSignInsPaused;

  /// No description provided for @authEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get authEmail;

  /// No description provided for @authEmailHint.
  ///
  /// In en, this message translates to:
  /// **'you@example.com'**
  String get authEmailHint;

  /// No description provided for @authPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get authPassword;

  /// No description provided for @authForgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot Password?'**
  String get authForgotPassword;

  /// No description provided for @authSignUp.
  ///
  /// In en, this message translates to:
  /// **'Create Account'**
  String get authSignUp;

  /// No description provided for @authToggleToSignUp.
  ///
  /// In en, this message translates to:
  /// **'New here? Create an account'**
  String get authToggleToSignUp;

  /// No description provided for @authToggleToSignIn.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? Sign in'**
  String get authToggleToSignIn;

  /// No description provided for @authOr.
  ///
  /// In en, this message translates to:
  /// **'or'**
  String get authOr;

  /// No description provided for @authGuest.
  ///
  /// In en, this message translates to:
  /// **'Continue as guest'**
  String get authGuest;

  /// No description provided for @authDemo.
  ///
  /// In en, this message translates to:
  /// **'Try the demo'**
  String get authDemo;

  /// No description provided for @authErrorInvalid.
  ///
  /// In en, this message translates to:
  /// **'Invalid email or password.'**
  String get authErrorInvalid;

  /// No description provided for @authSuperadminLogin.
  ///
  /// In en, this message translates to:
  /// **'Superadmin login'**
  String get authSuperadminLogin;

  /// No description provided for @loginEdition.
  ///
  /// In en, this message translates to:
  /// **'Paradise Edition · 2026'**
  String get loginEdition;

  /// No description provided for @loginTagline.
  ///
  /// In en, this message translates to:
  /// **'Split costs effortlessly with travel companions anywhere on earth.'**
  String get loginTagline;

  /// No description provided for @loginChipOffline.
  ///
  /// In en, this message translates to:
  /// **'100% Offline-First'**
  String get loginChipOffline;

  /// No description provided for @loginChipSplits.
  ///
  /// In en, this message translates to:
  /// **'Smart Splits'**
  String get loginChipSplits;

  /// No description provided for @loginChipSync.
  ///
  /// In en, this message translates to:
  /// **'Instant Sync'**
  String get loginChipSync;

  /// No description provided for @loginPassenger.
  ///
  /// In en, this message translates to:
  /// **'Passenger'**
  String get loginPassenger;

  /// No description provided for @loginStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get loginStatus;

  /// No description provided for @loginPassengerYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get loginPassengerYou;

  /// No description provided for @loginNotSignedIn.
  ///
  /// In en, this message translates to:
  /// **'Not signed in'**
  String get loginNotSignedIn;

  /// No description provided for @loginBoardGoogle.
  ///
  /// In en, this message translates to:
  /// **'Board with Google'**
  String get loginBoardGoogle;

  /// No description provided for @loginBoardApple.
  ///
  /// In en, this message translates to:
  /// **'Board with Apple'**
  String get loginBoardApple;

  /// No description provided for @loginGateCode.
  ///
  /// In en, this message translates to:
  /// **'Gate code'**
  String get loginGateCode;

  /// No description provided for @loginSixDigits.
  ///
  /// In en, this message translates to:
  /// **'6 digits'**
  String get loginSixDigits;

  /// No description provided for @loginJoin.
  ///
  /// In en, this message translates to:
  /// **'Join'**
  String get loginJoin;

  /// No description provided for @loginStaff.
  ///
  /// In en, this message translates to:
  /// **'Staff'**
  String get loginStaff;

  /// No description provided for @adminTitle.
  ///
  /// In en, this message translates to:
  /// **'Superadmin'**
  String get adminTitle;

  /// No description provided for @adminSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Superadmin tools (flags, users, trips, analytics, audit, traveller preview) run in the web portal. You will be signed in automatically.'**
  String get adminSubtitle;

  /// No description provided for @adminOpenOpsDeck.
  ///
  /// In en, this message translates to:
  /// **'Open Ops Deck'**
  String get adminOpenOpsDeck;

  /// No description provided for @adminSignOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get adminSignOut;

  /// No description provided for @authSuperadminHint.
  ///
  /// In en, this message translates to:
  /// **'Admins only. Everyone else continues with Google.'**
  String get authSuperadminHint;

  /// No description provided for @authErrorNotSuperadmin.
  ///
  /// In en, this message translates to:
  /// **'This account is not a superadmin. Please continue with Google.'**
  String get authErrorNotSuperadmin;

  /// No description provided for @authErrorBanned.
  ///
  /// In en, this message translates to:
  /// **'This account has been suspended.'**
  String get authErrorBanned;

  /// No description provided for @authErrorNetwork.
  ///
  /// In en, this message translates to:
  /// **'Can\'t reach the server. Check your connection and try again.'**
  String get authErrorNetwork;

  /// No description provided for @authErrorGeneric.
  ///
  /// In en, this message translates to:
  /// **'Sign-in failed. Please try again.'**
  String get authErrorGeneric;

  /// No description provided for @authErrorEmailRequired.
  ///
  /// In en, this message translates to:
  /// **'Enter your email and password.'**
  String get authErrorEmailRequired;

  /// No description provided for @authLegal.
  ///
  /// In en, this message translates to:
  /// **'By continuing you agree to our Terms of Service and Privacy Policy.'**
  String get authLegal;

  /// No description provided for @resetRequestSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your account email and we\'ll send you a reset link.'**
  String get resetRequestSubtitle;

  /// No description provided for @resetSendLink.
  ///
  /// In en, this message translates to:
  /// **'Send Reset Link'**
  String get resetSendLink;

  /// No description provided for @resetRequestTitle.
  ///
  /// In en, this message translates to:
  /// **'Forgot your password?'**
  String get resetRequestTitle;

  /// No description provided for @resetCheckEmail.
  ///
  /// In en, this message translates to:
  /// **'Check your email'**
  String get resetCheckEmail;

  /// No description provided for @resetSentTo.
  ///
  /// In en, this message translates to:
  /// **'We sent a reset link to {email}'**
  String resetSentTo(String email);

  /// No description provided for @resetNewPasswordTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose a new password'**
  String get resetNewPasswordTitle;

  /// No description provided for @resetNewPassword.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get resetNewPassword;

  /// No description provided for @resetSavePassword.
  ///
  /// In en, this message translates to:
  /// **'Save Password'**
  String get resetSavePassword;

  /// No description provided for @resetPasswordTooShort.
  ///
  /// In en, this message translates to:
  /// **'Use at least 8 characters.'**
  String get resetPasswordTooShort;

  /// No description provided for @resetPasswordUpdated.
  ///
  /// In en, this message translates to:
  /// **'Password updated.'**
  String get resetPasswordUpdated;

  /// No description provided for @lockTitle.
  ///
  /// In en, this message translates to:
  /// **'Trip Tracker is Locked'**
  String get lockTitle;

  /// No description provided for @lockSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Authenticate with Face ID, Touch ID or your device passcode to continue.'**
  String get lockSubtitle;

  /// No description provided for @lockUnlock.
  ///
  /// In en, this message translates to:
  /// **'Unlock'**
  String get lockUnlock;

  /// No description provided for @lockFailed.
  ///
  /// In en, this message translates to:
  /// **'Biometric verification failed. Tap to try again.'**
  String get lockFailed;

  /// No description provided for @lockReason.
  ///
  /// In en, this message translates to:
  /// **'Unlock Trip Tracker'**
  String get lockReason;

  /// No description provided for @onboardingWelcomeTitle.
  ///
  /// In en, this message translates to:
  /// **'Welcome to Trip Tracker'**
  String get onboardingWelcomeTitle;

  /// No description provided for @onboardingWelcomeBody.
  ///
  /// In en, this message translates to:
  /// **'Plan trips, track shared expenses, and settle up — all offline-first.'**
  String get onboardingWelcomeBody;

  /// No description provided for @onboardingTripTitle.
  ///
  /// In en, this message translates to:
  /// **'Create Your First Trip'**
  String get onboardingTripTitle;

  /// No description provided for @onboardingTripBody.
  ///
  /// In en, this message translates to:
  /// **'Add a destination, dates, and members. Everyone can log expenses in real time.'**
  String get onboardingTripBody;

  /// No description provided for @onboardingExpenseTitle.
  ///
  /// In en, this message translates to:
  /// **'Log & Split Expenses'**
  String get onboardingExpenseTitle;

  /// No description provided for @onboardingExpenseBody.
  ///
  /// In en, this message translates to:
  /// **'Snap receipts, auto-suggest categories, and split bills equally or by exact amounts.'**
  String get onboardingExpenseBody;

  /// No description provided for @onboardingNext.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get onboardingNext;

  /// No description provided for @onboardingSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get onboardingSkip;

  /// No description provided for @onboardingGetStarted.
  ///
  /// In en, this message translates to:
  /// **'Get started'**
  String get onboardingGetStarted;

  /// No description provided for @authTripCodeHint.
  ///
  /// In en, this message translates to:
  /// **'Enter 6-digit trip code'**
  String get authTripCodeHint;

  /// No description provided for @tripsTitle.
  ///
  /// In en, this message translates to:
  /// **'My Trips'**
  String get tripsTitle;

  /// No description provided for @tripsSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search trips'**
  String get tripsSearchHint;

  /// No description provided for @tripsSortDate.
  ///
  /// In en, this message translates to:
  /// **'Newest first'**
  String get tripsSortDate;

  /// No description provided for @tripsSortName.
  ///
  /// In en, this message translates to:
  /// **'Name (A–Z)'**
  String get tripsSortName;

  /// No description provided for @tripsViewOptions.
  ///
  /// In en, this message translates to:
  /// **'View and sort'**
  String get tripsViewOptions;

  /// No description provided for @tripsNewTrip.
  ///
  /// In en, this message translates to:
  /// **'New Trip'**
  String get tripsNewTrip;

  /// No description provided for @tripsJoinWithCode.
  ///
  /// In en, this message translates to:
  /// **'Join with Code'**
  String get tripsJoinWithCode;

  /// No description provided for @tripsArchivedSection.
  ///
  /// In en, this message translates to:
  /// **'Archived ({count})'**
  String tripsArchivedSection(int count);

  /// No description provided for @tripsNoMatches.
  ///
  /// In en, this message translates to:
  /// **'No trips match your search.'**
  String get tripsNoMatches;

  /// No description provided for @tripsLoadError.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load your trips.'**
  String get tripsLoadError;

  /// No description provided for @tripStartsIn.
  ///
  /// In en, this message translates to:
  /// **'Starts in {days} days'**
  String tripStartsIn(int days);

  /// No description provided for @tripStartsTomorrow.
  ///
  /// In en, this message translates to:
  /// **'Starts tomorrow'**
  String get tripStartsTomorrow;

  /// No description provided for @tripDayOf.
  ///
  /// In en, this message translates to:
  /// **'Day {day} of {total}'**
  String tripDayOf(int day, int total);

  /// No description provided for @tripEnded.
  ///
  /// In en, this message translates to:
  /// **'Ended'**
  String get tripEnded;

  /// No description provided for @tripBadgeArchived.
  ///
  /// In en, this message translates to:
  /// **'Archived'**
  String get tripBadgeArchived;

  /// No description provided for @tripBadgeClosed.
  ///
  /// In en, this message translates to:
  /// **'Closed'**
  String get tripBadgeClosed;

  /// No description provided for @tripBadgeFrozen.
  ///
  /// In en, this message translates to:
  /// **'Frozen'**
  String get tripBadgeFrozen;

  /// No description provided for @tripTravelers.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 traveler} other{{count} travelers}}'**
  String tripTravelers(int count);

  /// No description provided for @tripExpenseCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{No expenses} =1{1 expense} other{{count} expenses}}'**
  String tripExpenseCount(int count);

  /// No description provided for @tripsJourneys.
  ///
  /// In en, this message translates to:
  /// **'Departures'**
  String get tripsJourneys;

  /// No description provided for @tripsHeaderCount.
  ///
  /// In en, this message translates to:
  /// **'{total, plural, =1{1 trip} other{{total} trips}} · {active} active'**
  String tripsHeaderCount(int total, int active);

  /// No description provided for @tripsJoinShort.
  ///
  /// In en, this message translates to:
  /// **'Join'**
  String get tripsJoinShort;

  /// No description provided for @tripsSearch.
  ///
  /// In en, this message translates to:
  /// **'Search trips'**
  String get tripsSearch;

  /// No description provided for @tripDaysCount.
  ///
  /// In en, this message translates to:
  /// **'{n} Days'**
  String tripDaysCount(int n);

  /// No description provided for @tripSpentLabel.
  ///
  /// In en, this message translates to:
  /// **'{amount} spent'**
  String tripSpentLabel(String amount);

  /// No description provided for @tripsViewCards.
  ///
  /// In en, this message translates to:
  /// **'Card view'**
  String get tripsViewCards;

  /// No description provided for @tripsViewList.
  ///
  /// In en, this message translates to:
  /// **'List view'**
  String get tripsViewList;

  /// No description provided for @tripsStackSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get tripsStackSkip;

  /// No description provided for @tripsStackOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get tripsStackOpen;

  /// No description provided for @tripsStackPosition.
  ///
  /// In en, this message translates to:
  /// **'{n} of {total}'**
  String tripsStackPosition(int n, int total);

  /// No description provided for @tripArchive.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get tripArchive;

  /// No description provided for @tripUnarchive.
  ///
  /// In en, this message translates to:
  /// **'Unarchive'**
  String get tripUnarchive;

  /// No description provided for @tripArchived.
  ///
  /// In en, this message translates to:
  /// **'Trip archived'**
  String get tripArchived;

  /// No description provided for @tripUnarchived.
  ///
  /// In en, this message translates to:
  /// **'Trip restored'**
  String get tripUnarchived;

  /// No description provided for @tripDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete trip'**
  String get tripDelete;

  /// No description provided for @tripDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete this trip?'**
  String get tripDeleteTitle;

  /// No description provided for @tripDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'This permanently deletes {name} for everyone, including all expenses and chat.'**
  String tripDeleteBody(String name);

  /// No description provided for @tripDeleted.
  ///
  /// In en, this message translates to:
  /// **'Trip deleted'**
  String get tripDeleted;

  /// No description provided for @syncPending.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Syncing 1 change} other{Syncing {count} changes}}'**
  String syncPending(int count);

  /// No description provided for @syncIssue.
  ///
  /// In en, this message translates to:
  /// **'Sync issue: tap to review'**
  String get syncIssue;

  /// No description provided for @syncSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Sync queue'**
  String get syncSheetTitle;

  /// No description provided for @syncRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get syncRetry;

  /// No description provided for @syncDiscard.
  ///
  /// In en, this message translates to:
  /// **'Discard'**
  String get syncDiscard;

  /// No description provided for @discardChangesTitle.
  ///
  /// In en, this message translates to:
  /// **'Discard changes?'**
  String get discardChangesTitle;

  /// No description provided for @discardChangesBody.
  ///
  /// In en, this message translates to:
  /// **'What you typed here has not been saved.'**
  String get discardChangesBody;

  /// No description provided for @discardKeepEditing.
  ///
  /// In en, this message translates to:
  /// **'Keep editing'**
  String get discardKeepEditing;

  /// No description provided for @createTripTitle.
  ///
  /// In en, this message translates to:
  /// **'Create Trip'**
  String get createTripTitle;

  /// No description provided for @createTripSectionWhere.
  ///
  /// In en, this message translates to:
  /// **'Where'**
  String get createTripSectionWhere;

  /// No description provided for @createTripSectionWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get createTripSectionWhen;

  /// No description provided for @createTripSectionMoney.
  ///
  /// In en, this message translates to:
  /// **'Money'**
  String get createTripSectionMoney;

  /// No description provided for @fieldTripName.
  ///
  /// In en, this message translates to:
  /// **'Trip name'**
  String get fieldTripName;

  /// No description provided for @fieldTripNameHint.
  ///
  /// In en, this message translates to:
  /// **'Goa weekend'**
  String get fieldTripNameHint;

  /// No description provided for @fieldDestination.
  ///
  /// In en, this message translates to:
  /// **'Destination'**
  String get fieldDestination;

  /// No description provided for @fieldDates.
  ///
  /// In en, this message translates to:
  /// **'Dates'**
  String get fieldDates;

  /// No description provided for @fieldCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get fieldCurrency;

  /// No description provided for @createTripNameRequired.
  ///
  /// In en, this message translates to:
  /// **'Give your trip a name.'**
  String get createTripNameRequired;

  /// No description provided for @createTripDatesRequired.
  ///
  /// In en, this message translates to:
  /// **'Pick the trip dates.'**
  String get createTripDatesRequired;

  /// No description provided for @createTripCreating.
  ///
  /// In en, this message translates to:
  /// **'Creating…'**
  String get createTripCreating;

  /// No description provided for @backAgainToExit.
  ///
  /// In en, this message translates to:
  /// **'Press back again to exit'**
  String get backAgainToExit;

  /// No description provided for @tripSettingsComingSoon.
  ///
  /// In en, this message translates to:
  /// **'Trip settings arrive in a later update.'**
  String get tripSettingsComingSoon;

  /// No description provided for @joinInvitedTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re invited to \"{trip}\"'**
  String joinInvitedTitle(String trip);

  /// No description provided for @joinAlreadyOnTrip.
  ///
  /// In en, this message translates to:
  /// **'{names} is already on this trip.'**
  String joinAlreadyOnTrip(String names);

  /// No description provided for @joinAlreadyOnTripPlural.
  ///
  /// In en, this message translates to:
  /// **'{names} are already on this trip.'**
  String joinAlreadyOnTripPlural(String names);

  /// No description provided for @joinSignInPrompt.
  ///
  /// In en, this message translates to:
  /// **'Sign in to join this trip.'**
  String get joinSignInPrompt;

  /// No description provided for @joinGuestsCantJoin.
  ///
  /// In en, this message translates to:
  /// **'Guest mode can\'t join shared trips. Sign in to continue.'**
  String get joinGuestsCantJoin;

  /// No description provided for @joinGuestCta.
  ///
  /// In en, this message translates to:
  /// **'Join with just your name'**
  String get joinGuestCta;

  /// No description provided for @joinGuestNameTitle.
  ///
  /// In en, this message translates to:
  /// **'What should we call you?'**
  String get joinGuestNameTitle;

  /// No description provided for @joinGuestNameHint.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get joinGuestNameHint;

  /// No description provided for @joinGuestNameHelp.
  ///
  /// In en, this message translates to:
  /// **'No account needed. Sign in later to keep this trip on any phone.'**
  String get joinGuestNameHelp;

  /// No description provided for @joinCheckingInvite.
  ///
  /// In en, this message translates to:
  /// **'Checking your invite…'**
  String get joinCheckingInvite;

  /// No description provided for @joinJoiningTrip.
  ///
  /// In en, this message translates to:
  /// **'Joining the trip…'**
  String get joinJoiningTrip;

  /// No description provided for @joinMoreSignIn.
  ///
  /// In en, this message translates to:
  /// **'More sign-in options'**
  String get joinMoreSignIn;

  /// No description provided for @joinPickTitle.
  ///
  /// In en, this message translates to:
  /// **'Join \"{trip}\"'**
  String joinPickTitle(String trip);

  /// No description provided for @joinPickSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Which traveler are you?'**
  String get joinPickSubtitle;

  /// No description provided for @joinImMember.
  ///
  /// In en, this message translates to:
  /// **'I\'m {name}'**
  String joinImMember(String name);

  /// No description provided for @joinClaimedByOther.
  ///
  /// In en, this message translates to:
  /// **'That member was just claimed by someone else. Pick another.'**
  String get joinClaimedByOther;

  /// No description provided for @joinAlreadyInTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re already in \"{trip}\"'**
  String joinAlreadyInTitle(String trip);

  /// No description provided for @joinYoureAdmin.
  ///
  /// In en, this message translates to:
  /// **'You\'re the admin of this trip.'**
  String get joinYoureAdmin;

  /// No description provided for @joinAlreadyClaimed.
  ///
  /// In en, this message translates to:
  /// **'You\'ve already claimed your spot on this trip.'**
  String get joinAlreadyClaimed;

  /// No description provided for @joinOpenTrip.
  ///
  /// In en, this message translates to:
  /// **'Open trip'**
  String get joinOpenTrip;

  /// No description provided for @joinEveryoneTitle.
  ///
  /// In en, this message translates to:
  /// **'Everyone\'s already joined'**
  String get joinEveryoneTitle;

  /// No description provided for @joinEveryoneBody.
  ///
  /// In en, this message translates to:
  /// **'All members of \"{trip}\" have already claimed their spot. Ask the trip admin if you think this is a mistake.'**
  String joinEveryoneBody(String trip);

  /// No description provided for @joinInvalidTitle.
  ///
  /// In en, this message translates to:
  /// **'Invite not found'**
  String get joinInvalidTitle;

  /// No description provided for @joinInvalidBody.
  ///
  /// In en, this message translates to:
  /// **'This invite code doesn\'t match any trip. Double-check the link, or ask the trip admin to resend it.'**
  String get joinInvalidBody;

  /// No description provided for @joinGoToTrips.
  ///
  /// In en, this message translates to:
  /// **'Go to my trips'**
  String get joinGoToTrips;

  /// No description provided for @joinBackToSignIn.
  ///
  /// In en, this message translates to:
  /// **'Back to sign in'**
  String get joinBackToSignIn;

  /// No description provided for @joinErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load this invite'**
  String get joinErrorTitle;

  /// No description provided for @joinTooManyAttempts.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Try again in {time}.'**
  String joinTooManyAttempts(String time);

  /// No description provided for @joinEnterCodeTitle.
  ///
  /// In en, this message translates to:
  /// **'Join with a trip code'**
  String get joinEnterCodeTitle;

  /// No description provided for @joinEnterCodeAction.
  ///
  /// In en, this message translates to:
  /// **'Join'**
  String get joinEnterCodeAction;

  /// No description provided for @joinCodeInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-character code from your invite.'**
  String get joinCodeInvalid;

  /// No description provided for @shareEyebrow.
  ///
  /// In en, this message translates to:
  /// **'Trip Tracker · Trip summary'**
  String get shareEyebrow;

  /// No description provided for @shareTravelers.
  ///
  /// In en, this message translates to:
  /// **'Travelers'**
  String get shareTravelers;

  /// No description provided for @shareExpenses.
  ///
  /// In en, this message translates to:
  /// **'Expenses'**
  String get shareExpenses;

  /// No description provided for @shareTotalSpend.
  ///
  /// In en, this message translates to:
  /// **'Total spend'**
  String get shareTotalSpend;

  /// No description provided for @shareEndedTitle.
  ///
  /// In en, this message translates to:
  /// **'This link has ended'**
  String get shareEndedTitle;

  /// No description provided for @shareEndedBody.
  ///
  /// In en, this message translates to:
  /// **'It was turned off or has expired. Ask the trip organizer for a fresh link.'**
  String get shareEndedBody;

  /// No description provided for @shareLoadError.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load this trip summary.'**
  String get shareLoadError;

  /// No description provided for @inviteSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Invite travelers'**
  String get inviteSheetTitle;

  /// No description provided for @inviteJoinCode.
  ///
  /// In en, this message translates to:
  /// **'Join code'**
  String get inviteJoinCode;

  /// No description provided for @inviteCopyCode.
  ///
  /// In en, this message translates to:
  /// **'Copy code'**
  String get inviteCopyCode;

  /// No description provided for @inviteCopyLink.
  ///
  /// In en, this message translates to:
  /// **'Copy link'**
  String get inviteCopyLink;

  /// No description provided for @inviteShare.
  ///
  /// In en, this message translates to:
  /// **'Share invite'**
  String get inviteShare;

  /// No description provided for @inviteCodePending.
  ///
  /// In en, this message translates to:
  /// **'Your join code appears after this trip finishes syncing.'**
  String get inviteCodePending;

  /// No description provided for @inviteCopied.
  ///
  /// In en, this message translates to:
  /// **'Copied'**
  String get inviteCopied;

  /// No description provided for @inviteShareText.
  ///
  /// In en, this message translates to:
  /// **'Join my trip \"{trip}\" on Trip Tracker: {link} (code {code})'**
  String inviteShareText(String trip, String link, String code);

  /// No description provided for @viewOnlyTitle.
  ///
  /// In en, this message translates to:
  /// **'View-only link'**
  String get viewOnlyTitle;

  /// No description provided for @viewOnlyBody.
  ///
  /// In en, this message translates to:
  /// **'Anyone with this link can see a read-only summary. It expires after 30 days and you can turn it off any time.'**
  String get viewOnlyBody;

  /// No description provided for @viewOnlyCreate.
  ///
  /// In en, this message translates to:
  /// **'Create view-only link'**
  String get viewOnlyCreate;

  /// No description provided for @viewOnlyRevoke.
  ///
  /// In en, this message translates to:
  /// **'Turn off link'**
  String get viewOnlyRevoke;

  /// No description provided for @viewOnlyActiveUntil.
  ///
  /// In en, this message translates to:
  /// **'Active until {date}'**
  String viewOnlyActiveUntil(String date);

  /// No description provided for @viewOnlyOffline.
  ///
  /// In en, this message translates to:
  /// **'Connect to the internet to change the view-only link.'**
  String get viewOnlyOffline;

  /// No description provided for @viewOnlyOwnerOnly.
  ///
  /// In en, this message translates to:
  /// **'Only the trip owner or an admin can manage this link.'**
  String get viewOnlyOwnerOnly;

  /// No description provided for @viewOnlyShareText.
  ///
  /// In en, this message translates to:
  /// **'Trip summary for \"{trip}\": {link}'**
  String viewOnlyShareText(String trip, String link);

  /// No description provided for @expAdd.
  ///
  /// In en, this message translates to:
  /// **'Add expense'**
  String get expAdd;

  /// No description provided for @expQuickAddHint.
  ///
  /// In en, this message translates to:
  /// **'Type a sentence or speak, we fill in the rest'**
  String get expQuickAddHint;

  /// No description provided for @expFullForm.
  ///
  /// In en, this message translates to:
  /// **'Full form'**
  String get expFullForm;

  /// No description provided for @expFullFormHint.
  ///
  /// In en, this message translates to:
  /// **'Choose the payer, split and category yourself'**
  String get expFullFormHint;

  /// No description provided for @expSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search expenses'**
  String get expSearchHint;

  /// No description provided for @expFilters.
  ///
  /// In en, this message translates to:
  /// **'Filters'**
  String get expFilters;

  /// No description provided for @expClearFilters.
  ///
  /// In en, this message translates to:
  /// **'Clear filters'**
  String get expClearFilters;

  /// No description provided for @expNone.
  ///
  /// In en, this message translates to:
  /// **'No expenses yet'**
  String get expNone;

  /// No description provided for @expNoneBody.
  ///
  /// In en, this message translates to:
  /// **'Add the first expense to start splitting costs.'**
  String get expNoneBody;

  /// No description provided for @expNoMatches.
  ///
  /// In en, this message translates to:
  /// **'No expenses match these filters.'**
  String get expNoMatches;

  /// No description provided for @expLoadMore.
  ///
  /// In en, this message translates to:
  /// **'Load more'**
  String get expLoadMore;

  /// No description provided for @expTotalSpent.
  ///
  /// In en, this message translates to:
  /// **'Total spent'**
  String get expTotalSpent;

  /// No description provided for @expPerPerson.
  ///
  /// In en, this message translates to:
  /// **'Per person'**
  String get expPerPerson;

  /// No description provided for @expTopCategory.
  ///
  /// In en, this message translates to:
  /// **'Top category'**
  String get expTopCategory;

  /// No description provided for @expSettlements.
  ///
  /// In en, this message translates to:
  /// **'Settlements'**
  String get expSettlements;

  /// No description provided for @expExpandAll.
  ///
  /// In en, this message translates to:
  /// **'Expand all days'**
  String get expExpandAll;

  /// No description provided for @expCollapseAll.
  ///
  /// In en, this message translates to:
  /// **'Collapse all days'**
  String get expCollapseAll;

  /// No description provided for @expRecycleBin.
  ///
  /// In en, this message translates to:
  /// **'Recycle bin'**
  String get expRecycleBin;

  /// No description provided for @expCompactView.
  ///
  /// In en, this message translates to:
  /// **'Compact rows'**
  String get expCompactView;

  /// No description provided for @expAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get expAll;

  /// No description provided for @expPaidByMe.
  ///
  /// In en, this message translates to:
  /// **'Paid by me'**
  String get expPaidByMe;

  /// No description provided for @expInvolvesMe.
  ///
  /// In en, this message translates to:
  /// **'Involves me'**
  String get expInvolvesMe;

  /// No description provided for @expDayTotal.
  ///
  /// In en, this message translates to:
  /// **'{amount}'**
  String expDayTotal(String amount);

  /// No description provided for @expDaySemantics.
  ///
  /// In en, this message translates to:
  /// **'{date}, {count, plural, =1{1 expense} other{{count} expenses}}, total {amount}'**
  String expDaySemantics(String date, int count, String amount);

  /// No description provided for @filterTraveler.
  ///
  /// In en, this message translates to:
  /// **'Traveler'**
  String get filterTraveler;

  /// No description provided for @filterCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get filterCategory;

  /// No description provided for @filterFrom.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get filterFrom;

  /// No description provided for @filterTo.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get filterTo;

  /// No description provided for @filterMin.
  ///
  /// In en, this message translates to:
  /// **'Min amount'**
  String get filterMin;

  /// No description provided for @filterMax.
  ///
  /// In en, this message translates to:
  /// **'Max amount'**
  String get filterMax;

  /// No description provided for @filterApply.
  ///
  /// In en, this message translates to:
  /// **'Apply'**
  String get filterApply;

  /// No description provided for @filterAny.
  ///
  /// In en, this message translates to:
  /// **'Any'**
  String get filterAny;

  /// No description provided for @filterShow.
  ///
  /// In en, this message translates to:
  /// **'Show'**
  String get filterShow;

  /// No description provided for @filterResults.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Show 1 expense} other{Show {count} expenses}}'**
  String filterResults(int count);

  /// No description provided for @rowYourShare.
  ///
  /// In en, this message translates to:
  /// **'your share {amount}'**
  String rowYourShare(String amount);

  /// No description provided for @rowPayers.
  ///
  /// In en, this message translates to:
  /// **'{count} payers'**
  String rowPayers(int count);

  /// No description provided for @rowPaidBy.
  ///
  /// In en, this message translates to:
  /// **'Paid by {name}'**
  String rowPaidBy(String name);

  /// No description provided for @expAllExpenses.
  ///
  /// In en, this message translates to:
  /// **'All Expenses'**
  String get expAllExpenses;

  /// No description provided for @expDayN.
  ///
  /// In en, this message translates to:
  /// **'DAY {n}'**
  String expDayN(int n);

  /// No description provided for @rowSplitWith.
  ///
  /// In en, this message translates to:
  /// **'Split with {count}'**
  String rowSplitWith(int count);

  /// No description provided for @rowGetBack.
  ///
  /// In en, this message translates to:
  /// **'you get back {amount}'**
  String rowGetBack(String amount);

  /// No description provided for @rowRemovedMember.
  ///
  /// In en, this message translates to:
  /// **'Removed member'**
  String get rowRemovedMember;

  /// No description provided for @rowReceipt.
  ///
  /// In en, this message translates to:
  /// **'Receipt attached'**
  String get rowReceipt;

  /// No description provided for @rowRefund.
  ///
  /// In en, this message translates to:
  /// **'Refund'**
  String get rowRefund;

  /// No description provided for @rowRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get rowRefunded;

  /// No description provided for @rowRefundTo.
  ///
  /// In en, this message translates to:
  /// **'Back to {name}'**
  String rowRefundTo(String name);

  /// No description provided for @rowDisputed.
  ///
  /// In en, this message translates to:
  /// **'Disputed'**
  String get rowDisputed;

  /// No description provided for @rowPendingApproval.
  ///
  /// In en, this message translates to:
  /// **'Pending approval'**
  String get rowPendingApproval;

  /// No description provided for @rowPendingApprovalTip.
  ///
  /// In en, this message translates to:
  /// **'Pending approval — excluded from balances until a second member approves it'**
  String get rowPendingApprovalTip;

  /// No description provided for @rowSyncPending.
  ///
  /// In en, this message translates to:
  /// **'Pending sync'**
  String get rowSyncPending;

  /// No description provided for @horizonQueued.
  ///
  /// In en, this message translates to:
  /// **'Queued'**
  String get horizonQueued;

  /// No description provided for @horizonTripMissingTitle.
  ///
  /// In en, this message translates to:
  /// **'We can\'t find this trip'**
  String get horizonTripMissingTitle;

  /// No description provided for @horizonTripMissingBody.
  ///
  /// In en, this message translates to:
  /// **'It may have been deleted, or you were removed from it. Ask a friend for a fresh code.'**
  String get horizonTripMissingBody;

  /// No description provided for @horizonTripMissingHome.
  ///
  /// In en, this message translates to:
  /// **'Back to my trips'**
  String get horizonTripMissingHome;

  /// No description provided for @horizonUndo.
  ///
  /// In en, this message translates to:
  /// **'Undo'**
  String get horizonUndo;

  /// No description provided for @horizonConflictTitle.
  ///
  /// In en, this message translates to:
  /// **'Two versions of \"{title}\"'**
  String horizonConflictTitle(String title);

  /// No description provided for @rowSyncFailed.
  ///
  /// In en, this message translates to:
  /// **'Sync failed. Tap to retry.'**
  String get rowSyncFailed;

  /// No description provided for @rowConflict.
  ///
  /// In en, this message translates to:
  /// **'Sync conflict'**
  String get rowConflict;

  /// No description provided for @rowEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get rowEdit;

  /// No description provided for @rowDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get rowDelete;

  /// No description provided for @rowSwitchCurrency.
  ///
  /// In en, this message translates to:
  /// **'Switch between {base} and {foreign}'**
  String rowSwitchCurrency(String base, String foreign);

  /// No description provided for @expDeleted.
  ///
  /// In en, this message translates to:
  /// **'Expense deleted'**
  String get expDeleted;

  /// No description provided for @expDayCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 expense} other{{count} expenses}}'**
  String expDayCount(int count);

  /// No description provided for @expDayCountRefund.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 refund} other{{count} refunds}}'**
  String expDayCountRefund(int count);

  /// No description provided for @expRestored.
  ///
  /// In en, this message translates to:
  /// **'Expense restored'**
  String get expRestored;

  /// No description provided for @detailPaidBy.
  ///
  /// In en, this message translates to:
  /// **'Paid by'**
  String get detailPaidBy;

  /// No description provided for @detailSplit.
  ///
  /// In en, this message translates to:
  /// **'Split between'**
  String get detailSplit;

  /// No description provided for @detailDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get detailDate;

  /// No description provided for @detailCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get detailCategory;

  /// No description provided for @detailNote.
  ///
  /// In en, this message translates to:
  /// **'Note'**
  String get detailNote;

  /// No description provided for @detailFlag.
  ///
  /// In en, this message translates to:
  /// **'Flag as disputed'**
  String get detailFlag;

  /// No description provided for @detailResolve.
  ///
  /// In en, this message translates to:
  /// **'Resolve dispute'**
  String get detailResolve;

  /// No description provided for @detailApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get detailApprove;

  /// No description provided for @detailConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm payment received'**
  String get detailConfirm;

  /// No description provided for @detailDisputeTitle.
  ///
  /// In en, this message translates to:
  /// **'Flag this expense'**
  String get detailDisputeTitle;

  /// No description provided for @detailDisputeHint.
  ///
  /// In en, this message translates to:
  /// **'What looks wrong? (optional)'**
  String get detailDisputeHint;

  /// No description provided for @detailDisputeSend.
  ///
  /// In en, this message translates to:
  /// **'Flag'**
  String get detailDisputeSend;

  /// No description provided for @detailDisputedBy.
  ///
  /// In en, this message translates to:
  /// **'Flagged: {note}'**
  String detailDisputedBy(String note);

  /// No description provided for @detailDisputedNoNote.
  ///
  /// In en, this message translates to:
  /// **'Flagged as disputed'**
  String get detailDisputedNoNote;

  /// No description provided for @detailConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Payment confirmed'**
  String get detailConfirmed;

  /// No description provided for @detailOfflineAction.
  ///
  /// In en, this message translates to:
  /// **'You\'re offline. Connect to the internet to do this.'**
  String get detailOfflineAction;

  /// No description provided for @detailActionFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t complete that: {reason}'**
  String detailActionFailed(String reason);

  /// No description provided for @detailShares.
  ///
  /// In en, this message translates to:
  /// **'Who owes what'**
  String get detailShares;

  /// No description provided for @binTitle.
  ///
  /// In en, this message translates to:
  /// **'Recycle bin'**
  String get binTitle;

  /// No description provided for @binBody.
  ///
  /// In en, this message translates to:
  /// **'Deleted expenses stay here for 24 hours.'**
  String get binBody;

  /// No description provided for @binEmpty.
  ///
  /// In en, this message translates to:
  /// **'The recycle bin is empty'**
  String get binEmpty;

  /// No description provided for @binRestore.
  ///
  /// In en, this message translates to:
  /// **'Restore'**
  String get binRestore;

  /// No description provided for @binDeleteForever.
  ///
  /// In en, this message translates to:
  /// **'Delete forever'**
  String get binDeleteForever;

  /// No description provided for @binEmptyAll.
  ///
  /// In en, this message translates to:
  /// **'Empty recycle bin'**
  String get binEmptyAll;

  /// No description provided for @binEmptyConfirm.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Permanently delete 1 expense?} other{Permanently delete {count} expenses?}}'**
  String binEmptyConfirm(int count);

  /// No description provided for @binDeleteConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete \"{title}\" forever? This can\'t be undone.'**
  String binDeleteConfirm(String title);

  /// No description provided for @chipOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe · settle up'**
  String get chipOwe;

  /// No description provided for @chipOwed.
  ///
  /// In en, this message translates to:
  /// **'You\'re owed · see who'**
  String get chipOwed;

  /// No description provided for @chipInvites.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 invite pending} other{{count} invites pending}}'**
  String chipInvites(int count);

  /// No description provided for @chipDisputes.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 dispute} other{{count} disputes}}'**
  String chipDisputes(int count);

  /// No description provided for @chipCloseout.
  ///
  /// In en, this message translates to:
  /// **'Close out trip'**
  String get chipCloseout;

  /// No description provided for @expFormComingSoon.
  ///
  /// In en, this message translates to:
  /// **'The expense form is the next piece of Phase 7.'**
  String get expFormComingSoon;

  /// No description provided for @formTitleAdd.
  ///
  /// In en, this message translates to:
  /// **'Add expense'**
  String get formTitleAdd;

  /// No description provided for @formTitleEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit expense'**
  String get formTitleEdit;

  /// No description provided for @formSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get formSave;

  /// No description provided for @formSaveAndAdd.
  ///
  /// In en, this message translates to:
  /// **'Save and add another'**
  String get formSaveAndAdd;

  /// No description provided for @formAddFirst.
  ///
  /// In en, this message translates to:
  /// **'First add an expense.'**
  String get formAddFirst;

  /// No description provided for @formSavedAddNext.
  ///
  /// In en, this message translates to:
  /// **'Saved. Add the next one.'**
  String get formSavedAddNext;

  /// No description provided for @formSaving.
  ///
  /// In en, this message translates to:
  /// **'Saving…'**
  String get formSaving;

  /// No description provided for @formAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get formAmount;

  /// No description provided for @formAmountHint.
  ///
  /// In en, this message translates to:
  /// **'0.00 or 12*3+4'**
  String get formAmountHint;

  /// No description provided for @formAmountEquals.
  ///
  /// In en, this message translates to:
  /// **'= {value}'**
  String formAmountEquals(String value);

  /// No description provided for @formWhat.
  ///
  /// In en, this message translates to:
  /// **'What was it for?'**
  String get formWhat;

  /// No description provided for @formWhatHint.
  ///
  /// In en, this message translates to:
  /// **'Dinner, taxi…'**
  String get formWhatHint;

  /// No description provided for @formCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get formCategory;

  /// No description provided for @formAutoCategory.
  ///
  /// In en, this message translates to:
  /// **'Auto-picked: {name}'**
  String formAutoCategory(String name);

  /// No description provided for @formDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get formDate;

  /// No description provided for @formToday.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get formToday;

  /// No description provided for @formPaidBy.
  ///
  /// In en, this message translates to:
  /// **'Paid by'**
  String get formPaidBy;

  /// No description provided for @formMultiplePayers.
  ///
  /// In en, this message translates to:
  /// **'Multiple payers'**
  String get formMultiplePayers;

  /// No description provided for @formOnePayer.
  ///
  /// In en, this message translates to:
  /// **'One payer'**
  String get formOnePayer;

  /// No description provided for @formAllocated.
  ///
  /// In en, this message translates to:
  /// **'Allocated {paid} of {total}'**
  String formAllocated(String paid, String total);

  /// No description provided for @formSplitBetween.
  ///
  /// In en, this message translates to:
  /// **'Split between'**
  String get formSplitBetween;

  /// No description provided for @formEveryone.
  ///
  /// In en, this message translates to:
  /// **'Everyone'**
  String get formEveryone;

  /// No description provided for @formOnlyPayer.
  ///
  /// In en, this message translates to:
  /// **'Only payer'**
  String get formOnlyPayer;

  /// No description provided for @formExcludePayer.
  ///
  /// In en, this message translates to:
  /// **'Everyone but payer'**
  String get formExcludePayer;

  /// No description provided for @formPayerHalf.
  ///
  /// In en, this message translates to:
  /// **'Payer 50%'**
  String get formPayerHalf;

  /// No description provided for @formModeEqual.
  ///
  /// In en, this message translates to:
  /// **'Equal'**
  String get formModeEqual;

  /// No description provided for @formModeShares.
  ///
  /// In en, this message translates to:
  /// **'Shares'**
  String get formModeShares;

  /// No description provided for @formModeExact.
  ///
  /// In en, this message translates to:
  /// **'Exact'**
  String get formModeExact;

  /// No description provided for @formModePercent.
  ///
  /// In en, this message translates to:
  /// **'Percent'**
  String get formModePercent;

  /// No description provided for @formModeItemized.
  ///
  /// In en, this message translates to:
  /// **'Itemized'**
  String get formModeItemized;

  /// No description provided for @formShareHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. 2'**
  String get formShareHint;

  /// No description provided for @formPercentHint.
  ///
  /// In en, this message translates to:
  /// **'%'**
  String get formPercentHint;

  /// No description provided for @formExactHint.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get formExactHint;

  /// No description provided for @formSumStatus.
  ///
  /// In en, this message translates to:
  /// **'{sum} of {target}'**
  String formSumStatus(String sum, String target);

  /// No description provided for @formSharesWeights.
  ///
  /// In en, this message translates to:
  /// **'Relative shares: 2 pays double 1'**
  String get formSharesWeights;

  /// No description provided for @formWhoOwes.
  ///
  /// In en, this message translates to:
  /// **'Who owes what'**
  String get formWhoOwes;

  /// No description provided for @formExplain.
  ///
  /// In en, this message translates to:
  /// **'Explain'**
  String get formExplain;

  /// No description provided for @formExplainTitle.
  ///
  /// In en, this message translates to:
  /// **'How each share is worked out'**
  String get formExplainTitle;

  /// No description provided for @formExplainRounding.
  ///
  /// In en, this message translates to:
  /// **'Cents that don\'t divide evenly go to whoever has the largest remainder; ties go to the payer first.'**
  String get formExplainRounding;

  /// No description provided for @formReceipt.
  ///
  /// In en, this message translates to:
  /// **'Receipt'**
  String get formReceipt;

  /// No description provided for @formReceiptCamera.
  ///
  /// In en, this message translates to:
  /// **'Take photo'**
  String get formReceiptCamera;

  /// No description provided for @formReceiptGallery.
  ///
  /// In en, this message translates to:
  /// **'Choose photo'**
  String get formReceiptGallery;

  /// No description provided for @formReceiptRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove photo'**
  String get formReceiptRemove;

  /// No description provided for @formReceiptAttached.
  ///
  /// In en, this message translates to:
  /// **'Photo attached'**
  String get formReceiptAttached;

  /// No description provided for @formMoreDetails.
  ///
  /// In en, this message translates to:
  /// **'More details'**
  String get formMoreDetails;

  /// No description provided for @formMoreSplitOptions.
  ///
  /// In en, this message translates to:
  /// **'More split options'**
  String get formMoreSplitOptions;

  /// No description provided for @rowSettleFromSpend.
  ///
  /// In en, this message translates to:
  /// **'Settle {amount}'**
  String rowSettleFromSpend(String amount);

  /// No description provided for @formDraftRestored.
  ///
  /// In en, this message translates to:
  /// **'Restored your unsent draft'**
  String get formDraftRestored;

  /// No description provided for @formDiscardDraft.
  ///
  /// In en, this message translates to:
  /// **'Discard draft'**
  String get formDiscardDraft;

  /// No description provided for @formSameAsLast.
  ///
  /// In en, this message translates to:
  /// **'Same as last time'**
  String get formSameAsLast;

  /// No description provided for @formQuickFill.
  ///
  /// In en, this message translates to:
  /// **'Quick fill'**
  String get formQuickFill;

  /// No description provided for @formQuickFillHint.
  ///
  /// In en, this message translates to:
  /// **'Coffee 4.50 Alice yesterday'**
  String get formQuickFillHint;

  /// No description provided for @formQuickFillApply.
  ///
  /// In en, this message translates to:
  /// **'Fill'**
  String get formQuickFillApply;

  /// No description provided for @formQuickFillFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t understand that.'**
  String get formQuickFillFailed;

  /// No description provided for @formDuplicateTitle.
  ///
  /// In en, this message translates to:
  /// **'Possible duplicate'**
  String get formDuplicateTitle;

  /// No description provided for @formDuplicateDetails.
  ///
  /// In en, this message translates to:
  /// **'Details'**
  String get formDuplicateDetails;

  /// No description provided for @formDuplicateIgnore.
  ///
  /// In en, this message translates to:
  /// **'Not a duplicate'**
  String get formDuplicateIgnore;

  /// No description provided for @formCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get formCurrency;

  /// No description provided for @formConverted.
  ///
  /// In en, this message translates to:
  /// **'≈ {amount} at {rate}'**
  String formConverted(String amount, String rate);

  /// No description provided for @formFxSet.
  ///
  /// In en, this message translates to:
  /// **'Set rate'**
  String get formFxSet;

  /// No description provided for @formFxTitle.
  ///
  /// In en, this message translates to:
  /// **'{code} → {base} rate'**
  String formFxTitle(String code, String base);

  /// No description provided for @formFxLabel.
  ///
  /// In en, this message translates to:
  /// **'Your rate (1 {code} = ? {base})'**
  String formFxLabel(String code, String base);

  /// No description provided for @formFxDefault.
  ///
  /// In en, this message translates to:
  /// **'Use default rate'**
  String get formFxDefault;

  /// No description provided for @formFxCurrent.
  ///
  /// In en, this message translates to:
  /// **'Current rate: {rate}'**
  String formFxCurrent(String rate);

  /// No description provided for @formAddItem.
  ///
  /// In en, this message translates to:
  /// **'Add item'**
  String get formAddItem;

  /// No description provided for @formItemName.
  ///
  /// In en, this message translates to:
  /// **'Item'**
  String get formItemName;

  /// No description provided for @formItemAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get formItemAmount;

  /// No description provided for @formItemSharedBy.
  ///
  /// In en, this message translates to:
  /// **'Shared by'**
  String get formItemSharedBy;

  /// No description provided for @formTax.
  ///
  /// In en, this message translates to:
  /// **'Tax'**
  String get formTax;

  /// No description provided for @formTip.
  ///
  /// In en, this message translates to:
  /// **'Tip'**
  String get formTip;

  /// No description provided for @formDiscount.
  ///
  /// In en, this message translates to:
  /// **'Discount'**
  String get formDiscount;

  /// No description provided for @formUseTotal.
  ///
  /// In en, this message translates to:
  /// **'Use {total} as the amount'**
  String formUseTotal(String total);

  /// No description provided for @formNoMembers.
  ///
  /// In en, this message translates to:
  /// **'This trip has no active travelers to split with.'**
  String get formNoMembers;

  /// No description provided for @ledBalances.
  ///
  /// In en, this message translates to:
  /// **'Balances'**
  String get ledBalances;

  /// No description provided for @ledAllSettled.
  ///
  /// In en, this message translates to:
  /// **'All settled up'**
  String get ledAllSettled;

  /// No description provided for @ledAllSettledHint.
  ///
  /// In en, this message translates to:
  /// **'Nobody owes anything.'**
  String get ledAllSettledHint;

  /// No description provided for @ledOwed.
  ///
  /// In en, this message translates to:
  /// **'is owed {amount}'**
  String ledOwed(String amount);

  /// No description provided for @ledOwes.
  ///
  /// In en, this message translates to:
  /// **'owes {amount}'**
  String ledOwes(String amount);

  /// No description provided for @ledEven.
  ///
  /// In en, this message translates to:
  /// **'settled'**
  String get ledEven;

  /// No description provided for @ledWhoPays.
  ///
  /// In en, this message translates to:
  /// **'Who pays whom'**
  String get ledWhoPays;

  /// No description provided for @ledSettle.
  ///
  /// In en, this message translates to:
  /// **'Settle'**
  String get ledSettle;

  /// No description provided for @ledSettleAll.
  ///
  /// In en, this message translates to:
  /// **'Settle all I owe · {count} payments · {amount}'**
  String ledSettleAll(int count, String amount);

  /// No description provided for @ledSettleAllTitle.
  ///
  /// In en, this message translates to:
  /// **'Mark {count} payments as paid?'**
  String ledSettleAllTitle(int count);

  /// No description provided for @ledSettleAllBody.
  ///
  /// In en, this message translates to:
  /// **'This records {amount} of payments you owe as paid. It does not send any money.'**
  String ledSettleAllBody(String amount);

  /// No description provided for @ledSettleAllConfirm.
  ///
  /// In en, this message translates to:
  /// **'Mark as paid'**
  String get ledSettleAllConfirm;

  /// No description provided for @ledSettleAllDone.
  ///
  /// In en, this message translates to:
  /// **'{count} payments recorded'**
  String ledSettleAllDone(int count);

  /// No description provided for @ledShareSummary.
  ///
  /// In en, this message translates to:
  /// **'Share summary'**
  String get ledShareSummary;

  /// No description provided for @ledDayByDay.
  ///
  /// In en, this message translates to:
  /// **'Day by day'**
  String get ledDayByDay;

  /// No description provided for @ledBudgetPrompt.
  ///
  /// In en, this message translates to:
  /// **'Trip budget'**
  String get ledBudgetPrompt;

  /// No description provided for @ledBudgetSet.
  ///
  /// In en, this message translates to:
  /// **'Set a trip budget'**
  String get ledBudgetSet;

  /// No description provided for @ledBudgetOf.
  ///
  /// In en, this message translates to:
  /// **'{spent} of {budget}'**
  String ledBudgetOf(String spent, String budget);

  /// No description provided for @ledBudgetLeft.
  ///
  /// In en, this message translates to:
  /// **'{amount} left'**
  String ledBudgetLeft(String amount);

  /// No description provided for @ledBudgetOver.
  ///
  /// In en, this message translates to:
  /// **'{amount} over budget'**
  String ledBudgetOver(String amount);

  /// No description provided for @ledBudgetLocal.
  ///
  /// In en, this message translates to:
  /// **'Kept on this device only'**
  String get ledBudgetLocal;

  /// No description provided for @tripMoneyOwed.
  ///
  /// In en, this message translates to:
  /// **'You\'re owed {amount}'**
  String tripMoneyOwed(String amount);

  /// No description provided for @tripMoneyOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe {amount}'**
  String tripMoneyOwe(String amount);

  /// No description provided for @tripMoneySettled.
  ///
  /// In en, this message translates to:
  /// **'Settled up'**
  String get tripMoneySettled;

  /// No description provided for @tripSectionNow.
  ///
  /// In en, this message translates to:
  /// **'Happening now'**
  String get tripSectionNow;

  /// No description provided for @tripSectionUpcoming.
  ///
  /// In en, this message translates to:
  /// **'Upcoming'**
  String get tripSectionUpcoming;

  /// No description provided for @tripSectionPast.
  ///
  /// In en, this message translates to:
  /// **'Past'**
  String get tripSectionPast;

  /// No description provided for @tripsFilterActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get tripsFilterActive;

  /// No description provided for @tripsSyncing.
  ///
  /// In en, this message translates to:
  /// **'Syncing your trips…'**
  String get tripsSyncing;

  /// No description provided for @tripLiveNow.
  ///
  /// In en, this message translates to:
  /// **'LIVE NOW'**
  String get tripLiveNow;

  /// No description provided for @tripLiveNowDay.
  ///
  /// In en, this message translates to:
  /// **'LIVE NOW · DAY {day} OF {total}'**
  String tripLiveNowDay(int day, int total);

  /// No description provided for @balYouAreOwed.
  ///
  /// In en, this message translates to:
  /// **'you are owed'**
  String get balYouAreOwed;

  /// No description provided for @balYouOwe.
  ///
  /// In en, this message translates to:
  /// **'you owe'**
  String get balYouOwe;

  /// No description provided for @hintSwipeTrip.
  ///
  /// In en, this message translates to:
  /// **'Tip: press and hold a trip for more. In the list, swipe a row to archive it.'**
  String get hintSwipeTrip;

  /// No description provided for @hintTapGroup.
  ///
  /// In en, this message translates to:
  /// **'Tip: tap a group to see its members or edit it.'**
  String get hintTapGroup;

  /// No description provided for @settleNudgeText.
  ///
  /// In en, this message translates to:
  /// **'You still owe {name} {amount} on {trip}'**
  String settleNudgeText(String name, String amount, String trip);

  /// No description provided for @settleNudgeAction.
  ///
  /// In en, this message translates to:
  /// **'Settle up'**
  String get settleNudgeAction;

  /// No description provided for @settleNudgeDismiss.
  ///
  /// In en, this message translates to:
  /// **'Hide for 3 days'**
  String get settleNudgeDismiss;

  /// No description provided for @ledNextPay.
  ///
  /// In en, this message translates to:
  /// **'Pay {name} {amount}'**
  String ledNextPay(String name, String amount);

  /// No description provided for @ledNextOwedOne.
  ///
  /// In en, this message translates to:
  /// **'{name} still owes you {amount}'**
  String ledNextOwedOne(String name, String amount);

  /// No description provided for @ledNextOwedMany.
  ///
  /// In en, this message translates to:
  /// **'{count} people still owe you {amount}'**
  String ledNextOwedMany(int count, String amount);

  /// No description provided for @ledViewGroups.
  ///
  /// In en, this message translates to:
  /// **'Group view'**
  String get ledViewGroups;

  /// No description provided for @ledViewPeople.
  ///
  /// In en, this message translates to:
  /// **'Person view'**
  String get ledViewPeople;

  /// No description provided for @planTitle.
  ///
  /// In en, this message translates to:
  /// **'Plan and suggestions'**
  String get planTitle;

  /// No description provided for @planDaily.
  ///
  /// In en, this message translates to:
  /// **'{amount} a day left for {days, plural, =1{1 day} other{{days} days}}'**
  String planDaily(String amount, int days);

  /// No description provided for @planPace.
  ///
  /// In en, this message translates to:
  /// **'On pace for {amount}'**
  String planPace(String amount);

  /// No description provided for @ledBudgetAction.
  ///
  /// In en, this message translates to:
  /// **'Set budget'**
  String get ledBudgetAction;

  /// No description provided for @sugSetBudget.
  ///
  /// In en, this message translates to:
  /// **'Set a budget to see whether you are on track.'**
  String get sugSetBudget;

  /// No description provided for @sugOverBudget.
  ///
  /// In en, this message translates to:
  /// **'{amount} over budget.'**
  String sugOverBudget(String amount);

  /// No description provided for @sugOverPace.
  ///
  /// In en, this message translates to:
  /// **'On pace to finish {amount} over budget.'**
  String sugOverPace(String amount);

  /// No description provided for @sugNearBudget.
  ///
  /// In en, this message translates to:
  /// **'{percent}% of the budget is used.'**
  String sugNearBudget(int percent);

  /// No description provided for @sugOpenPayments.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 payment is still open.} other{{count} payments are still open.}}'**
  String sugOpenPayments(int count);

  /// No description provided for @sugPayerHeavy.
  ///
  /// In en, this message translates to:
  /// **'{name} paid {percent}% of everything. Settling up evens it out.'**
  String sugPayerHeavy(String name, int percent);

  /// No description provided for @sugTopCategory.
  ///
  /// In en, this message translates to:
  /// **'{name} is {percent}% of spend.'**
  String sugTopCategory(String name, int percent);

  /// No description provided for @sugBiggestDay.
  ///
  /// In en, this message translates to:
  /// **'Biggest day: {date}, {amount}.'**
  String sugBiggestDay(String date, String amount);

  /// No description provided for @tripsOverviewOwed.
  ///
  /// In en, this message translates to:
  /// **'You\'re owed {amount} across {count, plural, =1{1 trip} other{{count} trips}}'**
  String tripsOverviewOwed(String amount, int count);

  /// No description provided for @tripsOverviewOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe {amount} across {count, plural, =1{1 trip} other{{count} trips}}'**
  String tripsOverviewOwe(String amount, int count);

  /// No description provided for @tripsOverviewEven.
  ///
  /// In en, this message translates to:
  /// **'All settled across {count, plural, =1{1 trip} other{{count} trips}}'**
  String tripsOverviewEven(int count);

  /// No description provided for @tripsOverviewMulti.
  ///
  /// In en, this message translates to:
  /// **'Balances in {count} currencies. Tap to see them.'**
  String tripsOverviewMulti(int count);

  /// No description provided for @tripsLayoutGrid.
  ///
  /// In en, this message translates to:
  /// **'Photo tiles'**
  String get tripsLayoutGrid;

  /// No description provided for @tripsLayoutList.
  ///
  /// In en, this message translates to:
  /// **'Compact list'**
  String get tripsLayoutList;

  /// No description provided for @syncLineSaved.
  ///
  /// In en, this message translates to:
  /// **'All synced'**
  String get syncLineSaved;

  /// No description provided for @syncLineSyncing.
  ///
  /// In en, this message translates to:
  /// **'Syncing {count}'**
  String syncLineSyncing(int count);

  /// No description provided for @syncLineOffline.
  ///
  /// In en, this message translates to:
  /// **'Offline · all saved'**
  String get syncLineOffline;

  /// No description provided for @syncLineOfflineWaiting.
  ///
  /// In en, this message translates to:
  /// **'Saved on this phone · {count} to sync'**
  String syncLineOfflineWaiting(int count);

  /// No description provided for @syncLineIssue.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 needs attention} other{{count} need attention}}'**
  String syncLineIssue(int count);

  /// No description provided for @syncNow.
  ///
  /// In en, this message translates to:
  /// **'Sync now'**
  String get syncNow;

  /// No description provided for @todayTitle.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get todayTitle;

  /// No description provided for @todaySpent.
  ///
  /// In en, this message translates to:
  /// **'Spent today'**
  String get todaySpent;

  /// No description provided for @todayNext.
  ///
  /// In en, this message translates to:
  /// **'Next up'**
  String get todayNext;

  /// No description provided for @closeoutPromptTitle.
  ///
  /// In en, this message translates to:
  /// **'This trip is over. Wrap it up:'**
  String get closeoutPromptTitle;

  /// No description provided for @closeoutStepSettled.
  ///
  /// In en, this message translates to:
  /// **'Everything is settled'**
  String get closeoutStepSettled;

  /// No description provided for @closeoutStepSettle.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 payment left to settle} other{{count} payments left to settle}}'**
  String closeoutStepSettle(int count);

  /// No description provided for @closeoutClose.
  ///
  /// In en, this message translates to:
  /// **'Close trip'**
  String get closeoutClose;

  /// No description provided for @searchHitsTitle.
  ///
  /// In en, this message translates to:
  /// **'Found inside trips · {count}'**
  String searchHitsTitle(int count);

  /// No description provided for @notifToday.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get notifToday;

  /// No description provided for @notifYesterday.
  ///
  /// In en, this message translates to:
  /// **'Yesterday'**
  String get notifYesterday;

  /// No description provided for @notifEarlier.
  ///
  /// In en, this message translates to:
  /// **'Earlier'**
  String get notifEarlier;

  /// No description provided for @notifConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get notifConfirm;

  /// No description provided for @notifConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Settlement confirmed'**
  String get notifConfirmed;

  /// No description provided for @notifConfirmFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not confirm. Check your connection and try again.'**
  String get notifConfirmFailed;

  /// No description provided for @lastSynced.
  ///
  /// In en, this message translates to:
  /// **'Updated {when}'**
  String lastSynced(String when);

  /// No description provided for @tripPin.
  ///
  /// In en, this message translates to:
  /// **'Pin to top'**
  String get tripPin;

  /// No description provided for @tripUnpin.
  ///
  /// In en, this message translates to:
  /// **'Unpin'**
  String get tripUnpin;

  /// No description provided for @tripSectionPinned.
  ///
  /// In en, this message translates to:
  /// **'Pinned'**
  String get tripSectionPinned;

  /// No description provided for @receiptsTitle.
  ///
  /// In en, this message translates to:
  /// **'Receipts'**
  String get receiptsTitle;

  /// No description provided for @receiptsEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No receipts yet'**
  String get receiptsEmptyTitle;

  /// No description provided for @receiptsEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Photos you attach to expenses show up here.'**
  String get receiptsEmptyHint;

  /// No description provided for @receiptsOpenExpense.
  ///
  /// In en, this message translates to:
  /// **'Open expense'**
  String get receiptsOpenExpense;

  /// No description provided for @tourTilesTitle.
  ///
  /// In en, this message translates to:
  /// **'Your trips at a glance'**
  String get tourTilesTitle;

  /// No description provided for @tourTilesBody.
  ///
  /// In en, this message translates to:
  /// **'Each tile shows the place, when it is, and whether you are owed or owe. The trip happening now sits on top.'**
  String get tourTilesBody;

  /// No description provided for @tourHoldTitle.
  ///
  /// In en, this message translates to:
  /// **'Press and hold for more'**
  String get tourHoldTitle;

  /// No description provided for @tourHoldBody.
  ///
  /// In en, this message translates to:
  /// **'Hold a trip to pin it, archive it or delete it. In the list view you can also swipe a row.'**
  String get tourHoldBody;

  /// No description provided for @tourSummaryTitle.
  ///
  /// In en, this message translates to:
  /// **'Inside a trip'**
  String get tourSummaryTitle;

  /// No description provided for @tourSummaryBody.
  ///
  /// In en, this message translates to:
  /// **'The Summary shows who pays whom. Tap Settle when you pay someone, and the numbers roll to the new balance.'**
  String get tourSummaryBody;

  /// No description provided for @tourSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get tourSkip;

  /// No description provided for @tourNext.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get tourNext;

  /// No description provided for @tourDone.
  ///
  /// In en, this message translates to:
  /// **'Got it'**
  String get tourDone;

  /// No description provided for @trySampleTrip.
  ///
  /// In en, this message translates to:
  /// **'Try a sample trip'**
  String get trySampleTrip;

  /// No description provided for @keypadTitle.
  ///
  /// In en, this message translates to:
  /// **'Amount keypad'**
  String get keypadTitle;

  /// No description provided for @keypadDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get keypadDone;

  /// No description provided for @numbersTabCategories.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get numbersTabCategories;

  /// No description provided for @numbersTabPeople.
  ///
  /// In en, this message translates to:
  /// **'People'**
  String get numbersTabPeople;

  /// No description provided for @numbersTabDays.
  ///
  /// In en, this message translates to:
  /// **'Days'**
  String get numbersTabDays;

  /// No description provided for @numbersTabDetails.
  ///
  /// In en, this message translates to:
  /// **'Details'**
  String get numbersTabDetails;

  /// No description provided for @numbersShowAll.
  ///
  /// In en, this message translates to:
  /// **'Show all {count}'**
  String numbersShowAll(int count);

  /// No description provided for @numbersShowLess.
  ///
  /// In en, this message translates to:
  /// **'Show less'**
  String get numbersShowLess;

  /// No description provided for @celebrateTitle.
  ///
  /// In en, this message translates to:
  /// **'Everyone is square'**
  String get celebrateTitle;

  /// No description provided for @celebrateBody.
  ///
  /// In en, this message translates to:
  /// **'All payments on this trip are settled.'**
  String get celebrateBody;

  /// No description provided for @settleRound.
  ///
  /// In en, this message translates to:
  /// **'Pay a round amount: {amount}'**
  String settleRound(String amount);

  /// No description provided for @historyAdded.
  ///
  /// In en, this message translates to:
  /// **'Added'**
  String get historyAdded;

  /// No description provided for @historyAddedBy.
  ///
  /// In en, this message translates to:
  /// **'by {name}, {when}'**
  String historyAddedBy(String name, String when);

  /// No description provided for @historyEdited.
  ///
  /// In en, this message translates to:
  /// **'Edited'**
  String get historyEdited;

  /// No description provided for @pendingDotLabel.
  ///
  /// In en, this message translates to:
  /// **'Changes waiting to sync'**
  String get pendingDotLabel;

  /// No description provided for @templateTitle.
  ///
  /// In en, this message translates to:
  /// **'Start from a template (optional)'**
  String get templateTitle;

  /// No description provided for @templateWeekend.
  ///
  /// In en, this message translates to:
  /// **'Weekend'**
  String get templateWeekend;

  /// No description provided for @templateRoadTrip.
  ///
  /// In en, this message translates to:
  /// **'Road trip'**
  String get templateRoadTrip;

  /// No description provided for @templateGroupStay.
  ///
  /// In en, this message translates to:
  /// **'Group stay'**
  String get templateGroupStay;

  /// No description provided for @inviteCardShare.
  ///
  /// In en, this message translates to:
  /// **'Share invite picture'**
  String get inviteCardShare;

  /// No description provided for @inviteCardScan.
  ///
  /// In en, this message translates to:
  /// **'Scan the code or enter it in Trip Tracker to join'**
  String get inviteCardScan;

  /// No description provided for @tripSwitchTitle.
  ///
  /// In en, this message translates to:
  /// **'Switch trip'**
  String get tripSwitchTitle;

  /// No description provided for @coachNotesTitle.
  ///
  /// In en, this message translates to:
  /// **'No notes yet'**
  String get coachNotesTitle;

  /// No description provided for @coachNotesBody.
  ///
  /// In en, this message translates to:
  /// **'Keep tickets, hotel details and ideas here. Everyone on the trip can read them.'**
  String get coachNotesBody;

  /// No description provided for @coachChecklistTitle.
  ///
  /// In en, this message translates to:
  /// **'Your packing list starts here'**
  String get coachChecklistTitle;

  /// No description provided for @coachChecklistBody.
  ///
  /// In en, this message translates to:
  /// **'Add what to bring or book, and tick things off together. Tap Add item to begin.'**
  String get coachChecklistBody;

  /// No description provided for @coachMembersTitle.
  ///
  /// In en, this message translates to:
  /// **'Bring your travel crew'**
  String get coachMembersTitle;

  /// No description provided for @coachMembersBody.
  ///
  /// In en, this message translates to:
  /// **'Invite the people you are travelling with so every expense can be split between you.'**
  String get coachMembersBody;

  /// No description provided for @coachMembersCta.
  ///
  /// In en, this message translates to:
  /// **'Invite travelers'**
  String get coachMembersCta;

  /// No description provided for @memEmptyPlain.
  ///
  /// In en, this message translates to:
  /// **'No one is on this trip yet.'**
  String get memEmptyPlain;

  /// No description provided for @chatSayHi.
  ///
  /// In en, this message translates to:
  /// **'Say hi'**
  String get chatSayHi;

  /// No description provided for @chatSayHiMessage.
  ///
  /// In en, this message translates to:
  /// **'Hi everyone! 👋'**
  String get chatSayHiMessage;

  /// No description provided for @expNoMatchesHint.
  ///
  /// In en, this message translates to:
  /// **'Try removing a filter or searching for something else.'**
  String get expNoMatchesHint;

  /// No description provided for @expJumpToday.
  ///
  /// In en, this message translates to:
  /// **'Jump to today'**
  String get expJumpToday;

  /// No description provided for @tripMoreMenu.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get tripMoreMenu;

  /// No description provided for @tripRouteMap.
  ///
  /// In en, this message translates to:
  /// **'Route map'**
  String get tripRouteMap;

  /// No description provided for @tripSettingsMenu.
  ///
  /// In en, this message translates to:
  /// **'Trip settings'**
  String get tripSettingsMenu;

  /// No description provided for @tripAppSettings.
  ///
  /// In en, this message translates to:
  /// **'App settings'**
  String get tripAppSettings;

  /// No description provided for @formPersonalTitle.
  ///
  /// In en, this message translates to:
  /// **'Just for me'**
  String get formPersonalTitle;

  /// No description provided for @formPersonalSub.
  ///
  /// In en, this message translates to:
  /// **'Not shared. Left out of trip totals and who pays whom.'**
  String get formPersonalSub;

  /// No description provided for @detailCountTitle.
  ///
  /// In en, this message translates to:
  /// **'Count in trip totals'**
  String get detailCountTitle;

  /// No description provided for @detailCountSub.
  ///
  /// In en, this message translates to:
  /// **'Off keeps it out of totals, charts and who pays whom.'**
  String get detailCountSub;

  /// No description provided for @rowPersonal.
  ///
  /// In en, this message translates to:
  /// **'Personal'**
  String get rowPersonal;

  /// No description provided for @expPersonalChip.
  ///
  /// In en, this message translates to:
  /// **'Personal'**
  String get expPersonalChip;

  /// No description provided for @swipeMakePersonal.
  ///
  /// In en, this message translates to:
  /// **'Personal'**
  String get swipeMakePersonal;

  /// No description provided for @swipeCountAgain.
  ///
  /// In en, this message translates to:
  /// **'Count it'**
  String get swipeCountAgain;

  /// No description provided for @expMarkedPersonal.
  ///
  /// In en, this message translates to:
  /// **'Marked personal. It no longer counts in trip totals.'**
  String get expMarkedPersonal;

  /// No description provided for @expCountedAgain.
  ///
  /// In en, this message translates to:
  /// **'Counted in trip totals again.'**
  String get expCountedAgain;

  /// No description provided for @filterSave.
  ///
  /// In en, this message translates to:
  /// **'Save filter'**
  String get filterSave;

  /// No description provided for @filterSavePrompt.
  ///
  /// In en, this message translates to:
  /// **'Name this filter'**
  String get filterSavePrompt;

  /// No description provided for @filterSavedRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove saved filter'**
  String get filterSavedRemove;

  /// No description provided for @filterSavedTip.
  ///
  /// In en, this message translates to:
  /// **'Hold a saved filter to remove it'**
  String get filterSavedTip;

  /// No description provided for @balanceBarsTitle.
  ///
  /// In en, this message translates to:
  /// **'Who is up, who is down'**
  String get balanceBarsTitle;

  /// No description provided for @balanceBarOwed.
  ///
  /// In en, this message translates to:
  /// **'{name} is owed {amount}'**
  String balanceBarOwed(String name, String amount);

  /// No description provided for @balanceBarOwes.
  ///
  /// In en, this message translates to:
  /// **'{name} owes {amount}'**
  String balanceBarOwes(String name, String amount);

  /// No description provided for @ledYouPay.
  ///
  /// In en, this message translates to:
  /// **'You pay'**
  String get ledYouPay;

  /// No description provided for @ledPaysYou.
  ///
  /// In en, this message translates to:
  /// **'Pays you'**
  String get ledPaysYou;

  /// No description provided for @ledSimplify.
  ///
  /// In en, this message translates to:
  /// **'Simplify debts'**
  String get ledSimplify;

  /// No description provided for @ledSimplifyHint.
  ///
  /// In en, this message translates to:
  /// **'Fewer, larger payments instead of one per expense.'**
  String get ledSimplifyHint;

  /// No description provided for @ledSettleTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm settlement'**
  String get ledSettleTitle;

  /// No description provided for @ledSettlePartialTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm partial settlement'**
  String get ledSettlePartialTitle;

  /// No description provided for @ledSettleBody.
  ///
  /// In en, this message translates to:
  /// **'Record this payment as settled?'**
  String get ledSettleBody;

  /// No description provided for @ledSettlePartialBody.
  ///
  /// In en, this message translates to:
  /// **'Record part of this payment? The rest stays pending.'**
  String get ledSettlePartialBody;

  /// No description provided for @ledAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get ledAmount;

  /// No description provided for @ledDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get ledDate;

  /// No description provided for @ledNote.
  ///
  /// In en, this message translates to:
  /// **'Note (optional)'**
  String get ledNote;

  /// No description provided for @ledMarkSettled.
  ///
  /// In en, this message translates to:
  /// **'Mark settled'**
  String get ledMarkSettled;

  /// No description provided for @ledMarkPartial.
  ///
  /// In en, this message translates to:
  /// **'Mark partial settlement'**
  String get ledMarkPartial;

  /// No description provided for @ledRemaining.
  ///
  /// In en, this message translates to:
  /// **'Remaining {amount}'**
  String ledRemaining(String amount);

  /// No description provided for @ledAmountInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter an amount greater than 0.'**
  String get ledAmountInvalid;

  /// No description provided for @ledHistory.
  ///
  /// In en, this message translates to:
  /// **'Settlement history'**
  String get ledHistory;

  /// No description provided for @ledNoHistory.
  ///
  /// In en, this message translates to:
  /// **'No payments recorded yet.'**
  String get ledNoHistory;

  /// No description provided for @ledConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Confirmed'**
  String get ledConfirmed;

  /// No description provided for @ledAwaiting.
  ///
  /// In en, this message translates to:
  /// **'Awaiting confirmation'**
  String get ledAwaiting;

  /// No description provided for @ledSettledToast.
  ///
  /// In en, this message translates to:
  /// **'Settlement recorded'**
  String get ledSettledToast;

  /// No description provided for @ledTransfer.
  ///
  /// In en, this message translates to:
  /// **'{from} pays {to}'**
  String ledTransfer(String from, String to);

  /// No description provided for @ledYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get ledYou;

  /// No description provided for @ledAcrossTrips.
  ///
  /// In en, this message translates to:
  /// **'Across your trips'**
  String get ledAcrossTrips;

  /// No description provided for @ledAcrossLine.
  ///
  /// In en, this message translates to:
  /// **'{currency}: {amount}'**
  String ledAcrossLine(String currency, String amount);

  /// No description provided for @detailReceipt.
  ///
  /// In en, this message translates to:
  /// **'Receipt'**
  String get detailReceipt;

  /// No description provided for @conflictTitle.
  ///
  /// In en, this message translates to:
  /// **'Sync conflict'**
  String get conflictTitle;

  /// No description provided for @conflictBody.
  ///
  /// In en, this message translates to:
  /// **'This expense was changed on another device while you also edited it here. Keep mine sends your edit and replaces theirs. Keep theirs drops your edit.'**
  String get conflictBody;

  /// No description provided for @conflictSplitValue.
  ///
  /// In en, this message translates to:
  /// **'{mode}, {count, plural, =1{1 person} other{{count} people}}'**
  String conflictSplitValue(String mode, int count);

  /// No description provided for @conflictKeepMine.
  ///
  /// In en, this message translates to:
  /// **'Keep mine'**
  String get conflictKeepMine;

  /// No description provided for @conflictKeepTheirs.
  ///
  /// In en, this message translates to:
  /// **'Keep theirs'**
  String get conflictKeepTheirs;

  /// No description provided for @conflictLocal.
  ///
  /// In en, this message translates to:
  /// **'On this phone'**
  String get conflictLocal;

  /// No description provided for @conflictServer.
  ///
  /// In en, this message translates to:
  /// **'On the server'**
  String get conflictServer;

  /// No description provided for @conflictEmpty.
  ///
  /// In en, this message translates to:
  /// **'No conflicts to resolve.'**
  String get conflictEmpty;

  /// No description provided for @conflictFieldAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get conflictFieldAmount;

  /// No description provided for @conflictFieldDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get conflictFieldDate;

  /// No description provided for @conflictFieldTitle.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get conflictFieldTitle;

  /// No description provided for @conflictFieldCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get conflictFieldCategory;

  /// No description provided for @conflictFieldPaidBy.
  ///
  /// In en, this message translates to:
  /// **'Paid by'**
  String get conflictFieldPaidBy;

  /// No description provided for @conflictFieldSplit.
  ///
  /// In en, this message translates to:
  /// **'Split'**
  String get conflictFieldSplit;

  /// No description provided for @conflictSameFields.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 other field is the same} other{{count} other fields are the same}}'**
  String conflictSameFields(int count);

  /// No description provided for @upiPay.
  ///
  /// In en, this message translates to:
  /// **'Pay with UPI'**
  String get upiPay;

  /// No description provided for @upiHint.
  ///
  /// In en, this message translates to:
  /// **'Payee UPI id'**
  String get upiHint;

  /// No description provided for @upiInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter a UPI id like name@bank.'**
  String get upiInvalid;

  /// No description provided for @upiCopied.
  ///
  /// In en, this message translates to:
  /// **'UPI id copied'**
  String get upiCopied;

  /// No description provided for @upiUnavailable.
  ///
  /// In en, this message translates to:
  /// **'No UPI app opened. The id is copied.'**
  String get upiUnavailable;

  /// No description provided for @shareCard.
  ///
  /// In en, this message translates to:
  /// **'Share card'**
  String get shareCard;

  /// No description provided for @closeoutTitle.
  ///
  /// In en, this message translates to:
  /// **'Close out {name}'**
  String closeoutTitle(String name);

  /// No description provided for @closeoutSettled.
  ///
  /// In en, this message translates to:
  /// **'Everyone is settled. Lock the trip so nobody adds more expenses.'**
  String get closeoutSettled;

  /// No description provided for @closeoutOutstanding.
  ///
  /// In en, this message translates to:
  /// **'{amount} still outstanding across {count} transfers.'**
  String closeoutOutstanding(String amount, int count);

  /// No description provided for @closeoutReview.
  ///
  /// In en, this message translates to:
  /// **'Review and settle'**
  String get closeoutReview;

  /// No description provided for @closeoutLock.
  ///
  /// In en, this message translates to:
  /// **'Lock trip'**
  String get closeoutLock;

  /// No description provided for @closeoutLockAnyway.
  ///
  /// In en, this message translates to:
  /// **'Lock anyway'**
  String get closeoutLockAnyway;

  /// No description provided for @closeoutNotNow.
  ///
  /// In en, this message translates to:
  /// **'Not now'**
  String get closeoutNotNow;

  /// No description provided for @closeoutLocked.
  ///
  /// In en, this message translates to:
  /// **'Trip locked'**
  String get closeoutLocked;

  /// No description provided for @closeoutPulse.
  ///
  /// In en, this message translates to:
  /// **'Would you use Trip Tracker for the next trip with this group?'**
  String get closeoutPulse;

  /// No description provided for @closeoutYes.
  ///
  /// In en, this message translates to:
  /// **'Yes'**
  String get closeoutYes;

  /// No description provided for @closeoutNo.
  ///
  /// In en, this message translates to:
  /// **'Not this group'**
  String get closeoutNo;

  /// No description provided for @catTitle.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get catTitle;

  /// No description provided for @catAdd.
  ///
  /// In en, this message translates to:
  /// **'Add category'**
  String get catAdd;

  /// No description provided for @catName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get catName;

  /// No description provided for @expCategories.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get expCategories;

  /// No description provided for @expTools.
  ///
  /// In en, this message translates to:
  /// **'Export and import'**
  String get expTools;

  /// No description provided for @expOtherTrips.
  ///
  /// In en, this message translates to:
  /// **'Other trips'**
  String get expOtherTrips;

  /// No description provided for @toolsTitle.
  ///
  /// In en, this message translates to:
  /// **'Export and import'**
  String get toolsTitle;

  /// No description provided for @toolsExportCsv.
  ///
  /// In en, this message translates to:
  /// **'Export CSV'**
  String get toolsExportCsv;

  /// No description provided for @toolsExportJson.
  ///
  /// In en, this message translates to:
  /// **'Export backup'**
  String get toolsExportJson;

  /// No description provided for @toolsImportJson.
  ///
  /// In en, this message translates to:
  /// **'Import backup'**
  String get toolsImportJson;

  /// No description provided for @toolsSplitwise.
  ///
  /// In en, this message translates to:
  /// **'Import Splitwise CSV'**
  String get toolsSplitwise;

  /// No description provided for @toolsQuickAdd.
  ///
  /// In en, this message translates to:
  /// **'Quick add'**
  String get toolsQuickAdd;

  /// No description provided for @quickAddHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. lunch 240'**
  String get quickAddHint;

  /// No description provided for @quickAddEmpty.
  ///
  /// In en, this message translates to:
  /// **'Type an amount to add.'**
  String get quickAddEmpty;

  /// No description provided for @quickAddConfirm.
  ///
  /// In en, this message translates to:
  /// **'Add expense'**
  String get quickAddConfirm;

  /// No description provided for @horizonQuickLabel.
  ///
  /// In en, this message translates to:
  /// **'Type it like a message'**
  String get horizonQuickLabel;

  /// No description provided for @horizonQuickHint.
  ///
  /// In en, this message translates to:
  /// **'lunch 2400 asha paid'**
  String get horizonQuickHint;

  /// No description provided for @horizonChangeSplit.
  ///
  /// In en, this message translates to:
  /// **'Change split'**
  String get horizonChangeSplit;

  /// No description provided for @horizonScanBill.
  ///
  /// In en, this message translates to:
  /// **'Scan bill'**
  String get horizonScanBill;

  /// No description provided for @horizonAddTo.
  ///
  /// In en, this message translates to:
  /// **'Add to {trip}'**
  String horizonAddTo(String trip);

  /// No description provided for @quickAddFallback.
  ///
  /// In en, this message translates to:
  /// **'Expense'**
  String get quickAddFallback;

  /// No description provided for @importDone.
  ///
  /// In en, this message translates to:
  /// **'Imported {count} expenses'**
  String importDone(int count);

  /// No description provided for @importNone.
  ///
  /// In en, this message translates to:
  /// **'Nothing to import.'**
  String get importNone;

  /// No description provided for @memSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search members'**
  String get memSearchHint;

  /// No description provided for @memAdd.
  ///
  /// In en, this message translates to:
  /// **'Add person'**
  String get memAdd;

  /// No description provided for @memName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get memName;

  /// No description provided for @memInvite.
  ///
  /// In en, this message translates to:
  /// **'Invite'**
  String get memInvite;

  /// No description provided for @memArchived.
  ///
  /// In en, this message translates to:
  /// **'Archived'**
  String get memArchived;

  /// No description provided for @memGroups.
  ///
  /// In en, this message translates to:
  /// **'Groups'**
  String get memGroups;

  /// No description provided for @memAddGroup.
  ///
  /// In en, this message translates to:
  /// **'Add group'**
  String get memAddGroup;

  /// No description provided for @memEditGroup.
  ///
  /// In en, this message translates to:
  /// **'Edit group'**
  String get memEditGroup;

  /// No description provided for @memGroupMembers.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 member} other{{count} members}}'**
  String memGroupMembers(int count);

  /// No description provided for @memGroupNeedTwo.
  ///
  /// In en, this message translates to:
  /// **'Pick at least 2 members.'**
  String get memGroupNeedTwo;

  /// No description provided for @memGroupWillDissolve.
  ///
  /// In en, this message translates to:
  /// **'A group needs at least 2 members. Saving with fewer dissolves it.'**
  String get memGroupWillDissolve;

  /// No description provided for @memGroupDissolved.
  ///
  /// In en, this message translates to:
  /// **'{name} dissolved: a group can\'t have a single member.'**
  String memGroupDissolved(String name);

  /// No description provided for @memRoleOrganizer.
  ///
  /// In en, this message translates to:
  /// **'Organizer'**
  String get memRoleOrganizer;

  /// No description provided for @memRoleContributor.
  ///
  /// In en, this message translates to:
  /// **'Contributor'**
  String get memRoleContributor;

  /// No description provided for @memRoleViewer.
  ///
  /// In en, this message translates to:
  /// **'Viewer'**
  String get memRoleViewer;

  /// No description provided for @memGmail.
  ///
  /// In en, this message translates to:
  /// **'Gmail ID'**
  String get memGmail;

  /// No description provided for @memGmailHint.
  ///
  /// In en, this message translates to:
  /// **'friend@gmail.com'**
  String get memGmailHint;

  /// No description provided for @memGmailRequired.
  ///
  /// In en, this message translates to:
  /// **'Gmail ID is required'**
  String get memGmailRequired;

  /// No description provided for @memGmailRestricted.
  ///
  /// In en, this message translates to:
  /// **'Only @gmail.com addresses are supported right now'**
  String get memGmailRestricted;

  /// No description provided for @memGmailLinked.
  ///
  /// In en, this message translates to:
  /// **'Linked with Google'**
  String get memGmailLinked;

  /// No description provided for @memGmailPending.
  ///
  /// In en, this message translates to:
  /// **'Pending sign-in'**
  String get memGmailPending;

  /// No description provided for @notesCheck.
  ///
  /// In en, this message translates to:
  /// **'Checklist'**
  String get notesCheck;

  /// No description provided for @notesNotes.
  ///
  /// In en, this message translates to:
  /// **'Notes'**
  String get notesNotes;

  /// No description provided for @notesChat.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get notesChat;

  /// No description provided for @notesAddItem.
  ///
  /// In en, this message translates to:
  /// **'Add item'**
  String get notesAddItem;

  /// No description provided for @notesAddNote.
  ///
  /// In en, this message translates to:
  /// **'Add note'**
  String get notesAddNote;

  /// No description provided for @notesNoteTitle.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get notesNoteTitle;

  /// No description provided for @notesNoteBody.
  ///
  /// In en, this message translates to:
  /// **'Note'**
  String get notesNoteBody;

  /// No description provided for @notesQuickHint.
  ///
  /// In en, this message translates to:
  /// **'Quick note, press done to save'**
  String get notesQuickHint;

  /// No description provided for @notesEmptyNotes.
  ///
  /// In en, this message translates to:
  /// **'No notes yet.'**
  String get notesEmptyNotes;

  /// No description provided for @notesPacking.
  ///
  /// In en, this message translates to:
  /// **'Suggest packing'**
  String get notesPacking;

  /// No description provided for @notesPasses.
  ///
  /// In en, this message translates to:
  /// **'Passes'**
  String get notesPasses;

  /// No description provided for @notesAddPass.
  ///
  /// In en, this message translates to:
  /// **'Add pass'**
  String get notesAddPass;

  /// No description provided for @ledGroupBalances.
  ///
  /// In en, this message translates to:
  /// **'Group balances'**
  String get ledGroupBalances;

  /// No description provided for @ledBetweenGroups.
  ///
  /// In en, this message translates to:
  /// **'Between groups'**
  String get ledBetweenGroups;

  /// No description provided for @ledEveryone.
  ///
  /// In en, this message translates to:
  /// **'Everyone\'s balance'**
  String get ledEveryone;

  /// No description provided for @notesItemEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit item'**
  String get notesItemEdit;

  /// No description provided for @notesItemHint.
  ///
  /// In en, this message translates to:
  /// **'What needs doing?'**
  String get notesItemHint;

  /// No description provided for @notesItemCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get notesItemCategory;

  /// No description provided for @notesItemAssign.
  ///
  /// In en, this message translates to:
  /// **'Assign to'**
  String get notesItemAssign;

  /// No description provided for @notesItemAnyone.
  ///
  /// In en, this message translates to:
  /// **'Anyone'**
  String get notesItemAnyone;

  /// No description provided for @notesItemSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get notesItemSave;

  /// No description provided for @notesItemDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get notesItemDelete;

  /// No description provided for @notesItemDeleted.
  ///
  /// In en, this message translates to:
  /// **'Item deleted'**
  String get notesItemDeleted;

  /// No description provided for @notesItemMore.
  ///
  /// In en, this message translates to:
  /// **'More actions'**
  String get notesItemMore;

  /// No description provided for @notesItemMoveUp.
  ///
  /// In en, this message translates to:
  /// **'Move up'**
  String get notesItemMoveUp;

  /// No description provided for @notesItemMoveDown.
  ///
  /// In en, this message translates to:
  /// **'Move down'**
  String get notesItemMoveDown;

  /// No description provided for @notesEmptyChecklist.
  ///
  /// In en, this message translates to:
  /// **'Nothing on the list yet. Add the first item above.'**
  String get notesEmptyChecklist;

  /// No description provided for @notesNoItemsInCategory.
  ///
  /// In en, this message translates to:
  /// **'No items in this category.'**
  String get notesNoItemsInCategory;

  /// No description provided for @notesSortTime.
  ///
  /// In en, this message translates to:
  /// **'Time'**
  String get notesSortTime;

  /// No description provided for @notesSortLeg.
  ///
  /// In en, this message translates to:
  /// **'Leg'**
  String get notesSortLeg;

  /// No description provided for @notesSortName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get notesSortName;

  /// No description provided for @notesPassTitle.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get notesPassTitle;

  /// No description provided for @notesNoteDeleted.
  ///
  /// In en, this message translates to:
  /// **'Note deleted'**
  String get notesNoteDeleted;

  /// No description provided for @notesNotePin.
  ///
  /// In en, this message translates to:
  /// **'Pin to top'**
  String get notesNotePin;

  /// No description provided for @notesNoteUnpin.
  ///
  /// In en, this message translates to:
  /// **'Unpin'**
  String get notesNoteUnpin;

  /// No description provided for @notesNoteEdited.
  ///
  /// In en, this message translates to:
  /// **'Edited {when}'**
  String notesNoteEdited(String when);

  /// No description provided for @notesNoteMenu.
  ///
  /// In en, this message translates to:
  /// **'Note options'**
  String get notesNoteMenu;

  /// No description provided for @notesEditPass.
  ///
  /// In en, this message translates to:
  /// **'Edit pass'**
  String get notesEditPass;

  /// No description provided for @notesSavePass.
  ///
  /// In en, this message translates to:
  /// **'Save pass'**
  String get notesSavePass;

  /// No description provided for @notesPassMenu.
  ///
  /// In en, this message translates to:
  /// **'Pass options'**
  String get notesPassMenu;

  /// No description provided for @notesPassWhen.
  ///
  /// In en, this message translates to:
  /// **'Date and time'**
  String get notesPassWhen;

  /// No description provided for @notesPassPickWhen.
  ///
  /// In en, this message translates to:
  /// **'Set date and time'**
  String get notesPassPickWhen;

  /// No description provided for @notesPassSeat.
  ///
  /// In en, this message translates to:
  /// **'Seat or room'**
  String get notesPassSeat;

  /// No description provided for @notesPassRef.
  ///
  /// In en, this message translates to:
  /// **'Booking reference'**
  String get notesPassRef;

  /// No description provided for @notesPassPassenger.
  ///
  /// In en, this message translates to:
  /// **'Passenger'**
  String get notesPassPassenger;

  /// No description provided for @notesPassDeleted.
  ///
  /// In en, this message translates to:
  /// **'Pass deleted'**
  String get notesPassDeleted;

  /// No description provided for @notesPassDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete this pass?'**
  String get notesPassDeleteTitle;

  /// No description provided for @notesPassDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'It is removed for everyone on the trip. You can undo right after.'**
  String get notesPassDeleteBody;

  /// No description provided for @notesPassKeep.
  ///
  /// In en, this message translates to:
  /// **'Keep'**
  String get notesPassKeep;

  /// No description provided for @notesPassFlight.
  ///
  /// In en, this message translates to:
  /// **'Flight'**
  String get notesPassFlight;

  /// No description provided for @notesPassTrain.
  ///
  /// In en, this message translates to:
  /// **'Train'**
  String get notesPassTrain;

  /// No description provided for @notesPassHotel.
  ///
  /// In en, this message translates to:
  /// **'Hotel'**
  String get notesPassHotel;

  /// No description provided for @notesPassFrom.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get notesPassFrom;

  /// No description provided for @notesPassTo.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get notesPassTo;

  /// No description provided for @notesAllDone.
  ///
  /// In en, this message translates to:
  /// **'All done'**
  String get notesAllDone;

  /// No description provided for @notesLeft.
  ///
  /// In en, this message translates to:
  /// **'{count} left'**
  String notesLeft(int count);

  /// No description provided for @notesProgress.
  ///
  /// In en, this message translates to:
  /// **'{done} of {total}'**
  String notesProgress(int done, int total);

  /// No description provided for @chatHint.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get chatHint;

  /// No description provided for @chatEmpty.
  ///
  /// In en, this message translates to:
  /// **'No messages yet.'**
  String get chatEmpty;

  /// No description provided for @chatPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get chatPending;

  /// No description provided for @chatDeleted.
  ///
  /// In en, this message translates to:
  /// **'Message deleted'**
  String get chatDeleted;

  /// No description provided for @chatEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit message'**
  String get chatEdit;

  /// No description provided for @errorOfflineTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re offline'**
  String get errorOfflineTitle;

  /// No description provided for @errorOfflineMessage.
  ///
  /// In en, this message translates to:
  /// **'This needs the internet the first time. It loads by itself when you\'re back online.'**
  String get errorOfflineMessage;

  /// No description provided for @errorSignedOutTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'ve been signed out'**
  String get errorSignedOutTitle;

  /// No description provided for @errorSignedOutMessage.
  ///
  /// In en, this message translates to:
  /// **'Sign in again to load this. Nothing saved on this phone is lost.'**
  String get errorSignedOutMessage;

  /// No description provided for @errorServerTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load this'**
  String get errorServerTitle;

  /// No description provided for @errorServerMessage.
  ///
  /// In en, this message translates to:
  /// **'Our server didn\'t answer. Try again in a moment, or report it from Settings if it keeps happening.'**
  String get errorServerMessage;

  /// No description provided for @notesCheckSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t save that tick. Try again.'**
  String get notesCheckSaveFailed;

  /// No description provided for @expAdded.
  ///
  /// In en, this message translates to:
  /// **'Expense added'**
  String get expAdded;

  /// No description provided for @expAddedNamed.
  ///
  /// In en, this message translates to:
  /// **'Added {title}'**
  String expAddedNamed(String title);

  /// No description provided for @memGroupDeleted.
  ///
  /// In en, this message translates to:
  /// **'Group {name} deleted'**
  String memGroupDeleted(String name);

  /// No description provided for @a11yAllSettled.
  ///
  /// In en, this message translates to:
  /// **'All settled. Open settle up'**
  String get a11yAllSettled;

  /// No description provided for @a11yYouGetBack.
  ///
  /// In en, this message translates to:
  /// **'You get back {amount}. Open settle up'**
  String a11yYouGetBack(String amount);

  /// No description provided for @a11yYouOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe {amount}. Open settle up'**
  String a11yYouOwe(String amount);

  /// No description provided for @pushPromptTitle.
  ///
  /// In en, this message translates to:
  /// **'Get trip alerts?'**
  String get pushPromptTitle;

  /// No description provided for @pushPromptBody.
  ///
  /// In en, this message translates to:
  /// **'We can notify you when friends add expenses, ask you to settle up, or message the trip. You can change this any time in Settings.'**
  String get pushPromptBody;

  /// No description provided for @pushPromptLater.
  ///
  /// In en, this message translates to:
  /// **'Not now'**
  String get pushPromptLater;

  /// No description provided for @pushPromptYes.
  ///
  /// In en, this message translates to:
  /// **'Turn on'**
  String get pushPromptYes;

  /// No description provided for @activityDeleteAllTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete all activity?'**
  String get activityDeleteAllTitle;

  /// No description provided for @activityDeleteAllBody.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{This removes 1 update for this trip from your list. Expenses and balances are not touched.} other{This removes all {count} updates for this trip from your list. Expenses and balances are not touched.}}'**
  String activityDeleteAllBody(int count);

  /// No description provided for @activityDeleteAllConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete all'**
  String get activityDeleteAllConfirm;

  /// No description provided for @notifClearTitle.
  ///
  /// In en, this message translates to:
  /// **'Clear notifications'**
  String get notifClearTitle;

  /// No description provided for @notifClearAllBody.
  ///
  /// In en, this message translates to:
  /// **'Clear all notifications?'**
  String get notifClearAllBody;

  /// No description provided for @notifClearTripBody.
  ///
  /// In en, this message translates to:
  /// **'Clear all notifications for this trip?'**
  String get notifClearTripBody;

  /// No description provided for @notifClearConfirm.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get notifClearConfirm;

  /// No description provided for @notifPaymentConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Payment confirmed'**
  String get notifPaymentConfirmed;

  /// No description provided for @summaryYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get summaryYou;

  /// No description provided for @summaryAllSettled.
  ///
  /// In en, this message translates to:
  /// **'All settled'**
  String get summaryAllSettled;

  /// No description provided for @summaryYouGet.
  ///
  /// In en, this message translates to:
  /// **'You get'**
  String get summaryYouGet;

  /// No description provided for @summaryYouOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe'**
  String get summaryYouOwe;

  /// No description provided for @summaryGroupSpend.
  ///
  /// In en, this message translates to:
  /// **'Group spend'**
  String get summaryGroupSpend;

  /// No description provided for @summaryPerPerson.
  ///
  /// In en, this message translates to:
  /// **'{amount} per person'**
  String summaryPerPerson(String amount);

  /// No description provided for @summarySettleUp.
  ///
  /// In en, this message translates to:
  /// **'Settle up'**
  String get summarySettleUp;

  /// No description provided for @ledYourPayments.
  ///
  /// In en, this message translates to:
  /// **'Your payments'**
  String get ledYourPayments;

  /// No description provided for @chatEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Say hi to the crew. Messages stay inside this trip.'**
  String get chatEmptyHint;

  /// No description provided for @getStartedTitle.
  ///
  /// In en, this message translates to:
  /// **'Get this trip rolling'**
  String get getStartedTitle;

  /// No description provided for @getStartedBody.
  ///
  /// In en, this message translates to:
  /// **'Invite your group, then add the first expense. Balances and settle-up show up as soon as there is something to split.'**
  String get getStartedBody;

  /// No description provided for @getStartedInviteTitle.
  ///
  /// In en, this message translates to:
  /// **'Invite your group'**
  String get getStartedInviteTitle;

  /// No description provided for @getStartedInviteSolo.
  ///
  /// In en, this message translates to:
  /// **'Just you so far. Send the link and they join in one tap.'**
  String get getStartedInviteSolo;

  /// No description provided for @getStartedInviteMany.
  ///
  /// In en, this message translates to:
  /// **'{count} travelers so far.'**
  String getStartedInviteMany(int count);

  /// No description provided for @getStartedShareLink.
  ///
  /// In en, this message translates to:
  /// **'Share invite link'**
  String get getStartedShareLink;

  /// No description provided for @getStartedCodeQr.
  ///
  /// In en, this message translates to:
  /// **'Code and QR'**
  String get getStartedCodeQr;

  /// No description provided for @getStartedLinkCopied.
  ///
  /// In en, this message translates to:
  /// **'Invite link copied'**
  String get getStartedLinkCopied;

  /// No description provided for @getStartedFirstExpenseTitle.
  ///
  /// In en, this message translates to:
  /// **'Add your first expense'**
  String get getStartedFirstExpenseTitle;

  /// No description provided for @getStartedFirstExpenseBody.
  ///
  /// In en, this message translates to:
  /// **'Log what you paid and who shares it.'**
  String get getStartedFirstExpenseBody;

  /// No description provided for @formScanItemize.
  ///
  /// In en, this message translates to:
  /// **'Scan & Itemize'**
  String get formScanItemize;

  /// No description provided for @settleEditToPayPart.
  ///
  /// In en, this message translates to:
  /// **'Edit to pay part of it'**
  String get settleEditToPayPart;

  /// No description provided for @activityMore.
  ///
  /// In en, this message translates to:
  /// **'More activity actions'**
  String get activityMore;

  /// No description provided for @settleCoachRemaining.
  ///
  /// In en, this message translates to:
  /// **'Partial payment recorded. {amount} still to settle.'**
  String settleCoachRemaining(String amount);

  /// No description provided for @settleCoachAction.
  ///
  /// In en, this message translates to:
  /// **'Settle rest'**
  String get settleCoachAction;

  /// No description provided for @balLargestDebt.
  ///
  /// In en, this message translates to:
  /// **'You owe most on {trip}'**
  String balLargestDebt(String trip);

  /// No description provided for @balLargestOwed.
  ///
  /// In en, this message translates to:
  /// **'Most owed to you on {trip}'**
  String balLargestOwed(String trip);

  /// No description provided for @balSettleLargest.
  ///
  /// In en, this message translates to:
  /// **'Settle up'**
  String get balSettleLargest;

  /// No description provided for @balOpenTripBalances.
  ///
  /// In en, this message translates to:
  /// **'Open {trip} balances'**
  String balOpenTripBalances(String trip);

  /// No description provided for @expCloneLast.
  ///
  /// In en, this message translates to:
  /// **'Clone last'**
  String get expCloneLast;

  /// No description provided for @expCloneLastHint.
  ///
  /// In en, this message translates to:
  /// **'Copy {title} ({amount}) with today\'s date'**
  String expCloneLastHint(String title, String amount);

  /// No description provided for @approvalTitle.
  ///
  /// In en, this message translates to:
  /// **'Approval threshold'**
  String get approvalTitle;

  /// No description provided for @approvalOff.
  ///
  /// In en, this message translates to:
  /// **'Off'**
  String get approvalOff;

  /// No description provided for @approvalOn.
  ///
  /// In en, this message translates to:
  /// **'Expenses above {amount} need approval'**
  String approvalOn(String amount);

  /// No description provided for @approvalPreviewOff.
  ///
  /// In en, this message translates to:
  /// **'Empty means no limit: every expense is added without approval.'**
  String get approvalPreviewOff;

  /// No description provided for @approvalInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter an amount greater than 0, or clear the field to turn this off.'**
  String get approvalInvalid;

  /// No description provided for @approvalHint.
  ///
  /// In en, this message translates to:
  /// **'0.00'**
  String get approvalHint;

  /// No description provided for @approvalTurnOff.
  ///
  /// In en, this message translates to:
  /// **'Turn off'**
  String get approvalTurnOff;

  /// No description provided for @binRestored.
  ///
  /// In en, this message translates to:
  /// **'Restored {title}'**
  String binRestored(String title);

  /// No description provided for @binMoreActions.
  ///
  /// In en, this message translates to:
  /// **'More actions'**
  String get binMoreActions;

  /// No description provided for @horizonSplashTagline.
  ///
  /// In en, this message translates to:
  /// **'Split · Travel · Settle'**
  String get horizonSplashTagline;

  /// No description provided for @horizonSplashSyncing.
  ///
  /// In en, this message translates to:
  /// **'Syncing your trips…'**
  String get horizonSplashSyncing;

  /// No description provided for @horizonTripCodeTitle.
  ///
  /// In en, this message translates to:
  /// **'Got a trip code?'**
  String get horizonTripCodeTitle;

  /// No description provided for @horizonTripCodeSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Join without an account'**
  String get horizonTripCodeSubtitle;

  /// No description provided for @horizonGreetingMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get horizonGreetingMorning;

  /// No description provided for @horizonGreetingAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get horizonGreetingAfternoon;

  /// No description provided for @horizonGreetingEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get horizonGreetingEvening;

  /// No description provided for @horizonAcrossTrips.
  ///
  /// In en, this message translates to:
  /// **'Across {count, plural, =1{1 trip} other{{count} trips}}'**
  String horizonAcrossTrips(int count);

  /// No description provided for @horizonOwedToYou.
  ///
  /// In en, this message translates to:
  /// **'owed to you'**
  String get horizonOwedToYou;

  /// No description provided for @horizonYouOwe.
  ///
  /// In en, this message translates to:
  /// **'you owe'**
  String get horizonYouOwe;

  /// No description provided for @horizonAllSquare.
  ///
  /// In en, this message translates to:
  /// **'All square'**
  String get horizonAllSquare;

  /// No description provided for @horizonCurrencies.
  ///
  /// In en, this message translates to:
  /// **'{count} currencies'**
  String horizonCurrencies(int count);

  /// No description provided for @horizonActionNewTrip.
  ///
  /// In en, this message translates to:
  /// **'New trip'**
  String get horizonActionNewTrip;

  /// No description provided for @horizonActionJoin.
  ///
  /// In en, this message translates to:
  /// **'Join code'**
  String get horizonActionJoin;

  /// No description provided for @horizonActionQuickAdd.
  ///
  /// In en, this message translates to:
  /// **'Quick add'**
  String get horizonActionQuickAdd;

  /// No description provided for @horizonActionSettle.
  ///
  /// In en, this message translates to:
  /// **'Settle'**
  String get horizonActionSettle;

  /// No description provided for @horizonRowYouOwe.
  ///
  /// In en, this message translates to:
  /// **'you owe {amount}'**
  String horizonRowYouOwe(String amount);

  /// No description provided for @horizonRowYouLent.
  ///
  /// In en, this message translates to:
  /// **'you lent {amount}'**
  String horizonRowYouLent(String amount);

  /// No description provided for @horizonRowNotInvolved.
  ///
  /// In en, this message translates to:
  /// **'not involved'**
  String get horizonRowNotInvolved;

  /// No description provided for @horizonByPerson.
  ///
  /// In en, this message translates to:
  /// **'By person'**
  String get horizonByPerson;

  /// No description provided for @horizonPersonOwesYou.
  ///
  /// In en, this message translates to:
  /// **'owes you'**
  String get horizonPersonOwesYou;

  /// No description provided for @horizonPersonYouOwe.
  ///
  /// In en, this message translates to:
  /// **'you owe'**
  String get horizonPersonYouOwe;

  /// No description provided for @horizonTripCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 trip} other{{count} trips}}'**
  String horizonTripCount(int count);

  /// No description provided for @horizonGet.
  ///
  /// In en, this message translates to:
  /// **'Get {amount}'**
  String horizonGet(String amount);

  /// No description provided for @horizonPay.
  ///
  /// In en, this message translates to:
  /// **'Pay {amount}'**
  String horizonPay(String amount);

  /// No description provided for @horizonLiveNow.
  ///
  /// In en, this message translates to:
  /// **'Live now'**
  String get horizonLiveNow;

  /// No description provided for @horizonSeeAll.
  ///
  /// In en, this message translates to:
  /// **'See all'**
  String get horizonSeeAll;

  /// No description provided for @horizonShowLess.
  ///
  /// In en, this message translates to:
  /// **'Show less'**
  String get horizonShowLess;

  /// No description provided for @horizonUpcoming.
  ///
  /// In en, this message translates to:
  /// **'Upcoming'**
  String get horizonUpcoming;

  /// No description provided for @horizonPastTrips.
  ///
  /// In en, this message translates to:
  /// **'Past trips'**
  String get horizonPastTrips;

  /// No description provided for @allSettledTitle.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 trip, zero loose ends} other{{count} trips, zero loose ends}}'**
  String allSettledTitle(int count);

  /// No description provided for @allSettledBody.
  ///
  /// In en, this message translates to:
  /// **'Good times had, every bill sorted.'**
  String get allSettledBody;

  /// No description provided for @settleRemovedMember.
  ///
  /// In en, this message translates to:
  /// **'This person was removed from the trip. Edit the bills they are on, then settle.'**
  String get settleRemovedMember;

  /// No description provided for @horizonDayOf.
  ///
  /// In en, this message translates to:
  /// **'Day {day}/{total}'**
  String horizonDayOf(int day, int total);

  /// No description provided for @horizonSpentOf.
  ///
  /// In en, this message translates to:
  /// **'{spent} of {budget}'**
  String horizonSpentOf(String spent, String budget);

  /// No description provided for @horizonSpent.
  ///
  /// In en, this message translates to:
  /// **'{amount} spent'**
  String horizonSpent(String amount);

  /// No description provided for @horizonSynced.
  ///
  /// In en, this message translates to:
  /// **'Synced {when}'**
  String horizonSynced(String when);

  /// No description provided for @horizonPeople.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 person} other{{count} people}}'**
  String horizonPeople(int count);

  /// No description provided for @horizonInDays.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{Starts today} =1{Starts tomorrow} other{In {count} days}}'**
  String horizonInDays(int count);

  /// No description provided for @horizonSettledLower.
  ///
  /// In en, this message translates to:
  /// **'settled'**
  String get horizonSettledLower;

  /// No description provided for @horizonSettled.
  ///
  /// In en, this message translates to:
  /// **'Settled'**
  String get horizonSettled;

  /// No description provided for @horizonYourTrips.
  ///
  /// In en, this message translates to:
  /// **'Your trips'**
  String get horizonYourTrips;

  /// No description provided for @horizonEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Where to first?'**
  String get horizonEmptyTitle;

  /// No description provided for @horizonEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Start a trip and invite your crew, or join one with a 6-letter code.'**
  String get horizonEmptyBody;

  /// No description provided for @horizonStartTrip.
  ///
  /// In en, this message translates to:
  /// **'Start a trip'**
  String get horizonStartTrip;

  /// No description provided for @horizonJoinWithCode.
  ///
  /// In en, this message translates to:
  /// **'Join with code'**
  String get horizonJoinWithCode;

  /// No description provided for @horizonTryDemoPrefix.
  ///
  /// In en, this message translates to:
  /// **'or try a '**
  String get horizonTryDemoPrefix;

  /// No description provided for @horizonTryDemoLink.
  ///
  /// In en, this message translates to:
  /// **'demo trip'**
  String get horizonTryDemoLink;

  /// No description provided for @horizonBudgetPace.
  ///
  /// In en, this message translates to:
  /// **'Budget pace'**
  String get horizonBudgetPace;

  /// No description provided for @horizonYourPosition.
  ///
  /// In en, this message translates to:
  /// **'Your position'**
  String get horizonYourPosition;

  /// No description provided for @horizonHubInsights.
  ///
  /// In en, this message translates to:
  /// **'Insights'**
  String get horizonHubInsights;

  /// No description provided for @horizonHubInsightsSub.
  ///
  /// In en, this message translates to:
  /// **'Where the money went'**
  String get horizonHubInsightsSub;

  /// No description provided for @horizonHubRoute.
  ///
  /// In en, this message translates to:
  /// **'Route map'**
  String get horizonHubRoute;

  /// No description provided for @horizonHubRouteShowing.
  ///
  /// In en, this message translates to:
  /// **'Route map · showing'**
  String get horizonHubRouteShowing;

  /// No description provided for @horizonToday.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get horizonToday;

  /// No description provided for @horizonSetBudget.
  ///
  /// In en, this message translates to:
  /// **'Set a budget'**
  String get horizonSetBudget;

  /// No description provided for @horizonSetBudgetHint.
  ///
  /// In en, this message translates to:
  /// **'See how fast the trip is spending.'**
  String get horizonSetBudgetHint;

  /// No description provided for @horizonBudgetUsed.
  ///
  /// In en, this message translates to:
  /// **'{percent}% used, day {day}/{total}'**
  String horizonBudgetUsed(int percent, int day, int total);

  /// No description provided for @horizonBudgetUsedNoDay.
  ///
  /// In en, this message translates to:
  /// **'{percent}% used'**
  String horizonBudgetUsedNoDay(int percent);

  /// No description provided for @horizonBudgetLeft.
  ///
  /// In en, this message translates to:
  /// **'{left} left · about {perDay} a day'**
  String horizonBudgetLeft(String left, String perDay);

  /// No description provided for @horizonBudgetLeftOnly.
  ///
  /// In en, this message translates to:
  /// **'{left} left'**
  String horizonBudgetLeftOnly(String left);

  /// No description provided for @horizonBudgetOver.
  ///
  /// In en, this message translates to:
  /// **'{over} over budget'**
  String horizonBudgetOver(String over);

  /// No description provided for @horizonSettlePlan.
  ///
  /// In en, this message translates to:
  /// **'Settle plan · {count, plural, =0{all square} =1{1 payment} other{{count} payments}}'**
  String horizonSettlePlan(int count);

  /// No description provided for @horizonSettleUp.
  ///
  /// In en, this message translates to:
  /// **'Settle up'**
  String get horizonSettleUp;

  /// No description provided for @horizonSettleClears.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 payment clears the whole trip.} other{{count} payments clear the whole trip.}}'**
  String horizonSettleClears(int count);

  /// No description provided for @horizonPaysYou.
  ///
  /// In en, this message translates to:
  /// **'{name} pays you'**
  String horizonPaysYou(String name);

  /// No description provided for @horizonYouPayName.
  ///
  /// In en, this message translates to:
  /// **'You pay {name}'**
  String horizonYouPayName(String name);

  /// No description provided for @horizonPaysName.
  ///
  /// In en, this message translates to:
  /// **'{from} pays {to}'**
  String horizonPaysName(String from, String to);

  /// No description provided for @horizonRemind.
  ///
  /// In en, this message translates to:
  /// **'Remind'**
  String get horizonRemind;

  /// No description provided for @horizonMarkPaid.
  ///
  /// In en, this message translates to:
  /// **'Mark paid'**
  String get horizonMarkPaid;

  /// No description provided for @horizonPayNow.
  ///
  /// In en, this message translates to:
  /// **'Pay'**
  String get horizonPayNow;

  /// No description provided for @horizonUpiReady.
  ///
  /// In en, this message translates to:
  /// **'UPI ready'**
  String get horizonUpiReady;

  /// No description provided for @horizonYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get horizonYou;

  /// No description provided for @horizonPlanOwesYou.
  ///
  /// In en, this message translates to:
  /// **'Owes you'**
  String get horizonPlanOwesYou;

  /// No description provided for @horizonPlanYouPay.
  ///
  /// In en, this message translates to:
  /// **'You pay'**
  String get horizonPlanYouPay;

  /// No description provided for @horizonPlanNotYou.
  ///
  /// In en, this message translates to:
  /// **'Not you'**
  String get horizonPlanNotYou;

  /// No description provided for @horizonCoverColour.
  ///
  /// In en, this message translates to:
  /// **'Cover colour'**
  String get horizonCoverColour;

  /// No description provided for @horizonCoverColourHint.
  ///
  /// In en, this message translates to:
  /// **'Shows on this phone only'**
  String get horizonCoverColourHint;

  /// No description provided for @horizonToneName.
  ///
  /// In en, this message translates to:
  /// **'{tone, select, mint{Mint} butter{Butter} peach{Peach} sky{Sky} lilac{Lilac} other{Automatic}}'**
  String horizonToneName(String tone);

  /// No description provided for @mealNudgeQuestion.
  ///
  /// In en, this message translates to:
  /// **'{meal, select, breakfast{Added breakfast?} lunch{Added lunch?} other{Added dinner?}}'**
  String mealNudgeQuestion(String meal);

  /// No description provided for @mealNudgeTitle.
  ///
  /// In en, this message translates to:
  /// **'{meal, select, breakfast{Breakfast} lunch{Lunch} other{Dinner}}'**
  String mealNudgeTitle(String meal);

  /// No description provided for @mealNudgeBody.
  ///
  /// In en, this message translates to:
  /// **'Nothing logged for it today yet.'**
  String get mealNudgeBody;

  /// No description provided for @mealNudgeAdd.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get mealNudgeAdd;

  /// No description provided for @mealNudgeNotToday.
  ///
  /// In en, this message translates to:
  /// **'Not today'**
  String get mealNudgeNotToday;

  /// No description provided for @horizonWhatFor.
  ///
  /// In en, this message translates to:
  /// **'What for?'**
  String get horizonWhatFor;

  /// No description provided for @horizonNewExpense.
  ///
  /// In en, this message translates to:
  /// **'New expense'**
  String get horizonNewExpense;

  /// No description provided for @horizonRepeatLast.
  ///
  /// In en, this message translates to:
  /// **'Repeat last'**
  String get horizonRepeatLast;

  /// No description provided for @horizonSaveEach.
  ///
  /// In en, this message translates to:
  /// **'Save · {amount} each'**
  String horizonSaveEach(String amount);

  /// No description provided for @horizonYouPaid.
  ///
  /// In en, this message translates to:
  /// **'You paid'**
  String get horizonYouPaid;

  /// No description provided for @horizonNamePaid.
  ///
  /// In en, this message translates to:
  /// **'{name} paid'**
  String horizonNamePaid(String name);

  /// No description provided for @horizonEqualCount.
  ///
  /// In en, this message translates to:
  /// **'Equal · {count}'**
  String horizonEqualCount(int count);

  /// No description provided for @horizonSplitTitle.
  ///
  /// In en, this message translates to:
  /// **'Split {amount}'**
  String horizonSplitTitle(String amount);

  /// No description provided for @horizonSplitChip.
  ///
  /// In en, this message translates to:
  /// **'{mode} · {count}'**
  String horizonSplitChip(String mode, int count);

  /// No description provided for @horizonSplitReset.
  ///
  /// In en, this message translates to:
  /// **'Reset'**
  String get horizonSplitReset;

  /// No description provided for @horizonSplitDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get horizonSplitDone;

  /// No description provided for @horizonLeftToAssign.
  ///
  /// In en, this message translates to:
  /// **'{amount} left to assign'**
  String horizonLeftToAssign(String amount);

  /// No description provided for @horizonOverAssigned.
  ///
  /// In en, this message translates to:
  /// **'{amount} too much assigned'**
  String horizonOverAssigned(String amount);

  /// No description provided for @horizonPickCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get horizonPickCategory;

  /// No description provided for @horizonWhoPaid.
  ///
  /// In en, this message translates to:
  /// **'Who paid?'**
  String get horizonWhoPaid;

  /// No description provided for @horizonAddingTo.
  ///
  /// In en, this message translates to:
  /// **'to {trip}'**
  String horizonAddingTo(String trip);

  /// No description provided for @horizonQuickAddWhich.
  ///
  /// In en, this message translates to:
  /// **'Add to which trip?'**
  String get horizonQuickAddWhich;

  /// No description provided for @horizonPeopleMembers.
  ///
  /// In en, this message translates to:
  /// **'Members · {count}'**
  String horizonPeopleMembers(int count);

  /// No description provided for @horizonPeopleGroups.
  ///
  /// In en, this message translates to:
  /// **'Groups · {count}'**
  String horizonPeopleGroups(int count);

  /// No description provided for @horizonPeoplePaid.
  ///
  /// In en, this message translates to:
  /// **'paid {amount}'**
  String horizonPeoplePaid(String amount);

  /// No description provided for @horizonPeopleSettled.
  ///
  /// In en, this message translates to:
  /// **'settled'**
  String get horizonPeopleSettled;

  /// No description provided for @horizonPeopleAdd.
  ///
  /// In en, this message translates to:
  /// **'Add a person'**
  String get horizonPeopleAdd;

  /// No description provided for @horizonPeopleInvite.
  ///
  /// In en, this message translates to:
  /// **'Invite with link'**
  String get horizonPeopleInvite;

  /// No description provided for @horizonCatCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{No expenses} =1{1 expense} other{{count} expenses}}'**
  String horizonCatCount(int count);

  /// No description provided for @horizonCatYourOwn.
  ///
  /// In en, this message translates to:
  /// **'Your own'**
  String get horizonCatYourOwn;

  /// No description provided for @horizonChecklistTitle.
  ///
  /// In en, this message translates to:
  /// **'Packing and bookings'**
  String get horizonChecklistTitle;

  /// No description provided for @horizonBinBanner.
  ///
  /// In en, this message translates to:
  /// **'Deleted items are gone for good after 24 hours.'**
  String get horizonBinBanner;

  /// No description provided for @horizonRestore.
  ///
  /// In en, this message translates to:
  /// **'Restore'**
  String get horizonRestore;

  /// No description provided for @horizonMarkAllRead.
  ///
  /// In en, this message translates to:
  /// **'Mark all read'**
  String get horizonMarkAllRead;

  /// No description provided for @horizonMeTitle.
  ///
  /// In en, this message translates to:
  /// **'Me'**
  String get horizonMeTitle;

  /// No description provided for @horizonEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get horizonEdit;

  /// No description provided for @horizonTripsCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 trip} other{{count} trips}}'**
  String horizonTripsCount(int count);

  /// No description provided for @horizonFilterAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get horizonFilterAll;

  /// No description provided for @horizonFilterOwed.
  ///
  /// In en, this message translates to:
  /// **'Owed to you'**
  String get horizonFilterOwed;

  /// No description provided for @horizonFilterOwe.
  ///
  /// In en, this message translates to:
  /// **'You owe'**
  String get horizonFilterOwe;

  /// No description provided for @horizonCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get horizonCurrency;

  /// No description provided for @horizonCurrencyMixed.
  ///
  /// In en, this message translates to:
  /// **'{base}, with {others} for {count, plural, =1{1 expense} other{{count} expenses}}'**
  String horizonCurrencyMixed(String base, String others, int count);

  /// No description provided for @horizonFewestPayments.
  ///
  /// In en, this message translates to:
  /// **'Fewest payments'**
  String get horizonFewestPayments;

  /// No description provided for @horizonGeotagSub.
  ///
  /// In en, this message translates to:
  /// **'Save a place with each'**
  String get horizonGeotagSub;

  /// No description provided for @horizonFreezeSub.
  ///
  /// In en, this message translates to:
  /// **'Lock edits after settling'**
  String get horizonFreezeSub;

  /// No description provided for @horizonFrozenSub.
  ///
  /// In en, this message translates to:
  /// **'Frozen. Tap to unfreeze'**
  String get horizonFrozenSub;

  /// No description provided for @horizonArchivedSub.
  ///
  /// In en, this message translates to:
  /// **'Archived. Tap to show it again'**
  String get horizonArchivedSub;

  /// No description provided for @horizonCloseTrip.
  ///
  /// In en, this message translates to:
  /// **'Close trip'**
  String get horizonCloseTrip;

  /// No description provided for @horizonCloseSub.
  ///
  /// In en, this message translates to:
  /// **'Mark settled and finished'**
  String get horizonCloseSub;

  /// No description provided for @horizonClosedSub.
  ///
  /// In en, this message translates to:
  /// **'Closed. Tap to reopen'**
  String get horizonClosedSub;

  /// No description provided for @horizonDeleteForPeople.
  ///
  /// In en, this message translates to:
  /// **'Removes it for all {count} people'**
  String horizonDeleteForPeople(int count);

  /// No description provided for @horizonDeleteForAll.
  ///
  /// In en, this message translates to:
  /// **'Removes it for everyone'**
  String get horizonDeleteForAll;

  /// No description provided for @horizonCloseoutTitle.
  ///
  /// In en, this message translates to:
  /// **'Close out {name}?'**
  String horizonCloseoutTitle(String name);

  /// No description provided for @horizonCloseoutSettled.
  ///
  /// In en, this message translates to:
  /// **'Everyone is settled'**
  String get horizonCloseoutSettled;

  /// No description provided for @horizonCloseoutNothingToPay.
  ///
  /// In en, this message translates to:
  /// **'Nothing left to pay'**
  String get horizonCloseoutNothingToPay;

  /// No description provided for @horizonCloseoutOpen.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 payment still open} other{{count} payments still open}}'**
  String horizonCloseoutOpen(int count);

  /// No description provided for @horizonCloseoutOutstanding.
  ///
  /// In en, this message translates to:
  /// **'{amount} outstanding'**
  String horizonCloseoutOutstanding(String amount);

  /// No description provided for @horizonSettleAction.
  ///
  /// In en, this message translates to:
  /// **'Settle'**
  String get horizonSettleAction;

  /// No description provided for @horizonFix.
  ///
  /// In en, this message translates to:
  /// **'Fix'**
  String get horizonFix;

  /// No description provided for @horizonCloseoutReceiptsOk.
  ///
  /// In en, this message translates to:
  /// **'Every expense has a receipt'**
  String get horizonCloseoutReceiptsOk;

  /// No description provided for @horizonCloseoutNoReceipt.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 expense without a receipt} other{{count} expenses without a receipt}}'**
  String horizonCloseoutNoReceipt(int count);

  /// No description provided for @horizonCloseoutOptional.
  ///
  /// In en, this message translates to:
  /// **'Optional'**
  String get horizonCloseoutOptional;

  /// No description provided for @horizonCloseoutSynced.
  ///
  /// In en, this message translates to:
  /// **'No pending sync'**
  String get horizonCloseoutSynced;

  /// No description provided for @horizonCloseoutOnServer.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 expense on the server} other{All {count} expenses on the server}}'**
  String horizonCloseoutOnServer(int count);

  /// No description provided for @horizonCloseoutPending.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 expense waiting to sync} other{{count} expenses waiting to sync}}'**
  String horizonCloseoutPending(int count);

  /// No description provided for @horizonCloseoutConnect.
  ///
  /// In en, this message translates to:
  /// **'Connect to the internet to finish'**
  String get horizonCloseoutConnect;

  /// No description provided for @horizonCloseoutFreezeNote.
  ///
  /// In en, this message translates to:
  /// **'Freezing locks edits. You can unfreeze later.'**
  String get horizonCloseoutFreezeNote;

  /// No description provided for @horizonFreezeAndClose.
  ///
  /// In en, this message translates to:
  /// **'Freeze and close'**
  String get horizonFreezeAndClose;

  /// No description provided for @horizonTripCode.
  ///
  /// In en, this message translates to:
  /// **'Trip code'**
  String get horizonTripCode;

  /// No description provided for @horizonCopy.
  ///
  /// In en, this message translates to:
  /// **'Copy'**
  String get horizonCopy;

  /// No description provided for @horizonCanAddExpenses.
  ///
  /// In en, this message translates to:
  /// **'Can add expenses'**
  String get horizonCanAddExpenses;

  /// No description provided for @horizonViewOnly.
  ///
  /// In en, this message translates to:
  /// **'View only'**
  String get horizonViewOnly;

  /// No description provided for @horizonConflictBody.
  ///
  /// In en, this message translates to:
  /// **'This was edited here and on another device while offline. Pick the one to keep.'**
  String get horizonConflictBody;

  /// No description provided for @horizonYours.
  ///
  /// In en, this message translates to:
  /// **'Yours'**
  String get horizonYours;

  /// No description provided for @horizonTheirs.
  ///
  /// In en, this message translates to:
  /// **'Theirs'**
  String get horizonTheirs;

  /// No description provided for @horizonSplitEqually.
  ///
  /// In en, this message translates to:
  /// **'Split equally'**
  String get horizonSplitEqually;

  /// No description provided for @horizonSplitCustom.
  ///
  /// In en, this message translates to:
  /// **'Split by amount'**
  String get horizonSplitCustom;

  /// No description provided for @horizonPeopleEach.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 person · {each} each} other{{count} people · {each} each}}'**
  String horizonPeopleEach(int count, String each);

  /// No description provided for @horizonMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get horizonMore;

  /// No description provided for @horizonFilterSpend.
  ///
  /// In en, this message translates to:
  /// **'Filter spend'**
  String get horizonFilterSpend;

  /// No description provided for @horizonDates.
  ///
  /// In en, this message translates to:
  /// **'Dates'**
  String get horizonDates;

  /// No description provided for @horizonThisTrip.
  ///
  /// In en, this message translates to:
  /// **'This trip'**
  String get horizonThisTrip;

  /// No description provided for @horizonCustom.
  ///
  /// In en, this message translates to:
  /// **'Custom'**
  String get horizonCustom;

  /// No description provided for @horizonInvolvesMe.
  ///
  /// In en, this message translates to:
  /// **'Only ones that involve me'**
  String get horizonInvolvesMe;

  /// No description provided for @horizonMoreFilters.
  ///
  /// In en, this message translates to:
  /// **'More filters'**
  String get horizonMoreFilters;

  /// No description provided for @horizonClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get horizonClear;

  /// No description provided for @horizonShowN.
  ///
  /// In en, this message translates to:
  /// **'Show {count}'**
  String horizonShowN(int count);

  /// No description provided for @horizonHubTopCategory.
  ///
  /// In en, this message translates to:
  /// **'{name} is {pct}%'**
  String horizonHubTopCategory(String name, int pct);

  /// No description provided for @horizonHubDayPlans.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{Day {day} · nothing planned} =1{Day {day} · 1 activity} other{Day {day} · {count} activities}}'**
  String horizonHubDayPlans(int day, int count);

  /// No description provided for @horizonHubPlansCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 plan} other{{count} plans}}'**
  String horizonHubPlansCount(int count);

  /// No description provided for @horizonHubPeople.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 member} other{{count} members}}'**
  String horizonHubPeople(int count);

  /// No description provided for @horizonHubPeopleGroups.
  ///
  /// In en, this message translates to:
  /// **'{count} members · {groups, plural, =1{1 group} other{{groups} groups}}'**
  String horizonHubPeopleGroups(int count, int groups);

  /// No description provided for @horizonHubToolsSub.
  ///
  /// In en, this message translates to:
  /// **'Export, wrapped'**
  String get horizonHubToolsSub;

  /// No description provided for @horizonHubSettingsSub.
  ///
  /// In en, this message translates to:
  /// **'Currency, rules, freeze'**
  String get horizonHubSettingsSub;

  /// No description provided for @horizonPeopleTitle.
  ///
  /// In en, this message translates to:
  /// **'People'**
  String get horizonPeopleTitle;

  /// No description provided for @horizonActAdded.
  ///
  /// In en, this message translates to:
  /// **'{title} added'**
  String horizonActAdded(String title);

  /// No description provided for @horizonActAddedBy.
  ///
  /// In en, this message translates to:
  /// **'{name} added {title}'**
  String horizonActAddedBy(String name, String title);

  /// No description provided for @horizonActRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refund on {title}'**
  String horizonActRefunded(String title);

  /// No description provided for @horizonActRefundedBy.
  ///
  /// In en, this message translates to:
  /// **'{name} refunded {title}'**
  String horizonActRefundedBy(String name, String title);

  /// No description provided for @horizonActDeleted.
  ///
  /// In en, this message translates to:
  /// **'{title} was deleted'**
  String horizonActDeleted(String title);

  /// No description provided for @horizonActDeletedBy.
  ///
  /// In en, this message translates to:
  /// **'{name} deleted {title}'**
  String horizonActDeletedBy(String name, String title);

  /// No description provided for @horizonActEdited.
  ///
  /// In en, this message translates to:
  /// **'{title} was edited'**
  String horizonActEdited(String title);

  /// No description provided for @horizonActRestored.
  ///
  /// In en, this message translates to:
  /// **'{title} was restored'**
  String horizonActRestored(String title);

  /// No description provided for @horizonTripTools.
  ///
  /// In en, this message translates to:
  /// **'Trip tools'**
  String get horizonTripTools;

  /// No description provided for @horizonStarts.
  ///
  /// In en, this message translates to:
  /// **'Starts'**
  String get horizonStarts;

  /// No description provided for @horizonEnds.
  ///
  /// In en, this message translates to:
  /// **'Ends'**
  String get horizonEnds;

  /// No description provided for @horizonBudgetOptional.
  ///
  /// In en, this message translates to:
  /// **'Budget (optional)'**
  String get horizonBudgetOptional;

  /// No description provided for @horizonCreateAndInvite.
  ///
  /// In en, this message translates to:
  /// **'Create and invite'**
  String get horizonCreateAndInvite;

  /// No description provided for @horizonCover.
  ///
  /// In en, this message translates to:
  /// **'Cover'**
  String get horizonCover;

  /// No description provided for @horizonJoinTitle.
  ///
  /// In en, this message translates to:
  /// **'Join a trip'**
  String get horizonJoinTitle;

  /// No description provided for @horizonJoinHint.
  ///
  /// In en, this message translates to:
  /// **'Ask the organiser for the 6-letter code.'**
  String get horizonJoinHint;

  /// No description provided for @horizonJoinPasted.
  ///
  /// In en, this message translates to:
  /// **'Pasted the code you copied.'**
  String get horizonJoinPasted;

  /// No description provided for @horizonJoinTrip.
  ///
  /// In en, this message translates to:
  /// **'Join trip'**
  String get horizonJoinTrip;

  /// No description provided for @notifTypesSection.
  ///
  /// In en, this message translates to:
  /// **'Alert types'**
  String get notifTypesSection;

  /// No description provided for @notifTypeExpensesTitle.
  ///
  /// In en, this message translates to:
  /// **'New expenses'**
  String get notifTypeExpensesTitle;

  /// No description provided for @notifTypeExpensesSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Asha added dinner, you owe ₹1,250'**
  String get notifTypeExpensesSubtitle;

  /// No description provided for @notifTypePaymentsTitle.
  ///
  /// In en, this message translates to:
  /// **'Payments'**
  String get notifTypePaymentsTitle;

  /// No description provided for @notifTypePaymentsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'When someone pays or asks'**
  String get notifTypePaymentsSubtitle;

  /// No description provided for @notifTypeMembersTitle.
  ///
  /// In en, this message translates to:
  /// **'Members'**
  String get notifTypeMembersTitle;

  /// No description provided for @notifTypeMembersSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Joins and leaves'**
  String get notifTypeMembersSubtitle;

  /// No description provided for @notifTypePassRemindersTitle.
  ///
  /// In en, this message translates to:
  /// **'Pass reminders'**
  String get notifTypePassRemindersTitle;

  /// No description provided for @notifTypePassRemindersSubtitle.
  ///
  /// In en, this message translates to:
  /// **'3 hours before'**
  String get notifTypePassRemindersSubtitle;

  /// No description provided for @notifTypeSaveError.
  ///
  /// In en, this message translates to:
  /// **'Could not save notification preference.'**
  String get notifTypeSaveError;
}

class _AppLocalizationsDelegate extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
