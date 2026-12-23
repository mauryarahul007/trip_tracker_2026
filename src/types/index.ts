export interface TripStop {
  id: string;
  name: string;
  lat?: number;
  lng?: number;
}

export type ItineraryCategory = 'activity' | 'food' | 'transport' | 'lodging' | 'sightseeing' | 'other';

export interface ItineraryItem {
  id: string;
  tripId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  title: string;
  category?: ItineraryCategory;
  location?: string;
  notes?: string;
  completed?: boolean;
  costEstimate?: number;
  linkedExpenseId?: string;
  createdAt?: number;
  updatedAt?: number;
  /** Set when someone removed the stop; the record is kept so "Refresh from expenses" does not bring it back. */
  deletedAt?: number;
}

export type TripMessageKind =
  | 'text'
  | 'expense_added'
  | 'refund_recorded'
  | 'settlement_recorded'
  | 'expense_disputed'
  | 'expense_dispute_resolved'
  | 'image'
  | 'expense_link'
  | 'voice_note'
  | 'expense_deleted'
  | 'expense_restored'
  | 'settlement_confirmed';

export interface TripMessageExpensePayload {
  expenseId: string;
  title: string;
  amount: number;
  currency: string;
  source?: 'tripbot';
  note?: string;
  isRefund?: boolean;
}

export interface TripMessageMediaPayload {
  storagePath: string;
  mimeType: string;
  durationMs?: number;
  width?: number;
  height?: number;
}

export interface TripMessageExpenseLinkPayload {
  expenseId: string;
  title: string;
  amount?: number;
  currency?: string;
}

export type TripMessagePayload =
  | TripMessageExpensePayload
  | TripMessageMediaPayload
  | TripMessageExpenseLinkPayload;

