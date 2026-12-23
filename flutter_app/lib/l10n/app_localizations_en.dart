// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Trip Tracker';

  @override
  String get navTrips => 'Trips';

  @override
  String get navChat => 'Chat';

  @override
  String get navExpenses => 'Expenses';

  @override
  String get navSummary => 'Summary';

  @override
  String get navAlerts => 'Alerts';

  @override
  String get navYou => 'You';

  @override
  String get navWallet => 'Wallet';

  @override
  String get navActivity => 'Activity';

  @override
  String get navMe => 'Me';

  @override
  String get ledHeroYouOwed => 'You are owed';

  @override
  String get ledHeroYouOwe => 'You owe';

  @override
  String ledHeroGroupOwed(String name) {
    return '$name is owed';
  }

  @override
  String ledHeroGroupOwes(String name) {
    return '$name owes';
  }

  @override
  String get ledHeroSquare => 'All square';

  @override
  String get ledHeroSquareOthers => 'You\'re square · others still owe';

  @override
  String get ledHeroOutstanding => 'Still to settle';

  @override
  String get ledYourMoney => 'Your money';

  @override
  String get ledToReceive => 'To receive';

  @override
  String get ledToPay => 'To pay';

  @override
  String get tripsStackAddClosed => 'Add expense · trip closed';

  @override
  String get tripsStackAddArchived => 'Add expense · trip archived';

  @override
  String get ledStubSpent => 'Spent';

  @override
  String get ledStubSettled => 'Settled';

  @override
  String get ledStubPending => 'Pending';

  @override
  String ledStubPayments(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n payments',
      one: '1 payment',
      zero: 'All paid',
    );
    return '$_temp0';
  }

  @override
  String get ledNetOwed => 'You\'re owed';

  @override
  String get ledNetOwe => 'You owe';

  @override
  String get ledNetSquare => 'Square';

  @override
  String ledSettlementsSoFar(String amount) {
    return 'Payments already recorded move this by $amount.';
  }

  @override
  String ledGroupNoteOwed(String group, String amount) {
    return 'Your group $group is owed $amount in total. This page shows only you.';
  }

  @override
  String ledGroupNoteOwes(String group, String amount) {
    return 'Your group $group owes $amount in total. This page shows only you.';
  }

  @override
  String get ledHowWorked => 'How is this worked out?';

  @override
  String get ledSettleStatus => 'Settle-up';

  @override
  String ledSettledOf(String settled, String total) {
    return '$settled of $total settled';
  }

  @override
  String ledStillToMove(String amount) {
    return '$amount still to move';
  }

  @override
  String get ledAllSquare => 'Everyone is square';

  @override
  String ledConfirmedCount(int count) {
    return '$count confirmed';
  }

  @override
  String ledWaitingOnYou(int count) {
    return '$count waiting on you';
  }

  @override
  String ledWaitingOnOthers(int count) {
    return '$count waiting on others';
  }

  @override
  String ledPaymentsRecorded(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count payments recorded',
      one: '1 payment recorded',
    );
    return '$_temp0';
  }

  @override
  String ledYouPaidName(String name) {
    return 'You paid $name';
  }

  @override
  String ledNamePaidYou(String name) {
    return '$name paid you';
  }

  @override
  String get ledStatusConfirmed => 'Confirmed';

  @override
  String get ledStatusPending => 'Pending';

  @override
  String get ledNoPaymentsYet => 'No payments yet. Recorded settle-ups show here.';

  @override
  String ledMorePayments(int count) {
    return '+$count more in the history below';
  }

  @override
  String get ledYouPaid => 'You paid';

  @override
  String get ledYourShare => 'Your share';

  @override
  String get ledDifference => 'Difference';

  @override
  String get ledPaidMore => 'You paid more than your share, so others owe you (before settlements)';

  @override
  String get ledPaidLess => 'You paid less than your share, so you owe others (before settlements)';

  @override
  String get ledPaidEven => 'You paid exactly your share';

  @override
  String get ledExplainTitle => 'How your balance adds up';

  @override
  String get ledExplainTap => 'Tap to see which expenses';

  @override
  String get ledExplainEmpty => 'No expenses move your balance yet';

  @override
  String ledExplainRow(String paid, String share) {
    return 'Paid $paid · share $share';
  }

  @override
  String get expSavedOffline => 'Saved on this phone. It will sync when you\'re back online.';

  @override
  String get ledProgress => 'Settlement progress';

  @override
  String ledProgressLine(String done, String total) {
    return '$done of $total settled';
  }

  @override
  String ledProgressLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count payments left',
      one: '1 payment left',
    );
    return '$_temp0 to square up';
  }

  @override
  String get ledProgressDone => 'Everyone is square';

  @override
  String get ledSpendReport => 'Spend report';

  @override
  String get ledByCategory => 'Categories';

  @override
  String get ledByPerson => 'People';

  @override
  String get ledAllExpenses => 'All expenses';

  @override
  String ledShareOfTotal(int percent) {
    return '$percent% of total';
  }

  @override
  String ledInsightTop(String name, int percent) {
    return 'Biggest spend: $name at $percent%';
  }

  @override
  String get ledPassTitle => 'Settlement pass';

  @override
  String get ledHeroTravellers => 'Travellers';

  @override
  String get ledSpendByCategory => 'Spend by category';

  @override
  String get ledWhoPaid => 'Who paid';

  @override
  String get ledSpendMembers => 'Members';

  @override
  String get ledSpendGroups => 'Groups';

  @override
  String ledSpendShare(String amount) {
    return 'Their part $amount';
  }

  @override
  String get ledPaidLegend => 'Bar = money they paid. Their part = their cut of all the costs.';

  @override
  String get mapNoRoute => 'No route yet';

  @override
  String get mapNoRouteHint => 'Add the places you will visit to see the trip on a map.';

  @override
  String get mapAddStops => 'Add stops';

  @override
  String get mapOpenRoute => 'Open route';

  @override
  String get ledStampSettled => 'Settled';

  @override
  String get ledStampNotSettled => 'Not settled';

  @override
  String get ledHeroTrip => 'Trip';

  @override
  String get ledHeroOpen => 'Open payments';

  @override
  String get ledFrom => 'From';

  @override
  String get ledTo => 'To';

  @override
  String get ledModeFewest => 'Fewest payments';

  @override
  String get ledModePerPerson => 'Per person';

  @override
  String ledCountsSame(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count payments', one: '1 payment');
    return '$_temp0 either way for this trip';
  }

  @override
  String ledCountsSaves(int simple, int direct) {
    String _temp0 = intl.Intl.pluralLogic(simple, locale: localeName, other: '$simple payments', one: '1 payment');
    return '$_temp0 instead of $direct';
  }

  @override
  String get ledOthers => 'Everyone else';

  @override
  String get ledAllSettledYou => 'You are all settled up';

  @override
  String get ledNumbers => 'Trip numbers';

  @override
  String get ledOpenInsights => 'Open spend insights';

  @override
  String get navBalances => 'Balances';

  @override
  String get navMembers => 'Members';

  @override
  String get navNotes => 'Notes';

  @override
  String get navSettings => 'Settings';

  @override
  String get actionCancel => 'Cancel';

  @override
  String get actionConfirm => 'Confirm';

  @override
  String get actionSave => 'Save';

  @override
  String get actionDelete => 'Delete';

  @override
  String get actionUndo => 'Undo';

  @override
  String get actionRetry => 'Retry';

  @override
  String get actionBack => 'Back';

  @override
  String get actionSignIn => 'Sign In';

  @override
  String get actionSignOut => 'Sign Out';

  @override
  String get actionClose => 'Close';

  @override
  String get actionCreateTrip => 'Create Trip';

  @override
  String get statusOffline => 'You are offline';

  @override
  String get statusOfflineSubtitle => 'Changes will be queued and synced when reconnected';

  @override
  String get statusConnected => 'Connected';

  @override
  String get errorGenericTitle => 'Something went wrong';

  @override
  String get errorGenericMessage => 'An unexpected error occurred. Please try again.';

  @override
  String get errorBoundaryTitle => 'Application Error';

  @override
  String get errorBoundarySubtitle => 'We encountered an unexpected problem. You can retry or return home.';

  @override
  String get emptyTripsTitle => 'No trips yet';

  @override
  String get emptyTripsSubtitle => 'Start by creating a trip or joining an existing one with an invite code.';

  @override
  String get authWelcome => 'Welcome to Trip Tracker';

  @override
  String get authSubtitle => 'Plan trips, split expenses, and travel seamlessly together.';

  @override
  String get authTileSplit => 'Split every cost';

  @override
  String get authTileFlights => 'Boarding passes';

  @override
  String get authTileSettle => 'Settle up fast';

  @override
  String get authTileOffline => 'Works offline';

  @override
  String get authTileCrew => 'Plan with your crew';

  @override
  String get authResetPassword => 'Reset Password';

  @override
  String get authTerms => 'Terms of Service';

  @override
  String get authPrivacy => 'Privacy Policy';

  @override
  String get authDeleteAccount => 'Delete Account';

  @override
  String get joinTripTitle => 'Join Trip';

  @override
  String get shareTripTitle => 'Share Trip';

  @override
  String get liveLocationTitle => 'Live Location';

  @override
  String get smokeTestTitle => 'Staging Smoke Test';

  @override
  String get smokeTestStatusConnecting => 'Connecting to Supabase staging...';

  @override
  String get smokeTestStatusSuccess => 'Successfully connected and verified row read.';

  @override
  String get smokeTestStatusError => 'Smoke test failed: ';

  @override
  String get authContinueGoogle => 'Continue with Google';

  @override
  String get authContinueApple => 'Continue with Apple';

  @override
  String get authSignInsPaused => 'New sign-ins are temporarily paused. Please check back shortly.';

  @override
  String get authEmail => 'Email';

  @override
  String get authEmailHint => 'you@example.com';

  @override
  String get authPassword => 'Password';

  @override
  String get authForgotPassword => 'Forgot Password?';

  @override
  String get authSignUp => 'Create Account';

  @override
  String get authToggleToSignUp => 'New here? Create an account';

  @override
  String get authToggleToSignIn => 'Already have an account? Sign in';

  @override
  String get authOr => 'or';

  @override
  String get authGuest => 'Continue as guest';

  @override
  String get authDemo => 'Try the demo';

  @override
  String get authErrorInvalid => 'Invalid email or password.';

  @override
  String get authSuperadminLogin => 'Superadmin login';

  @override
  String get loginEdition => 'Paradise Edition · 2026';

  @override
  String get loginTagline => 'Split costs effortlessly with travel companions anywhere on earth.';

  @override
  String get loginChipOffline => '100% Offline-First';

  @override
  String get loginChipSplits => 'Smart Splits';

  @override
  String get loginChipSync => 'Instant Sync';

  @override
  String get loginPassenger => 'Passenger';

  @override
  String get loginStatus => 'Status';

  @override
  String get loginPassengerYou => 'You';

  @override
  String get loginNotSignedIn => 'Not signed in';

  @override
  String get loginBoardGoogle => 'Board with Google';

  @override
  String get loginBoardApple => 'Board with Apple';

  @override
  String get loginGateCode => 'Gate code';

  @override
  String get loginSixDigits => '6 digits';

  @override
  String get loginJoin => 'Join';

  @override
  String get loginStaff => 'Staff';

  @override
  String get adminTitle => 'Superadmin';

  @override
  String get adminSubtitle =>
      'Superadmin tools (flags, users, trips, analytics, audit, traveller preview) run in the web portal. You will be signed in automatically.';

  @override
  String get adminOpenOpsDeck => 'Open Ops Deck';

  @override
  String get adminSignOut => 'Sign out';

  @override
  String get authSuperadminHint => 'Admins only. Everyone else continues with Google.';

  @override
  String get authErrorNotSuperadmin => 'This account is not a superadmin. Please continue with Google.';

  @override
  String get authErrorBanned => 'This account has been suspended.';

  @override
  String get authErrorNetwork => 'Can\'t reach the server. Check your connection and try again.';

  @override
  String get authErrorGeneric => 'Sign-in failed. Please try again.';

  @override
  String get authErrorEmailRequired => 'Enter your email and password.';

  @override
  String get authLegal => 'By continuing you agree to our Terms of Service and Privacy Policy.';

  @override
  String get resetRequestSubtitle => 'Enter your account email and we\'ll send you a reset link.';

  @override
  String get resetSendLink => 'Send Reset Link';

  @override
  String get resetRequestTitle => 'Forgot your password?';

  @override
  String get resetCheckEmail => 'Check your email';

  @override
  String resetSentTo(String email) {
    return 'We sent a reset link to $email';
  }

  @override
  String get resetNewPasswordTitle => 'Choose a new password';

  @override
  String get resetNewPassword => 'New password';

  @override
  String get resetSavePassword => 'Save Password';

  @override
  String get resetPasswordTooShort => 'Use at least 8 characters.';

  @override
  String get resetPasswordUpdated => 'Password updated.';

  @override
  String get lockTitle => 'Trip Tracker is Locked';

  @override
  String get lockSubtitle => 'Authenticate with Face ID, Touch ID or your device passcode to continue.';

  @override
  String get lockUnlock => 'Unlock';

  @override
  String get lockFailed => 'Biometric verification failed. Tap to try again.';

  @override
  String get lockReason => 'Unlock Trip Tracker';

  @override
  String get onboardingWelcomeTitle => 'Welcome to Trip Tracker';

  @override
  String get onboardingWelcomeBody => 'Plan trips, track shared expenses, and settle up — all offline-first.';

  @override
  String get onboardingTripTitle => 'Create Your First Trip';

  @override
  String get onboardingTripBody => 'Add a destination, dates, and members. Everyone can log expenses in real time.';

  @override
  String get onboardingExpenseTitle => 'Log & Split Expenses';

  @override
  String get onboardingExpenseBody =>
      'Snap receipts, auto-suggest categories, and split bills equally or by exact amounts.';

  @override
  String get onboardingNext => 'Next';

  @override
  String get onboardingSkip => 'Skip';

  @override
  String get onboardingGetStarted => 'Get started';

  @override
  String get authTripCodeHint => 'Enter 6-digit trip code';

  @override
  String get tripsTitle => 'My Trips';

  @override
  String get tripsSearchHint => 'Search trips';

  @override
  String get tripsSortDate => 'Newest first';

  @override
  String get tripsSortName => 'Name (A–Z)';

  @override
  String get tripsViewOptions => 'View and sort';

  @override
  String get tripsNewTrip => 'New Trip';

  @override
  String get tripsJoinWithCode => 'Join with Code';

  @override
  String tripsArchivedSection(int count) {
    return 'Archived ($count)';
  }

  @override
  String get tripsNoMatches => 'No trips match your search.';

  @override
  String get tripsLoadError => 'Couldn\'t load your trips.';

  @override
  String tripStartsIn(int days) {
    return 'Starts in $days days';
  }

  @override
  String get tripStartsTomorrow => 'Starts tomorrow';

  @override
  String tripDayOf(int day, int total) {
    return 'Day $day of $total';
  }

  @override
  String get tripEnded => 'Ended';

  @override
  String get tripBadgeArchived => 'Archived';

  @override
  String get tripBadgeClosed => 'Closed';

  @override
  String get tripBadgeFrozen => 'Frozen';

  @override
  String tripTravelers(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count travelers', one: '1 traveler');
    return '$_temp0';
  }

  @override
  String tripExpenseCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count expenses',
      one: '1 expense',
      zero: 'No expenses',
    );
    return '$_temp0';
  }

  @override
  String get tripsJourneys => 'Departures';

  @override
  String tripsHeaderCount(int total, int active) {
    String _temp0 = intl.Intl.pluralLogic(total, locale: localeName, other: '$total trips', one: '1 trip');
    return '$_temp0 · $active active';
  }

  @override
  String get tripsJoinShort => 'Join';

  @override
  String get tripsSearch => 'Search trips';

  @override
  String tripDaysCount(int n) {
    return '$n Days';
  }

  @override
  String tripSpentLabel(String amount) {
    return '$amount spent';
  }

  @override
  String get tripsViewCards => 'Card view';

  @override
  String get tripsViewList => 'List view';

  @override
  String get tripsStackSkip => 'Skip';

  @override
  String get tripsStackOpen => 'Open';

  @override
  String tripsStackPosition(int n, int total) {
    return '$n of $total';
  }

  @override
  String get tripArchive => 'Archive';

  @override
  String get tripUnarchive => 'Unarchive';

  @override
  String get tripArchived => 'Trip archived';

  @override
  String get tripUnarchived => 'Trip restored';

  @override
  String get tripDelete => 'Delete trip';

  @override
  String get tripDeleteTitle => 'Delete this trip?';

  @override
  String tripDeleteBody(String name) {
    return 'This permanently deletes $name for everyone, including all expenses and chat.';
  }

  @override
  String get tripDeleted => 'Trip deleted';

  @override
  String syncPending(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Syncing $count changes',
      one: 'Syncing 1 change',
    );
    return '$_temp0';
  }

  @override
  String get syncIssue => 'Sync issue: tap to review';

  @override
  String get syncSheetTitle => 'Sync queue';

  @override
  String get syncRetry => 'Retry';

  @override
  String get syncDiscard => 'Discard';

  @override
  String get discardChangesTitle => 'Discard changes?';

  @override
  String get discardChangesBody => 'What you typed here has not been saved.';

  @override
  String get discardKeepEditing => 'Keep editing';

  @override
  String get createTripTitle => 'Create Trip';

  @override
  String get createTripSectionWhere => 'Where';

  @override
  String get createTripSectionWhen => 'When';

  @override
  String get createTripSectionMoney => 'Money';

  @override
  String get fieldTripName => 'Trip name';

  @override
  String get fieldTripNameHint => 'Goa weekend';

  @override
  String get fieldDestination => 'Destination';

  @override
  String get fieldDates => 'Dates';

  @override
  String get fieldCurrency => 'Currency';

  @override
  String get createTripNameRequired => 'Give your trip a name.';

  @override
  String get createTripDatesRequired => 'Pick the trip dates.';

  @override
  String get createTripCreating => 'Creating…';

  @override
  String get backAgainToExit => 'Press back again to exit';

  @override
  String get tripSettingsComingSoon => 'Trip settings arrive in a later update.';

  @override
  String joinInvitedTitle(String trip) {
    return 'You\'re invited to \"$trip\"';
  }

  @override
  String joinAlreadyOnTrip(String names) {
    return '$names is already on this trip.';
  }

  @override
  String joinAlreadyOnTripPlural(String names) {
    return '$names are already on this trip.';
  }

  @override
  String get joinSignInPrompt => 'Sign in to join this trip.';

  @override
  String get joinGuestsCantJoin => 'Guest mode can\'t join shared trips. Sign in to continue.';

  @override
  String get joinGuestCta => 'Join with just your name';

  @override
  String get joinGuestNameTitle => 'What should we call you?';

  @override
  String get joinGuestNameHint => 'Your name';

  @override
  String get joinGuestNameHelp => 'No account needed. Sign in later to keep this trip on any phone.';

  @override
  String get joinCheckingInvite => 'Checking your invite…';

  @override
  String get joinJoiningTrip => 'Joining the trip…';

  @override
  String get joinMoreSignIn => 'More sign-in options';

  @override
  String joinPickTitle(String trip) {
    return 'Join \"$trip\"';
  }

  @override
  String get joinPickSubtitle => 'Which traveler are you?';

  @override
  String joinImMember(String name) {
    return 'I\'m $name';
  }

  @override
  String get joinClaimedByOther => 'That member was just claimed by someone else. Pick another.';

  @override
  String joinAlreadyInTitle(String trip) {
    return 'You\'re already in \"$trip\"';
  }

  @override
  String get joinYoureAdmin => 'You\'re the admin of this trip.';

  @override
  String get joinAlreadyClaimed => 'You\'ve already claimed your spot on this trip.';

  @override
  String get joinOpenTrip => 'Open trip';

  @override
  String get joinEveryoneTitle => 'Everyone\'s already joined';

  @override
  String joinEveryoneBody(String trip) {
    return 'All members of \"$trip\" have already claimed their spot. Ask the trip admin if you think this is a mistake.';
  }

  @override
  String get joinInvalidTitle => 'Invite not found';

  @override
  String get joinInvalidBody =>
      'This invite code doesn\'t match any trip. Double-check the link, or ask the trip admin to resend it.';

  @override
  String get joinGoToTrips => 'Go to my trips';

  @override
  String get joinBackToSignIn => 'Back to sign in';

  @override
  String get joinErrorTitle => 'Couldn\'t load this invite';

  @override
  String joinTooManyAttempts(String time) {
    return 'Too many attempts. Try again in $time.';
  }

  @override
  String get joinEnterCodeTitle => 'Join with a trip code';

  @override
  String get joinEnterCodeAction => 'Join';

  @override
  String get joinCodeInvalid => 'Enter the 6-character code from your invite.';

  @override
  String get shareEyebrow => 'Trip Tracker · Trip summary';

  @override
  String get shareTravelers => 'Travelers';

  @override
  String get shareExpenses => 'Expenses';

  @override
  String get shareTotalSpend => 'Total spend';

  @override
  String get shareEndedTitle => 'This link has ended';

  @override
  String get shareEndedBody => 'It was turned off or has expired. Ask the trip organizer for a fresh link.';

  @override
  String get shareLoadError => 'Couldn\'t load this trip summary.';

  @override
  String get inviteSheetTitle => 'Invite travelers';

  @override
  String get inviteJoinCode => 'Join code';

  @override
  String get inviteCopyCode => 'Copy code';

  @override
  String get inviteCopyLink => 'Copy link';

  @override
  String get inviteShare => 'Share invite';

  @override
  String get inviteCodePending => 'Your join code appears after this trip finishes syncing.';

  @override
  String get inviteCopied => 'Copied';

  @override
  String inviteShareText(String trip, String link, String code) {
    return 'Join my trip \"$trip\" on Trip Tracker: $link (code $code)';
  }

  @override
  String get viewOnlyTitle => 'View-only link';

  @override
  String get viewOnlyBody =>
      'Anyone with this link can see a read-only summary. It expires after 30 days and you can turn it off any time.';

  @override
  String get viewOnlyCreate => 'Create view-only link';

  @override
  String get viewOnlyRevoke => 'Turn off link';

  @override
  String viewOnlyActiveUntil(String date) {
    return 'Active until $date';
  }

  @override
  String get viewOnlyOffline => 'Connect to the internet to change the view-only link.';

  @override
  String get viewOnlyOwnerOnly => 'Only the trip owner or an admin can manage this link.';

  @override
  String viewOnlyShareText(String trip, String link) {
    return 'Trip summary for \"$trip\": $link';
  }

  @override
  String get expAdd => 'Add expense';

  @override
  String get expQuickAddHint => 'Type a sentence or speak, we fill in the rest';

  @override
  String get expFullForm => 'Full form';

  @override
  String get expFullFormHint => 'Choose the payer, split and category yourself';

  @override
  String get expSearchHint => 'Search expenses';

  @override
  String get expFilters => 'Filters';

  @override
  String get expClearFilters => 'Clear filters';

  @override
  String get expNone => 'No expenses yet';

  @override
  String get expNoneBody => 'Add the first expense to start splitting costs.';

  @override
  String get expNoMatches => 'No expenses match these filters.';

  @override
  String get expLoadMore => 'Load more';

  @override
  String get expTotalSpent => 'Total spent';

  @override
  String get expPerPerson => 'Per person';

  @override
  String get expTopCategory => 'Top category';

  @override
  String get expSettlements => 'Settlements';

  @override
  String get expExpandAll => 'Expand all days';

  @override
  String get expCollapseAll => 'Collapse all days';

  @override
  String get expRecycleBin => 'Recycle bin';

  @override
  String get expCompactView => 'Compact rows';

  @override
  String get expAll => 'All';

  @override
  String get expPaidByMe => 'Paid by me';

  @override
  String get expInvolvesMe => 'Involves me';

  @override
  String expDayTotal(String amount) {
    return '$amount';
  }

  @override
  String expDaySemantics(String date, int count, String amount) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count expenses', one: '1 expense');
    return '$date, $_temp0, total $amount';
  }

  @override
  String get filterTraveler => 'Traveler';

  @override
  String get filterCategory => 'Category';

  @override
  String get filterFrom => 'From';

  @override
  String get filterTo => 'To';

  @override
  String get filterMin => 'Min amount';

  @override
  String get filterMax => 'Max amount';

  @override
  String get filterApply => 'Apply';

  @override
  String get filterAny => 'Any';

  @override
  String get filterShow => 'Show';

  @override
  String filterResults(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Show $count expenses',
      one: 'Show 1 expense',
    );
    return '$_temp0';
  }

  @override
  String rowYourShare(String amount) {
    return 'your share $amount';
  }

  @override
  String rowPayers(int count) {
    return '$count payers';
  }

  @override
  String rowPaidBy(String name) {
    return 'Paid by $name';
  }

  @override
  String get expAllExpenses => 'All Expenses';

  @override
  String expDayN(int n) {
    return 'DAY $n';
  }

  @override
  String rowSplitWith(int count) {
    return 'Split with $count';
  }

  @override
  String rowGetBack(String amount) {
    return 'you get back $amount';
  }

  @override
  String get rowRemovedMember => 'Removed member';

  @override
  String get rowReceipt => 'Receipt attached';

  @override
  String get rowRefund => 'Refund';

  @override
  String get rowRefunded => 'Refunded';

  @override
  String rowRefundTo(String name) {
    return 'Back to $name';
  }

  @override
  String get rowDisputed => 'Disputed';

  @override
  String get rowPendingApproval => 'Pending approval';

  @override
  String get rowPendingApprovalTip => 'Pending approval — excluded from balances until a second member approves it';

  @override
  String get rowSyncPending => 'Pending sync';

  @override
  String get horizonQueued => 'Queued';

  @override
  String get horizonTripMissingTitle => 'We can\'t find this trip';

  @override
  String get horizonTripMissingBody =>
      'It may have been deleted, or you were removed from it. Ask a friend for a fresh code.';

  @override
  String get horizonTripMissingHome => 'Back to my trips';

  @override
  String get horizonUndo => 'Undo';

  @override
  String horizonConflictTitle(String title) {
    return 'Two versions of \"$title\"';
  }

  @override
  String get rowSyncFailed => 'Sync failed. Tap to retry.';

  @override
  String get rowConflict => 'Sync conflict';

  @override
  String get rowEdit => 'Edit';

  @override
  String get rowDelete => 'Delete';

  @override
  String rowSwitchCurrency(String base, String foreign) {
    return 'Switch between $base and $foreign';
  }

  @override
  String get expDeleted => 'Expense deleted';

  @override
  String expDayCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count expenses', one: '1 expense');
    return '$_temp0';
  }

  @override
  String expDayCountRefund(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count refunds', one: '1 refund');
    return '$_temp0';
  }

  @override
  String get expRestored => 'Expense restored';

  @override
  String get detailPaidBy => 'Paid by';

  @override
  String get detailSplit => 'Split between';

  @override
  String get detailDate => 'Date';

  @override
  String get detailCategory => 'Category';

  @override
  String get detailNote => 'Note';

  @override
  String get detailFlag => 'Flag as disputed';

  @override
  String get detailResolve => 'Resolve dispute';

  @override
  String get detailApprove => 'Approve';

  @override
  String get detailConfirm => 'Confirm payment received';

  @override
  String get detailDisputeTitle => 'Flag this expense';

  @override
  String get detailDisputeHint => 'What looks wrong? (optional)';

  @override
  String get detailDisputeSend => 'Flag';

  @override
  String detailDisputedBy(String note) {
    return 'Flagged: $note';
  }

  @override
  String get detailDisputedNoNote => 'Flagged as disputed';

  @override
  String get detailConfirmed => 'Payment confirmed';

  @override
  String get detailOfflineAction => 'You\'re offline. Connect to the internet to do this.';

  @override
  String detailActionFailed(String reason) {
    return 'Couldn\'t complete that: $reason';
  }

  @override
  String get detailShares => 'Who owes what';

  @override
  String get binTitle => 'Recycle bin';

  @override
  String get binBody => 'Deleted expenses stay here for 24 hours.';

  @override
  String get binEmpty => 'The recycle bin is empty';

  @override
  String get binRestore => 'Restore';

  @override
  String get binDeleteForever => 'Delete forever';

  @override
  String get binEmptyAll => 'Empty recycle bin';

  @override
  String binEmptyConfirm(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Permanently delete $count expenses?',
      one: 'Permanently delete 1 expense?',
    );
    return '$_temp0';
  }

  @override
  String binDeleteConfirm(String title) {
    return 'Delete \"$title\" forever? This can\'t be undone.';
  }

  @override
  String get chipOwe => 'You owe · settle up';

  @override
  String get chipOwed => 'You\'re owed · see who';

  @override
  String chipInvites(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count invites pending',
      one: '1 invite pending',
    );
    return '$_temp0';
  }

  @override
  String chipDisputes(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count disputes', one: '1 dispute');
    return '$_temp0';
  }

  @override
  String get chipCloseout => 'Close out trip';

  @override
  String get expFormComingSoon => 'The expense form is the next piece of Phase 7.';

  @override
  String get formTitleAdd => 'Add expense';

  @override
  String get formTitleEdit => 'Edit expense';

  @override
  String get formSave => 'Save';

  @override
  String get formSaveAndAdd => 'Save and add another';

  @override
  String get formAddFirst => 'First add an expense.';

  @override
  String get formSavedAddNext => 'Saved. Add the next one.';

  @override
  String get formSaving => 'Saving…';

  @override
  String get formAmount => 'Amount';

  @override
  String get formAmountHint => '0.00 or 12*3+4';

  @override
  String formAmountEquals(String value) {
    return '= $value';
  }

  @override
  String get formWhat => 'What was it for?';

  @override
  String get formWhatHint => 'Dinner, taxi…';

  @override
  String get formCategory => 'Category';

  @override
  String formAutoCategory(String name) {
    return 'Auto-picked: $name';
  }

  @override
  String get formDate => 'Date';

  @override
  String get formToday => 'Today';

  @override
  String get formPaidBy => 'Paid by';

  @override
  String get formMultiplePayers => 'Multiple payers';

  @override
  String get formOnePayer => 'One payer';

  @override
  String formAllocated(String paid, String total) {
    return 'Allocated $paid of $total';
  }

  @override
  String get formSplitBetween => 'Split between';

  @override
  String get formEveryone => 'Everyone';

  @override
  String get formOnlyPayer => 'Only payer';

  @override
  String get formExcludePayer => 'Everyone but payer';

  @override
  String get formPayerHalf => 'Payer 50%';

  @override
  String get formModeEqual => 'Equal';

  @override
  String get formModeShares => 'Shares';

  @override
  String get formModeExact => 'Exact';

  @override
  String get formModePercent => 'Percent';

  @override
  String get formModeItemized => 'Itemized';

  @override
  String get formShareHint => 'e.g. 2';

  @override
  String get formPercentHint => '%';

  @override
  String get formExactHint => 'Amount';

  @override
  String formSumStatus(String sum, String target) {
    return '$sum of $target';
  }

  @override
  String get formSharesWeights => 'Relative shares: 2 pays double 1';

  @override
  String get formWhoOwes => 'Who owes what';

  @override
  String get formExplain => 'Explain';

  @override
  String get formExplainTitle => 'How each share is worked out';

  @override
  String get formExplainRounding =>
      'Cents that don\'t divide evenly go to whoever has the largest remainder; ties go to the payer first.';

  @override
  String get formReceipt => 'Receipt';

  @override
  String get formReceiptCamera => 'Take photo';

  @override
  String get formReceiptGallery => 'Choose photo';

  @override
  String get formReceiptRemove => 'Remove photo';

  @override
  String get formReceiptAttached => 'Photo attached';

  @override
  String get formMoreDetails => 'More details';

  @override
  String get formMoreSplitOptions => 'More split options';

  @override
  String rowSettleFromSpend(String amount) {
    return 'Settle $amount';
  }

  @override
  String get formDraftRestored => 'Restored your unsent draft';

  @override
  String get formDiscardDraft => 'Discard draft';

  @override
  String get formSameAsLast => 'Same as last time';

  @override
  String get formQuickFill => 'Quick fill';

  @override
  String get formQuickFillHint => 'Coffee 4.50 Alice yesterday';

  @override
  String get formQuickFillApply => 'Fill';

  @override
  String get formQuickFillFailed => 'Couldn\'t understand that.';

  @override
  String get formDuplicateTitle => 'Possible duplicate';

  @override
  String get formDuplicateDetails => 'Details';

  @override
  String get formDuplicateIgnore => 'Not a duplicate';

  @override
  String get formCurrency => 'Currency';

  @override
  String formConverted(String amount, String rate) {
    return '≈ $amount at $rate';
  }

  @override
  String get formFxSet => 'Set rate';

  @override
  String formFxTitle(String code, String base) {
    return '$code → $base rate';
  }

  @override
  String formFxLabel(String code, String base) {
    return 'Your rate (1 $code = ? $base)';
  }

  @override
  String get formFxDefault => 'Use default rate';

  @override
  String formFxCurrent(String rate) {
    return 'Current rate: $rate';
  }

  @override
  String get formAddItem => 'Add item';

  @override
  String get formItemName => 'Item';

  @override
  String get formItemAmount => 'Amount';

  @override
  String get formItemSharedBy => 'Shared by';

  @override
  String get formTax => 'Tax';

  @override
  String get formTip => 'Tip';

  @override
  String get formDiscount => 'Discount';

  @override
  String formUseTotal(String total) {
    return 'Use $total as the amount';
  }

  @override
  String get formNoMembers => 'This trip has no active travelers to split with.';

  @override
  String get ledBalances => 'Balances';

  @override
  String get ledAllSettled => 'All settled up';

  @override
  String get ledAllSettledHint => 'Nobody owes anything.';

  @override
  String ledOwed(String amount) {
    return 'is owed $amount';
  }

  @override
  String ledOwes(String amount) {
    return 'owes $amount';
  }

  @override
  String get ledEven => 'settled';

  @override
  String get ledWhoPays => 'Who pays whom';

  @override
  String get ledSettle => 'Settle';

  @override
  String ledSettleAll(int count, String amount) {
    return 'Settle all I owe · $count payments · $amount';
  }

  @override
  String ledSettleAllTitle(int count) {
    return 'Mark $count payments as paid?';
  }

  @override
  String ledSettleAllBody(String amount) {
    return 'This records $amount of payments you owe as paid. It does not send any money.';
  }

  @override
  String get ledSettleAllConfirm => 'Mark as paid';

  @override
  String ledSettleAllDone(int count) {
    return '$count payments recorded';
  }

  @override
  String get ledShareSummary => 'Share summary';

  @override
  String get ledDayByDay => 'Day by day';

  @override
  String get ledBudgetPrompt => 'Trip budget';

  @override
  String get ledBudgetSet => 'Set a trip budget';

  @override
  String ledBudgetOf(String spent, String budget) {
    return '$spent of $budget';
  }

  @override
  String ledBudgetLeft(String amount) {
    return '$amount left';
  }

  @override
  String ledBudgetOver(String amount) {
    return '$amount over budget';
  }

  @override
  String get ledBudgetLocal => 'Kept on this device only';

  @override
  String tripMoneyOwed(String amount) {
    return 'You\'re owed $amount';
  }

  @override
  String tripMoneyOwe(String amount) {
    return 'You owe $amount';
  }

  @override
  String get tripMoneySettled => 'Settled up';

  @override
  String get tripSectionNow => 'Happening now';

  @override
  String get tripSectionUpcoming => 'Upcoming';

  @override
  String get tripSectionPast => 'Past';

  @override
  String get tripsFilterActive => 'Active';

  @override
  String get tripsSyncing => 'Syncing your trips…';

  @override
  String get tripLiveNow => 'LIVE NOW';

  @override
  String tripLiveNowDay(int day, int total) {
    return 'LIVE NOW · DAY $day OF $total';
  }

  @override
  String get balYouAreOwed => 'you are owed';

  @override
  String get balYouOwe => 'you owe';

  @override
  String get hintSwipeTrip => 'Tip: press and hold a trip for more. In the list, swipe a row to archive it.';

  @override
  String get hintTapGroup => 'Tip: tap a group to see its members or edit it.';

  @override
  String settleNudgeText(String name, String amount, String trip) {
    return 'You still owe $name $amount on $trip';
  }

  @override
  String get settleNudgeAction => 'Settle up';

  @override
  String get settleNudgeDismiss => 'Hide for 3 days';

  @override
  String ledNextPay(String name, String amount) {
    return 'Pay $name $amount';
  }

  @override
  String ledNextOwedOne(String name, String amount) {
    return '$name still owes you $amount';
  }

  @override
  String ledNextOwedMany(int count, String amount) {
    return '$count people still owe you $amount';
  }

  @override
  String get ledViewGroups => 'Group view';

  @override
  String get ledViewPeople => 'Person view';

  @override
  String get planTitle => 'Plan and suggestions';

  @override
  String planDaily(String amount, int days) {
    String _temp0 = intl.Intl.pluralLogic(days, locale: localeName, other: '$days days', one: '1 day');
    return '$amount a day left for $_temp0';
  }

  @override
  String planPace(String amount) {
    return 'On pace for $amount';
  }

  @override
  String get ledBudgetAction => 'Set budget';

  @override
  String get sugSetBudget => 'Set a budget to see whether you are on track.';

  @override
  String sugOverBudget(String amount) {
    return '$amount over budget.';
  }

  @override
  String sugOverPace(String amount) {
    return 'On pace to finish $amount over budget.';
  }

  @override
  String sugNearBudget(int percent) {
    return '$percent% of the budget is used.';
  }

  @override
  String sugOpenPayments(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count payments are still open.',
      one: '1 payment is still open.',
    );
    return '$_temp0';
  }

  @override
  String sugPayerHeavy(String name, int percent) {
    return '$name paid $percent% of everything. Settling up evens it out.';
  }

  @override
  String sugTopCategory(String name, int percent) {
    return '$name is $percent% of spend.';
  }

  @override
  String sugBiggestDay(String date, String amount) {
    return 'Biggest day: $date, $amount.';
  }

  @override
  String tripsOverviewOwed(String amount, int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count trips', one: '1 trip');
    return 'You\'re owed $amount across $_temp0';
  }

  @override
  String tripsOverviewOwe(String amount, int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count trips', one: '1 trip');
    return 'You owe $amount across $_temp0';
  }

  @override
  String tripsOverviewEven(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count trips', one: '1 trip');
    return 'All settled across $_temp0';
  }

  @override
  String tripsOverviewMulti(int count) {
    return 'Balances in $count currencies. Tap to see them.';
  }

  @override
  String get tripsLayoutGrid => 'Photo tiles';

  @override
  String get tripsLayoutList => 'Compact list';

  @override
  String get syncLineSaved => 'All synced';

  @override
  String syncLineSyncing(int count) {
    return 'Syncing $count';
  }

  @override
  String get syncLineOffline => 'Offline · all saved';

  @override
  String syncLineOfflineWaiting(int count) {
    return 'Saved on this phone · $count to sync';
  }

  @override
  String syncLineIssue(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count need attention',
      one: '1 needs attention',
    );
    return '$_temp0';
  }

  @override
  String get syncNow => 'Sync now';

  @override
  String get todayTitle => 'Today';

  @override
  String get todaySpent => 'Spent today';

  @override
  String get todayNext => 'Next up';

  @override
  String get closeoutPromptTitle => 'This trip is over. Wrap it up:';

  @override
  String get closeoutStepSettled => 'Everything is settled';

  @override
  String closeoutStepSettle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count payments left to settle',
      one: '1 payment left to settle',
    );
    return '$_temp0';
  }

  @override
  String get closeoutClose => 'Close trip';

  @override
  String searchHitsTitle(int count) {
    return 'Found inside trips · $count';
  }

  @override
  String get notifToday => 'Today';

  @override
  String get notifYesterday => 'Yesterday';

  @override
  String get notifEarlier => 'Earlier';

  @override
  String get notifConfirm => 'Confirm';

  @override
  String get notifConfirmed => 'Settlement confirmed';

  @override
  String get notifConfirmFailed => 'Could not confirm. Check your connection and try again.';

  @override
  String lastSynced(String when) {
    return 'Updated $when';
  }

  @override
  String get tripPin => 'Pin to top';

  @override
  String get tripUnpin => 'Unpin';

  @override
  String get tripSectionPinned => 'Pinned';

  @override
  String get receiptsTitle => 'Receipts';

  @override
  String get receiptsEmptyTitle => 'No receipts yet';

  @override
  String get receiptsEmptyHint => 'Photos you attach to expenses show up here.';

  @override
  String get receiptsOpenExpense => 'Open expense';

  @override
  String get tourTilesTitle => 'Your trips at a glance';

  @override
  String get tourTilesBody =>
      'Each tile shows the place, when it is, and whether you are owed or owe. The trip happening now sits on top.';

  @override
  String get tourHoldTitle => 'Press and hold for more';

  @override
  String get tourHoldBody =>
      'Hold a trip to pin it, archive it or delete it. In the list view you can also swipe a row.';

  @override
  String get tourSummaryTitle => 'Inside a trip';

  @override
  String get tourSummaryBody =>
      'The Summary shows who pays whom. Tap Settle when you pay someone, and the numbers roll to the new balance.';

  @override
  String get tourSkip => 'Skip';

  @override
  String get tourNext => 'Next';

  @override
  String get tourDone => 'Got it';

  @override
  String get trySampleTrip => 'Try a sample trip';

  @override
  String get keypadTitle => 'Amount keypad';

  @override
  String get keypadDone => 'Done';

  @override
  String get numbersTabCategories => 'Categories';

  @override
  String get numbersTabPeople => 'People';

  @override
  String get numbersTabDays => 'Days';

  @override
  String get numbersTabDetails => 'Details';

  @override
  String numbersShowAll(int count) {
    return 'Show all $count';
  }

  @override
  String get numbersShowLess => 'Show less';

  @override
  String get celebrateTitle => 'Everyone is square';

  @override
  String get celebrateBody => 'All payments on this trip are settled.';

  @override
  String settleRound(String amount) {
    return 'Pay a round amount: $amount';
  }

  @override
  String get historyAdded => 'Added';

  @override
  String historyAddedBy(String name, String when) {
    return 'by $name, $when';
  }

  @override
  String get historyEdited => 'Edited';

  @override
  String get pendingDotLabel => 'Changes waiting to sync';

  @override
  String get templateTitle => 'Start from a template (optional)';

  @override
  String get templateWeekend => 'Weekend';

  @override
  String get templateRoadTrip => 'Road trip';

  @override
  String get templateGroupStay => 'Group stay';

  @override
  String get inviteCardShare => 'Share invite picture';

  @override
  String get inviteCardScan => 'Scan the code or enter it in Trip Tracker to join';

  @override
  String get tripSwitchTitle => 'Switch trip';

  @override
  String get coachNotesTitle => 'No notes yet';

  @override
  String get coachNotesBody => 'Keep tickets, hotel details and ideas here. Everyone on the trip can read them.';

  @override
  String get coachChecklistTitle => 'Your packing list starts here';

  @override
  String get coachChecklistBody => 'Add what to bring or book, and tick things off together. Tap Add item to begin.';

  @override
  String get coachMembersTitle => 'Bring your travel crew';

  @override
  String get coachMembersBody => 'Invite the people you are travelling with so every expense can be split between you.';

  @override
  String get coachMembersCta => 'Invite travelers';

  @override
  String get memEmptyPlain => 'No one is on this trip yet.';

  @override
  String get chatSayHi => 'Say hi';

  @override
  String get chatSayHiMessage => 'Hi everyone! 👋';

  @override
  String get expNoMatchesHint => 'Try removing a filter or searching for something else.';

  @override
  String get expJumpToday => 'Jump to today';

  @override
  String get tripMoreMenu => 'More';

  @override
  String get tripRouteMap => 'Route map';

  @override
  String get tripSettingsMenu => 'Trip settings';

  @override
  String get tripAppSettings => 'App settings';

  @override
  String get formPersonalTitle => 'Just for me';

  @override
  String get formPersonalSub => 'Not shared. Left out of trip totals and who pays whom.';

  @override
  String get detailCountTitle => 'Count in trip totals';

  @override
  String get detailCountSub => 'Off keeps it out of totals, charts and who pays whom.';

  @override
  String get rowPersonal => 'Personal';

  @override
  String get expPersonalChip => 'Personal';

  @override
  String get swipeMakePersonal => 'Personal';

  @override
  String get swipeCountAgain => 'Count it';

  @override
  String get expMarkedPersonal => 'Marked personal. It no longer counts in trip totals.';

  @override
  String get expCountedAgain => 'Counted in trip totals again.';

  @override
  String get filterSave => 'Save filter';

  @override
  String get filterSavePrompt => 'Name this filter';

  @override
  String get filterSavedRemove => 'Remove saved filter';

  @override
  String get filterSavedTip => 'Hold a saved filter to remove it';

  @override
  String get balanceBarsTitle => 'Who is up, who is down';

  @override
  String balanceBarOwed(String name, String amount) {
    return '$name is owed $amount';
  }

  @override
  String balanceBarOwes(String name, String amount) {
    return '$name owes $amount';
  }

  @override
  String get ledYouPay => 'You pay';

  @override
  String get ledPaysYou => 'Pays you';

  @override
  String get ledSimplify => 'Simplify debts';

  @override
  String get ledSimplifyHint => 'Fewer, larger payments instead of one per expense.';

  @override
  String get ledSettleTitle => 'Confirm settlement';

  @override
  String get ledSettlePartialTitle => 'Confirm partial settlement';

  @override
  String get ledSettleBody => 'Record this payment as settled?';

  @override
  String get ledSettlePartialBody => 'Record part of this payment? The rest stays pending.';

  @override
  String get ledAmount => 'Amount';

  @override
  String get ledDate => 'Date';

  @override
  String get ledNote => 'Note (optional)';

  @override
  String get ledMarkSettled => 'Mark settled';

  @override
  String get ledMarkPartial => 'Mark partial settlement';

  @override
  String ledRemaining(String amount) {
    return 'Remaining $amount';
  }

  @override
  String get ledAmountInvalid => 'Enter an amount greater than 0.';

  @override
  String get ledHistory => 'Settlement history';

  @override
  String get ledNoHistory => 'No payments recorded yet.';

  @override
  String get ledConfirmed => 'Confirmed';

  @override
  String get ledAwaiting => 'Awaiting confirmation';

  @override
  String get ledSettledToast => 'Settlement recorded';

  @override
  String ledTransfer(String from, String to) {
    return '$from pays $to';
  }

  @override
  String get ledYou => 'You';

  @override
  String get ledAcrossTrips => 'Across your trips';

  @override
  String ledAcrossLine(String currency, String amount) {
    return '$currency: $amount';
  }

  @override
  String get detailReceipt => 'Receipt';

  @override
  String get conflictTitle => 'Sync conflict';

  @override
  String get conflictBody =>
      'This expense was changed on another device while you also edited it here. Keep mine sends your edit and replaces theirs. Keep theirs drops your edit.';

  @override
  String conflictSplitValue(String mode, int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count people', one: '1 person');
    return '$mode, $_temp0';
  }

  @override
  String get conflictKeepMine => 'Keep mine';

  @override
  String get conflictKeepTheirs => 'Keep theirs';

  @override
  String get conflictLocal => 'On this phone';

  @override
  String get conflictServer => 'On the server';

  @override
  String get conflictEmpty => 'No conflicts to resolve.';

  @override
  String get conflictFieldAmount => 'Amount';

  @override
  String get conflictFieldDate => 'Date';

  @override
  String get conflictFieldTitle => 'Title';

  @override
  String get conflictFieldCategory => 'Category';

  @override
  String get conflictFieldPaidBy => 'Paid by';

  @override
  String get conflictFieldSplit => 'Split';

  @override
  String conflictSameFields(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count other fields are the same',
      one: '1 other field is the same',
    );
    return '$_temp0';
  }

  @override
  String get upiPay => 'Pay with UPI';

  @override
  String get upiHint => 'Payee UPI id';

  @override
  String get upiInvalid => 'Enter a UPI id like name@bank.';

  @override
  String get upiCopied => 'UPI id copied';

  @override
  String get upiUnavailable => 'No UPI app opened. The id is copied.';

  @override
  String get shareCard => 'Share card';

  @override
  String closeoutTitle(String name) {
    return 'Close out $name';
  }

  @override
  String get closeoutSettled => 'Everyone is settled. Lock the trip so nobody adds more expenses.';

  @override
  String closeoutOutstanding(String amount, int count) {
    return '$amount still outstanding across $count transfers.';
  }

  @override
  String get closeoutReview => 'Review and settle';

  @override
  String get closeoutLock => 'Lock trip';

  @override
  String get closeoutLockAnyway => 'Lock anyway';

  @override
  String get closeoutNotNow => 'Not now';

  @override
  String get closeoutLocked => 'Trip locked';

  @override
  String get closeoutPulse => 'Would you use Trip Tracker for the next trip with this group?';

  @override
  String get closeoutYes => 'Yes';

  @override
  String get closeoutNo => 'Not this group';

  @override
  String get catTitle => 'Categories';

  @override
  String get catAdd => 'Add category';

  @override
  String get catName => 'Name';

  @override
  String get expCategories => 'Categories';

  @override
  String get expTools => 'Export and import';

  @override
  String get expOtherTrips => 'Other trips';

  @override
  String get toolsTitle => 'Export and import';

  @override
  String get toolsExportCsv => 'Export CSV';

  @override
  String get toolsExportJson => 'Export backup';

  @override
  String get toolsImportJson => 'Import backup';

  @override
  String get toolsSplitwise => 'Import Splitwise CSV';

  @override
  String get toolsQuickAdd => 'Quick add';

  @override
  String get quickAddHint => 'e.g. lunch 240';

  @override
  String get quickAddEmpty => 'Type an amount to add.';

  @override
  String get quickAddConfirm => 'Add expense';

  @override
  String get horizonQuickLabel => 'Type it like a message';

  @override
  String get horizonQuickHint => 'lunch 2400 asha paid';

  @override
  String get horizonChangeSplit => 'Change split';

  @override
  String get horizonScanBill => 'Scan bill';

  @override
  String horizonAddTo(String trip) {
    return 'Add to $trip';
  }

  @override
  String get quickAddFallback => 'Expense';

  @override
  String importDone(int count) {
    return 'Imported $count expenses';
  }

  @override
  String get importNone => 'Nothing to import.';

  @override
  String get memSearchHint => 'Search members';

  @override
  String get memAdd => 'Add person';

  @override
  String get memName => 'Name';

  @override
  String get memInvite => 'Invite';

  @override
  String get memArchived => 'Archived';

  @override
  String get memGroups => 'Groups';

  @override
  String get memAddGroup => 'Add group';

  @override
  String get memEditGroup => 'Edit group';

  @override
  String memGroupMembers(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count members', one: '1 member');
    return '$_temp0';
  }

  @override
  String get memGroupNeedTwo => 'Pick at least 2 members.';

  @override
  String get memGroupWillDissolve => 'A group needs at least 2 members. Saving with fewer dissolves it.';

  @override
  String memGroupDissolved(String name) {
    return '$name dissolved: a group can\'t have a single member.';
  }

  @override
  String get memRoleOrganizer => 'Organizer';

  @override
  String get memRoleContributor => 'Contributor';

  @override
  String get memRoleViewer => 'Viewer';

  @override
  String get memGmail => 'Gmail ID';

  @override
  String get memGmailHint => 'friend@gmail.com';

  @override
  String get memGmailRequired => 'Gmail ID is required';

  @override
  String get memGmailRestricted => 'Only @gmail.com addresses are supported right now';

  @override
  String get memGmailLinked => 'Linked with Google';

  @override
  String get memGmailPending => 'Pending sign-in';

  @override
  String get notesCheck => 'Checklist';

  @override
  String get notesNotes => 'Notes';

  @override
  String get notesChat => 'Chat';

  @override
  String get notesAddItem => 'Add item';

  @override
  String get notesAddNote => 'Add note';

  @override
  String get notesNoteTitle => 'Title';

  @override
  String get notesNoteBody => 'Note';

  @override
  String get notesQuickHint => 'Quick note, press done to save';

  @override
  String get notesEmptyNotes => 'No notes yet.';

  @override
  String get notesPacking => 'Suggest packing';

  @override
  String get notesPasses => 'Passes';

  @override
  String get notesAddPass => 'Add pass';

  @override
  String get ledGroupBalances => 'Group balances';

  @override
  String get ledBetweenGroups => 'Between groups';

  @override
  String get ledEveryone => 'Everyone\'s balance';

  @override
  String get notesItemEdit => 'Edit item';

  @override
  String get notesItemHint => 'What needs doing?';

  @override
  String get notesItemCategory => 'Category';

  @override
  String get notesItemAssign => 'Assign to';

  @override
  String get notesItemAnyone => 'Anyone';

  @override
  String get notesItemSave => 'Save';

  @override
  String get notesItemDelete => 'Delete';

  @override
  String get notesItemDeleted => 'Item deleted';

  @override
  String get notesItemMore => 'More actions';

  @override
  String get notesItemMoveUp => 'Move up';

  @override
  String get notesItemMoveDown => 'Move down';

  @override
  String get notesEmptyChecklist => 'Nothing on the list yet. Add the first item above.';

  @override
  String get notesNoItemsInCategory => 'No items in this category.';

  @override
  String get notesSortTime => 'Time';

  @override
  String get notesSortLeg => 'Leg';

  @override
  String get notesSortName => 'Name';

  @override
  String get notesPassTitle => 'Title';

  @override
  String get notesNoteDeleted => 'Note deleted';

  @override
  String get notesNotePin => 'Pin to top';

  @override
  String get notesNoteUnpin => 'Unpin';

  @override
  String notesNoteEdited(String when) {
    return 'Edited $when';
  }

  @override
  String get notesNoteMenu => 'Note options';

  @override
  String get notesEditPass => 'Edit pass';

  @override
  String get notesSavePass => 'Save pass';

  @override
  String get notesPassMenu => 'Pass options';

  @override
  String get notesPassWhen => 'Date and time';

  @override
  String get notesPassPickWhen => 'Set date and time';

  @override
  String get notesPassSeat => 'Seat or room';

  @override
  String get notesPassRef => 'Booking reference';

  @override
  String get notesPassPassenger => 'Passenger';

  @override
  String get notesPassDeleted => 'Pass deleted';

  @override
  String get notesPassDeleteTitle => 'Delete this pass?';

  @override
  String get notesPassDeleteBody => 'It is removed for everyone on the trip. You can undo right after.';

  @override
  String get notesPassKeep => 'Keep';

  @override
  String get notesPassFlight => 'Flight';

  @override
  String get notesPassTrain => 'Train';

  @override
  String get notesPassHotel => 'Hotel';

  @override
  String get notesPassFrom => 'From';

  @override
  String get notesPassTo => 'To';

  @override
  String get notesAllDone => 'All done';

  @override
  String notesLeft(int count) {
    return '$count left';
  }

  @override
  String notesProgress(int done, int total) {
    return '$done of $total';
  }

  @override
  String get chatHint => 'Message';

  @override
  String get chatEmpty => 'No messages yet.';

  @override
  String get chatPending => 'Pending';

  @override
  String get chatDeleted => 'Message deleted';

  @override
  String get chatEdit => 'Edit message';

  @override
  String get errorOfflineTitle => 'You\'re offline';

  @override
  String get errorOfflineMessage =>
      'This needs the internet the first time. It loads by itself when you\'re back online.';

  @override
  String get errorSignedOutTitle => 'You\'ve been signed out';

  @override
  String get errorSignedOutMessage => 'Sign in again to load this. Nothing saved on this phone is lost.';

  @override
  String get errorServerTitle => 'Couldn\'t load this';

  @override
  String get errorServerMessage =>
      'Our server didn\'t answer. Try again in a moment, or report it from Settings if it keeps happening.';

  @override
  String get notesCheckSaveFailed => 'Couldn\'t save that tick. Try again.';

  @override
  String get expAdded => 'Expense added';

  @override
  String expAddedNamed(String title) {
    return 'Added $title';
  }

  @override
  String memGroupDeleted(String name) {
    return 'Group $name deleted';
  }

  @override
  String get a11yAllSettled => 'All settled. Open settle up';

  @override
  String a11yYouGetBack(String amount) {
    return 'You get back $amount. Open settle up';
  }

  @override
  String a11yYouOwe(String amount) {
    return 'You owe $amount. Open settle up';
  }

  @override
  String get pushPromptTitle => 'Get trip alerts?';

  @override
  String get pushPromptBody =>
      'We can notify you when friends add expenses, ask you to settle up, or message the trip. You can change this any time in Settings.';

  @override
  String get pushPromptLater => 'Not now';

  @override
  String get pushPromptYes => 'Turn on';

  @override
  String get activityDeleteAllTitle => 'Delete all activity?';

  @override
  String activityDeleteAllBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'This removes all $count updates for this trip from your list. Expenses and balances are not touched.',
      one: 'This removes 1 update for this trip from your list. Expenses and balances are not touched.',
    );
    return '$_temp0';
  }

  @override
  String get activityDeleteAllConfirm => 'Delete all';

  @override
  String get notifClearTitle => 'Clear notifications';

  @override
  String get notifClearAllBody => 'Clear all notifications?';

  @override
  String get notifClearTripBody => 'Clear all notifications for this trip?';

  @override
  String get notifClearConfirm => 'Clear';

  @override
  String get notifPaymentConfirmed => 'Payment confirmed';

  @override
  String get summaryYou => 'You';

  @override
  String get summaryAllSettled => 'All settled';

  @override
  String get summaryYouGet => 'You get';

  @override
  String get summaryYouOwe => 'You owe';

  @override
  String get summaryGroupSpend => 'Group spend';

  @override
  String summaryPerPerson(String amount) {
    return '$amount per person';
  }

  @override
  String get summarySettleUp => 'Settle up';

  @override
  String get ledYourPayments => 'Your payments';

  @override
  String get chatEmptyHint => 'Say hi to the crew. Messages stay inside this trip.';

  @override
  String get getStartedTitle => 'Get this trip rolling';

  @override
  String get getStartedBody =>
      'Invite your group, then add the first expense. Balances and settle-up show up as soon as there is something to split.';

  @override
  String get getStartedInviteTitle => 'Invite your group';

  @override
  String get getStartedInviteSolo => 'Just you so far. Send the link and they join in one tap.';

  @override
  String getStartedInviteMany(int count) {
    return '$count travelers so far.';
  }

  @override
  String get getStartedShareLink => 'Share invite link';

  @override
  String get getStartedCodeQr => 'Code and QR';

  @override
  String get getStartedLinkCopied => 'Invite link copied';

  @override
  String get getStartedFirstExpenseTitle => 'Add your first expense';

  @override
  String get getStartedFirstExpenseBody => 'Log what you paid and who shares it.';

  @override
  String get formScanItemize => 'Scan & Itemize';

  @override
  String get settleEditToPayPart => 'Edit to pay part of it';

  @override
  String get activityMore => 'More activity actions';

  @override
  String settleCoachRemaining(String amount) {
    return 'Partial payment recorded. $amount still to settle.';
  }

  @override
  String get settleCoachAction => 'Settle rest';

  @override
  String balLargestDebt(String trip) {
    return 'You owe most on $trip';
  }

  @override
  String balLargestOwed(String trip) {
    return 'Most owed to you on $trip';
  }

  @override
  String get balSettleLargest => 'Settle up';

  @override
  String balOpenTripBalances(String trip) {
    return 'Open $trip balances';
  }

  @override
  String get expCloneLast => 'Clone last';

  @override
  String expCloneLastHint(String title, String amount) {
    return 'Copy $title ($amount) with today\'s date';
  }

  @override
  String get approvalTitle => 'Approval threshold';

  @override
  String get approvalOff => 'Off';

  @override
  String approvalOn(String amount) {
    return 'Expenses above $amount need approval';
  }

  @override
  String get approvalPreviewOff => 'Empty means no limit: every expense is added without approval.';

  @override
  String get approvalInvalid => 'Enter an amount greater than 0, or clear the field to turn this off.';

  @override
  String get approvalHint => '0.00';

  @override
  String get approvalTurnOff => 'Turn off';

  @override
  String binRestored(String title) {
    return 'Restored $title';
  }

  @override
  String get binMoreActions => 'More actions';

  @override
  String get horizonSplashTagline => 'Split · Travel · Settle';

  @override
  String get horizonSplashSyncing => 'Syncing your trips…';

  @override
  String get horizonTripCodeTitle => 'Got a trip code?';

  @override
  String get horizonTripCodeSubtitle => 'Join without an account';

  @override
  String get horizonGreetingMorning => 'Good morning';

  @override
  String get horizonGreetingAfternoon => 'Good afternoon';

  @override
  String get horizonGreetingEvening => 'Good evening';

  @override
  String horizonAcrossTrips(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count trips', one: '1 trip');
    return 'Across $_temp0';
  }

  @override
  String get horizonOwedToYou => 'owed to you';

  @override
  String get horizonYouOwe => 'you owe';

  @override
  String get horizonAllSquare => 'All square';

  @override
  String horizonCurrencies(int count) {
    return '$count currencies';
  }

  @override
  String get horizonActionNewTrip => 'New trip';

  @override
  String get horizonActionJoin => 'Join code';

  @override
  String get horizonActionQuickAdd => 'Quick add';

  @override
  String get horizonActionSettle => 'Settle';

  @override
  String horizonRowYouOwe(String amount) {
    return 'you owe $amount';
  }

  @override
  String horizonRowYouLent(String amount) {
    return 'you lent $amount';
  }

  @override
  String get horizonRowNotInvolved => 'not involved';

  @override
  String get horizonByPerson => 'By person';

  @override
  String get horizonPersonOwesYou => 'owes you';

  @override
  String get horizonPersonYouOwe => 'you owe';

  @override
  String horizonTripCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count trips', one: '1 trip');
    return '$_temp0';
  }

  @override
  String horizonGet(String amount) {
    return 'Get $amount';
  }

  @override
  String horizonPay(String amount) {
    return 'Pay $amount';
  }

  @override
  String get horizonLiveNow => 'Live now';

  @override
  String get horizonSeeAll => 'See all';

  @override
  String get horizonShowLess => 'Show less';

  @override
  String get horizonUpcoming => 'Upcoming';

  @override
  String get horizonPastTrips => 'Past trips';

  @override
  String allSettledTitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count trips, zero loose ends',
      one: '1 trip, zero loose ends',
    );
    return '$_temp0';
  }

  @override
  String get allSettledBody => 'Good times had, every bill sorted.';

  @override
  String get settleRemovedMember => 'This person was removed from the trip. Edit the bills they are on, then settle.';

  @override
  String horizonDayOf(int day, int total) {
    return 'Day $day/$total';
  }

  @override
  String horizonSpentOf(String spent, String budget) {
    return '$spent of $budget';
  }

  @override
  String horizonSpent(String amount) {
    return '$amount spent';
  }

  @override
  String horizonSynced(String when) {
    return 'Synced $when';
  }

  @override
  String horizonPeople(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count people', one: '1 person');
    return '$_temp0';
  }

  @override
  String horizonInDays(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'In $count days',
      one: 'Starts tomorrow',
      zero: 'Starts today',
    );
    return '$_temp0';
  }

  @override
  String get horizonSettledLower => 'settled';

  @override
  String get horizonSettled => 'Settled';

  @override
  String get horizonYourTrips => 'Your trips';

  @override
  String get horizonEmptyTitle => 'Where to first?';

  @override
  String get horizonEmptyBody => 'Start a trip and invite your crew, or join one with a 6-letter code.';

  @override
  String get horizonStartTrip => 'Start a trip';

  @override
  String get horizonJoinWithCode => 'Join with code';

  @override
  String get horizonTryDemoPrefix => 'or try a ';

  @override
  String get horizonTryDemoLink => 'demo trip';

  @override
  String get horizonBudgetPace => 'Budget pace';

  @override
  String get horizonYourPosition => 'Your position';

  @override
  String get horizonHubInsights => 'Insights';

  @override
  String get horizonHubInsightsSub => 'Where the money went';

  @override
  String get horizonHubRoute => 'Route map';

  @override
  String get horizonHubRouteShowing => 'Route map · showing';

  @override
  String get horizonToday => 'Today';

  @override
  String get horizonSetBudget => 'Set a budget';

  @override
  String get horizonSetBudgetHint => 'See how fast the trip is spending.';

  @override
  String horizonBudgetUsed(int percent, int day, int total) {
    return '$percent% used, day $day/$total';
  }

  @override
  String horizonBudgetUsedNoDay(int percent) {
    return '$percent% used';
  }

  @override
  String horizonBudgetLeft(String left, String perDay) {
    return '$left left · about $perDay a day';
  }

  @override
  String horizonBudgetLeftOnly(String left) {
    return '$left left';
  }

  @override
  String horizonBudgetOver(String over) {
    return '$over over budget';
  }

  @override
  String horizonSettlePlan(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count payments',
      one: '1 payment',
      zero: 'all square',
    );
    return 'Settle plan · $_temp0';
  }

  @override
  String get horizonSettleUp => 'Settle up';

  @override
  String horizonSettleClears(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count payments clear the whole trip.',
      one: '1 payment clears the whole trip.',
    );
    return '$_temp0';
  }

  @override
  String horizonPaysYou(String name) {
    return '$name pays you';
  }

  @override
  String horizonYouPayName(String name) {
    return 'You pay $name';
  }

  @override
  String horizonPaysName(String from, String to) {
    return '$from pays $to';
  }

  @override
  String get horizonRemind => 'Remind';

  @override
  String get horizonMarkPaid => 'Mark paid';

  @override
  String get horizonPayNow => 'Pay';

  @override
  String get horizonUpiReady => 'UPI ready';

  @override
  String get horizonYou => 'You';

  @override
  String get horizonPlanOwesYou => 'Owes you';

  @override
  String get horizonPlanYouPay => 'You pay';

  @override
  String get horizonPlanNotYou => 'Not you';

  @override
  String get horizonCoverColour => 'Cover colour';

  @override
  String get horizonCoverColourHint => 'Shows on this phone only';

  @override
  String horizonToneName(String tone) {
    String _temp0 = intl.Intl.selectLogic(tone, {
      'mint': 'Mint',
      'butter': 'Butter',
      'peach': 'Peach',
      'sky': 'Sky',
      'lilac': 'Lilac',
      'other': 'Automatic',
    });
    return '$_temp0';
  }

  @override
  String mealNudgeQuestion(String meal) {
    String _temp0 = intl.Intl.selectLogic(meal, {
      'breakfast': 'Added breakfast?',
      'lunch': 'Added lunch?',
      'other': 'Added dinner?',
    });
    return '$_temp0';
  }

  @override
  String mealNudgeTitle(String meal) {
    String _temp0 = intl.Intl.selectLogic(meal, {'breakfast': 'Breakfast', 'lunch': 'Lunch', 'other': 'Dinner'});
    return '$_temp0';
  }

  @override
  String get mealNudgeBody => 'Nothing logged for it today yet.';

  @override
  String get mealNudgeAdd => 'Add';

  @override
  String get mealNudgeNotToday => 'Not today';

  @override
  String get horizonWhatFor => 'What for?';

  @override
  String get horizonNewExpense => 'New expense';

  @override
  String get horizonRepeatLast => 'Repeat last';

  @override
  String horizonSaveEach(String amount) {
    return 'Save · $amount each';
  }

  @override
  String get horizonYouPaid => 'You paid';

  @override
  String horizonNamePaid(String name) {
    return '$name paid';
  }

  @override
  String horizonEqualCount(int count) {
    return 'Equal · $count';
  }

  @override
  String horizonSplitTitle(String amount) {
    return 'Split $amount';
  }

  @override
  String horizonSplitChip(String mode, int count) {
    return '$mode · $count';
  }

  @override
  String get horizonSplitReset => 'Reset';

  @override
  String get horizonSplitDone => 'Done';

  @override
  String horizonLeftToAssign(String amount) {
    return '$amount left to assign';
  }

  @override
  String horizonOverAssigned(String amount) {
    return '$amount too much assigned';
  }

  @override
  String get horizonPickCategory => 'Category';

  @override
  String get horizonWhoPaid => 'Who paid?';

  @override
  String horizonAddingTo(String trip) {
    return 'to $trip';
  }

  @override
  String get horizonQuickAddWhich => 'Add to which trip?';

  @override
  String horizonPeopleMembers(int count) {
    return 'Members · $count';
  }

  @override
  String horizonPeopleGroups(int count) {
    return 'Groups · $count';
  }

  @override
  String horizonPeoplePaid(String amount) {
    return 'paid $amount';
  }

  @override
  String get horizonPeopleSettled => 'settled';

  @override
  String get horizonPeopleAdd => 'Add a person';

  @override
  String get horizonPeopleInvite => 'Invite with link';

  @override
  String horizonCatCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count expenses',
      one: '1 expense',
      zero: 'No expenses',
    );
    return '$_temp0';
  }

  @override
  String get horizonCatYourOwn => 'Your own';

  @override
  String get horizonChecklistTitle => 'Packing and bookings';

  @override
  String get horizonBinBanner => 'Deleted items are gone for good after 24 hours.';

  @override
  String get horizonRestore => 'Restore';

  @override
  String get horizonMarkAllRead => 'Mark all read';

  @override
  String get horizonMeTitle => 'Me';

  @override
  String get horizonEdit => 'Edit';

  @override
  String horizonTripsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count trips', one: '1 trip');
    return '$_temp0';
  }

  @override
  String get horizonFilterAll => 'All';

  @override
  String get horizonFilterOwed => 'Owed to you';

  @override
  String get horizonFilterOwe => 'You owe';

  @override
  String get horizonCurrency => 'Currency';

  @override
  String horizonCurrencyMixed(String base, String others, int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count expenses', one: '1 expense');
    return '$base, with $others for $_temp0';
  }

  @override
  String get horizonFewestPayments => 'Fewest payments';

  @override
  String get horizonGeotagSub => 'Save a place with each';

  @override
  String get horizonFreezeSub => 'Lock edits after settling';

  @override
  String get horizonFrozenSub => 'Frozen. Tap to unfreeze';

  @override
  String get horizonArchivedSub => 'Archived. Tap to show it again';

  @override
  String get horizonCloseTrip => 'Close trip';

  @override
  String get horizonCloseSub => 'Mark settled and finished';

  @override
  String get horizonClosedSub => 'Closed. Tap to reopen';

  @override
  String horizonDeleteForPeople(int count) {
    return 'Removes it for all $count people';
  }

  @override
  String get horizonDeleteForAll => 'Removes it for everyone';

  @override
  String horizonCloseoutTitle(String name) {
    return 'Close out $name?';
  }

  @override
  String get horizonCloseoutSettled => 'Everyone is settled';

  @override
  String get horizonCloseoutNothingToPay => 'Nothing left to pay';

  @override
  String horizonCloseoutOpen(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count payments still open',
      one: '1 payment still open',
    );
    return '$_temp0';
  }

  @override
  String horizonCloseoutOutstanding(String amount) {
    return '$amount outstanding';
  }

  @override
  String get horizonSettleAction => 'Settle';

  @override
  String get horizonFix => 'Fix';

  @override
  String get horizonCloseoutReceiptsOk => 'Every expense has a receipt';

  @override
  String horizonCloseoutNoReceipt(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count expenses without a receipt',
      one: '1 expense without a receipt',
    );
    return '$_temp0';
  }

  @override
  String get horizonCloseoutOptional => 'Optional';

  @override
  String get horizonCloseoutSynced => 'No pending sync';

  @override
  String horizonCloseoutOnServer(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'All $count expenses on the server',
      one: '1 expense on the server',
    );
    return '$_temp0';
  }

  @override
  String horizonCloseoutPending(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count expenses waiting to sync',
      one: '1 expense waiting to sync',
    );
    return '$_temp0';
  }

  @override
  String get horizonCloseoutConnect => 'Connect to the internet to finish';

  @override
  String get horizonCloseoutFreezeNote => 'Freezing locks edits. You can unfreeze later.';

  @override
  String get horizonFreezeAndClose => 'Freeze and close';

  @override
  String get horizonTripCode => 'Trip code';

  @override
  String get horizonCopy => 'Copy';

  @override
  String get horizonCanAddExpenses => 'Can add expenses';

  @override
  String get horizonViewOnly => 'View only';

  @override
  String get horizonConflictBody => 'This was edited here and on another device while offline. Pick the one to keep.';

  @override
  String get horizonYours => 'Yours';

  @override
  String get horizonTheirs => 'Theirs';

  @override
  String get horizonSplitEqually => 'Split equally';

  @override
  String get horizonSplitCustom => 'Split by amount';

  @override
  String horizonPeopleEach(int count, String each) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count people · $each each',
      one: '1 person · $each each',
    );
    return '$_temp0';
  }

  @override
  String get horizonMore => 'More';

  @override
  String get horizonFilterSpend => 'Filter spend';

  @override
  String get horizonDates => 'Dates';

  @override
  String get horizonThisTrip => 'This trip';

  @override
  String get horizonCustom => 'Custom';

  @override
  String get horizonInvolvesMe => 'Only ones that involve me';

  @override
  String get horizonMoreFilters => 'More filters';

  @override
  String get horizonClear => 'Clear';

  @override
  String horizonShowN(int count) {
    return 'Show $count';
  }

  @override
  String horizonHubTopCategory(String name, int pct) {
    return '$name is $pct%';
  }

  @override
  String horizonHubDayPlans(int day, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Day $day · $count activities',
      one: 'Day $day · 1 activity',
      zero: 'Day $day · nothing planned',
    );
    return '$_temp0';
  }

  @override
  String horizonHubPlansCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count plans', one: '1 plan');
    return '$_temp0';
  }

  @override
  String horizonHubPeople(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count members', one: '1 member');
    return '$_temp0';
  }

  @override
  String horizonHubPeopleGroups(int count, int groups) {
    String _temp0 = intl.Intl.pluralLogic(groups, locale: localeName, other: '$groups groups', one: '1 group');
    return '$count members · $_temp0';
  }

  @override
  String get horizonHubToolsSub => 'Export, wrapped';

  @override
  String get horizonHubSettingsSub => 'Currency, rules, freeze';

  @override
  String get horizonPeopleTitle => 'People';

  @override
  String horizonActAdded(String title) {
    return '$title added';
  }

  @override
  String horizonActAddedBy(String name, String title) {
    return '$name added $title';
  }

  @override
  String horizonActRefunded(String title) {
    return 'Refund on $title';
  }

  @override
  String horizonActRefundedBy(String name, String title) {
    return '$name refunded $title';
  }

  @override
  String horizonActDeleted(String title) {
    return '$title was deleted';
  }

  @override
  String horizonActDeletedBy(String name, String title) {
    return '$name deleted $title';
  }

  @override
  String horizonActEdited(String title) {
    return '$title was edited';
  }

  @override
  String horizonActRestored(String title) {
    return '$title was restored';
  }

  @override
  String get horizonTripTools => 'Trip tools';

  @override
  String get horizonStarts => 'Starts';

  @override
  String get horizonEnds => 'Ends';

  @override
  String get horizonBudgetOptional => 'Budget (optional)';

  @override
  String get horizonCreateAndInvite => 'Create and invite';

  @override
  String get horizonCover => 'Cover';

  @override
  String get horizonJoinTitle => 'Join a trip';

  @override
  String get horizonJoinHint => 'Ask the organiser for the 6-letter code.';

  @override
  String get horizonJoinPasted => 'Pasted the code you copied.';

  @override
  String get horizonJoinTrip => 'Join trip';

  @override
  String get notifTypesSection => 'Alert types';

  @override
  String get notifTypeExpensesTitle => 'New expenses';

  @override
  String get notifTypeExpensesSubtitle => 'Asha added dinner, you owe ₹1,250';

  @override
  String get notifTypePaymentsTitle => 'Payments';

  @override
  String get notifTypePaymentsSubtitle => 'When someone pays or asks';

  @override
  String get notifTypeMembersTitle => 'Members';

  @override
  String get notifTypeMembersSubtitle => 'Joins and leaves';

  @override
  String get notifTypePassRemindersTitle => 'Pass reminders';

  @override
  String get notifTypePassRemindersSubtitle => '3 hours before';

  @override
  String get notifTypeSaveError => 'Could not save notification preference.';
}