export interface TripMessage {
  id: string;
  tripId: string;
  memberId: string;
  body: string;
  kind?: TripMessageKind;
  payload?: TripMessagePayload | null;
  createdAt: number;
  editedAt?: number | null;
  deletedAt?: number | null;
  replyToId?: string | null;
  replyToSenderName?: string | null;
  replyToBody?: string | null;
  reactions?: Record<string, string[]>; // emoji -> memberId[]
  isPinned?: boolean;
  status?: 'sending' | 'sent' | 'delivered';
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  category?: 'packing' | 'prep' | 'documents' | 'medical' | 'general';
  assignedTo?: string; // assignee name or member ID
  assignedToMemberId?: string | null;
  completedByMemberId?: string | null;
  completedAt?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TripNote {
  id: string;
  title: string;
  content: string; // Hotel Wi-Fi, PNRs, cab contacts, etc.
  category?: 'wifi' | 'stay' | 'transport' | 'contact' | 'general';
  colorTag?: 'teal' | 'amber' | 'blue' | 'rose' | 'slate';
  pinned?: boolean;
  isPinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type MemberRole = 'organizer' | 'contributor' | 'viewer';

export interface ReceiptItem {
  id: string;
  name: string;
  amount: number;
  assignedMemberIds: string[];
}

export interface ItemizedReceiptConfig {
  items: ReceiptItem[];
  tax?: number;
  tip?: number;
  discount?: number;
}

export interface Trip {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  baseCurrency: string;
  destination?: string; // free-text place name, used for photo lookups
  memberIds: string[];
  groupIds: string[]; // List of groups associated with this trip
  ownerId: string; // admin: full CRUD + can settle any transfer
  adminMemberIds?: string[]; // list of member IDs who have admin rights on this trip
  memberRoles?: Record<string, MemberRole>; // memberId -> role (organizer, contributor, viewer)
  joinCode: string; // shareable code, e.g. "ABC123"
  createdAt: number;
  updatedAt: number;
  expenseCount?: number;
  archived?: boolean;
  frozen?: boolean; // emergency kill-switch toggle set by superadmin
  closed?: boolean; // trip-admin "settled, no more changes" lock -- blocks new expenses/members, unlike archived which is purely organizational
  stops?: TripStop[]; // Ordered list of route waypoints / stops
  coverImageUrl?: string; // background cover tourism photo URL
  checklist?: ChecklistItem[]; // Collaborative packing list and tasks
  notes?: TripNote[]; // Collaborative travel notes, Wi-Fi, PNRs
  passes?: TravelPass[]; // Digital boarding passes, vouchers, and tickets
  fxConfig?: TripFxConfig; // Custom exchange rates & forex markup
  splitExclusionDefaults?: Record<string, string[]>; // categoryId -> memberIds excluded by default from that category's split
  memberWeights?: Record<string, number>; // memberId -> people that member stands for (Flutter flag enableMemberWeights); read-only on web
  memberCovers?: Record<string, string>; // coveredMemberId -> payerMemberId (Flutter flag enableMemberWeights); read-only on web
  categoryOrder?: string[]; // manual category display order (category IDs); unlisted categories render after these, in insertion order
  simplifyDebts?: boolean; // true = greedy flow minimization (default), false = direct bilateral debts
  shareToken?: string | null; // public read-only link token, present once generated
  shareEnabled?: boolean; // whether the read-only link currently resolves
  shareExpiresAt?: string | null; // ISO timestamp; link stops resolving after this
  shareViewCount?: number; // public share-page loads (Ops growth attribution)
  joinPreviewCount?: number; // signed-out invite previews (needs Growth Telemetry ON)
  closeoutPulse?: 'yes' | 'no' | 'skip' | null;
  closeoutPulseAt?: number | null;
  splitwiseImportedAt?: number | null;
  splitwiseImportCount?: number;
  approvalThreshold?: number | null; // enableExpenseApprovalThreshold; in baseCurrency, null/undefined = feature off for this trip
  budget?: number; // Total planned trip spending budget
  itinerary?: ItineraryItem[]; // Day-by-day scheduled activities and stops
}

export type TravelPassType = 'flight' | 'train' | 'stay' | 'activity' | 'transit';

export interface TravelPass {
  id: string;
  tripId: string;
  type: TravelPassType;
  title: string;
  provider?: string;
  referenceCode?: string;
  bookingId?: string;
  passengerName?: string;
  legIdentifier?: string;
  startDateTime?: string;
  endDateTime?: string;
  origin?: string;
  destination?: string;
  seatOrRoom?: string;
  address?: string;
  phone?: string;
  qrData?: string;
  notes?: string;
  assignedMemberIds?: string[];
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TripFxConfig {
  customRates?: Record<string, number>;
  markupPercent?: number;
}

export interface MemberPaymentHandles {
  upiId?: string;
  revolutHandle?: string;
  venmoHandle?: string;
  cashAppHandle?: string;
  paypalHandle?: string;
  iban?: string;
}

export interface Member {
  id: string;
  name: string;
  email?: string | null; // linked Google/Gmail address
  archived?: boolean; // soft-delete flag
  linkedUserId?: string | null; // set once this member "claims" their identity via /join
  avatarUrl?: string | null; // from the linked account's Google profile, if any
  upiId?: string | null; // optional UPI ID / VPA for 1-tap debt settlement
  paymentHandles?: MemberPaymentHandles; // global payment rails (Revolut, Venmo, Cash App, PayPal, IBAN)
  joinDate?: string | null; // ISO date -- member only present in the trip from this date (inclusive)
  leaveDate?: string | null; // ISO date -- member only present in the trip through this date (inclusive)
}

export interface Group {
  id: string;
  name: string;
  memberIds: string[]; // members inside this group
}

export type SplitMode = 'equal' | 'equalUnit' | 'custom' | 'exact' | 'percentage' | 'itemized';

export interface ExpenseLocation {
  lat: number;
  lng: number;
  placeName?: string;
  // A manually typed place name not yet resolved to coordinates (set locally,
  // e.g. while offline). Resolved to lat/lng at sync time; never sent to the DB.
  pendingName?: string;
  // Set at sync time when pendingName could not be resolved to coordinates.
  // Surfaced in the UI — the DB write itself omits location entirely in this case.
  locationUnresolved?: boolean;
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  amount: number;
  currency: string;
  category: string;
  date: string;
  paidBy: string; // memberId (primary / legacy payer)
  paidByShares?: Record<string, number>; // memberId -> exact contribution amount for multi-payer expenses
  splitMode: SplitMode;
  splitMemberIds: string[]; // members participating in this split
  splitConfig?: Record<string, number>; // memberId -> weight / amount / percentage
  itemizedConfig?: ItemizedReceiptConfig; // line items + tax/tip/discount for itemized splits
  resolvedShares: Record<string, number>; // memberId -> actual split share in baseCurrency
  receiptImage?: string; // client-only: a freshly-captured base64 preview, not yet uploaded
  receiptPath?: string | null; // Supabase Storage object path once uploaded — resolve via a signed URL to display
  photoPaths?: string[]; // Supabase Storage paths for additional photos attached after the initial save (same 'receipts' bucket)
  disputedAt?: number | null; // set when a participant flags this expense as disputed
  disputedByUserId?: string | null; // only this user or a trip admin can resolve the dispute
  disputeNote?: string | null;
  isSettlement: boolean;
  refundOfExpenseId?: string | null; // set on a refund row: money returned to the payer for this expense (rides in itemized_config, no column)
  excludeFromTotals?: boolean; // ON: this row is left out of totals, charts and who-pays-whom (rides in itemized_config, no column; see refundOfExpenseId above)
  settlementConfirmedAt?: number | null; // set once the recipient confirms receipt (enableSettlementConfirmation)
  settlementConfirmedByUserId?: string | null;
  approvalStatus?: 'confirmed' | 'pending_approval'; // enableExpenseApprovalThreshold; excluded from balances while pending
  approvedByUserId?: string | null;
  createdByUserId: string | null; // participant edit/delete rights are scoped to this; null once the creator's account has been deleted
  location?: ExpenseLocation | null; // optional GPS geotag
  deletedAt?: number | null; // set when soft-deleted into the recycle bin; purged 24h after
  deletedByUserId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Category {
  id: string;
  name: string;
  icon?: string;
  isCustom: boolean;
  keywords?: string[]; // auto-tagging keywords & brand names
}

export interface TripState {
  trips: Trip[];
  activeTripId: string | null;
  members: Record<string, Member>; // memberId -> Member
  groups: Record<string, Group>; // groupId -> Group
  expenses: Expense[];
  categories: Category[];
}

export interface PreviousMemberSuggestion {
  name: string;
  linkedUserId?: string | null;
  avatarUrl?: string | null;
  email?: string | null;
}

export interface AppNotification {
  id: string;
  tripId: string | null;
  title: string;
  body: string;
  data: Record<string, string> | null;
  read: boolean;
  createdAt: string;
}

