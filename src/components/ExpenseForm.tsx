import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import type { Category, Group, Member, Trip, Expense, ExpenseLocation, SplitMode, ReceiptItem, ItemizedReceiptConfig } from '../types';
import { IconCheck, IconAlertCircle, IconClose, IconMapPin, IconMic, IconChevronDown, IconEdit, IconSparkles, IconCamera, IconImage, IconZap, IconScale, IconUser, IconBan, IconReceipt, IconX } from './Icons';
import { CategoryIcon } from './CategoryIcon';
import { saveDraft, loadDraft } from '../utils/expenseDraft';
import { initial } from '../utils/initials';
import { avatarColorForName } from '../utils/avatarColor';
import { getCurrencySymbol, formatAmount, formatMoneyNumber } from '../utils/currency';
import { compressImageToDataUrl, compressDataUrlToDataUrl } from '../utils/image';
import { autoSuggestCategory } from '../utils/categoryHelper';
import { parseQuickExpense, resolveDefaultExpensePayerId, pickBestQuickExpenseParse } from '../utils/expenseQuickParser';
import {
  isSpeechRecognitionSupported,
  startSpeechRecognition,
  type SpeechRecognitionController,
} from '../utils/speechRecognition';
import { captureCurrentExpenseLocation, detectCurrencyFromLocation } from '../utils/geolocation';
import { isMemberPresentOnDate } from '../utils/memberDateRange';
import { useTripStore, getOrderedCategories } from '../store/tripStore';
import { splitConfigForSave } from '../utils/splitConfigForSave';
import { triggerHaptic } from '../utils/haptics';
import { convertCurrency, POPULAR_CURRENCIES } from '../utils/currencyConverter';
import { parseReceiptText, type ExtractedReceiptData } from '../utils/receiptOcr';
import { calculateItemizedBreakdown } from '../utils/itemizedSplit';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { ReceiptScannerModal } from './ReceiptScannerModal';
import { getReceiptSignedUrl } from '../services/tripApi';
import { useHistoryBack } from '../utils/useHistoryBack';
import { useEscapeKey } from '../utils/useEscapeKey';
import { RollingNumber } from './common/RollingNumber';
import { detectDuplicateExpense } from '../utils/duplicateExpenseDetector';
import { getPredictiveQuickChips } from '../utils/predictiveExpenses';
import { getLatestNonSettlementExpense } from '../utils/lastExpense';
import { loadDefaultSplit, saveDefaultSplit } from '../utils/defaultSplit';
import { evaluateMathExpression } from '../utils/mathExpression';
import {
  HorizonAmountFirst,
  HorizonSplitPanel,
  shortCategoryLabel,
  type HorizonFormNotice,
} from './HorizonAmountFirst';


const getTodayDateString = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function formatAmountDisplay(raw: string): string {
  if (!raw) return '';
  if (/[+\-*/x()]/.test(raw)) return raw;
  const [intPart, decPart] = raw.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${withCommas}.${decPart}` : withCommas;
}

export type ExpenseFormTemplate = {
  title?: string;
  category?: string;
  amount?: number;
  paidBy?: string;
  splitMode?: SplitMode;
  splitMemberIds?: string[];
  splitConfig?: Record<string, number>;
  date?: string;
};

type Props = {
  trip: Trip | undefined;
  visibleMembers: Member[];
  visibleTripGroups: Group[];
  categories: Category[];
  editingExpense: Expense | null;
  onSave: (expenseData: {
    title: string;
    amount: number;
    currency: string;
    category: string;
    date: string;
    paidBy: string;
    paidByShares?: Record<string, number>;
    splitMode: SplitMode;
    splitMemberIds: string[];
    splitConfig?: Record<string, number>;
    itemizedConfig?: ItemizedReceiptConfig;
    receiptImage?: string;
    location?: ExpenseLocation | null;
    excludeFromTotals?: boolean;
  }) => Promise<{ success: boolean; error?: string }>;
  onCancel: () => void;
  initialTemplate?: ExpenseFormTemplate;
  currentMemberId?: string | null;
  onOpenFxRates?: () => void;
  /** Copies the trip's last expense into this form; omitted when there is nothing to copy. */
  onCloneLast?: () => void;
};

export function ExpenseForm({
  trip,
  visibleMembers,
  visibleTripGroups,
  categories,
  editingExpense,
  onSave,
  onCancel,
  initialTemplate,
  currentMemberId = null,
  onOpenFxRates,
  onCloneLast,
}: Props) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const currencySymbol = getCurrencySymbol(trip?.baseCurrency || '');

  // Local Form States
  const [title, setTitle] = useState(editingExpense?.title || initialTemplate?.title || '');
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionController | null>(null);
  const [amount, setAmount] = useState(
    editingExpense ? String(editingExpense.amount) : (initialTemplate?.amount != null ? String(initialTemplate.amount) : '')
  );
  const [category, setCategory] = useState(
    editingExpense?.category ||
    (initialTemplate?.category && categories.some((c) => c.id === initialTemplate.category) ? initialTemplate.category : (categories[0]?.id || ''))
  );
  const [date, setDate] = useState(editingExpense?.date || initialTemplate?.date || getTodayDateString());
  const [payer, setPayer] = useState(
    editingExpense?.paidBy
    || resolveDefaultExpensePayerId(visibleMembers, {
      parsedPaidById: initialTemplate?.paidBy,
      currentMemberId,
      fallbackToFirstMember: true,
    })
    || ''
  );
  const [payerMode, setPayerMode] = useState<'single' | 'multiple'>(() => {
    return editingExpense?.paidByShares && Object.keys(editingExpense.paidByShares).length > 1
      ? 'multiple'
      : 'single';
  });
  const [multiPayerShares, setMultiPayerShares] = useState<Record<string, string>>(() => {
    if (editingExpense?.paidByShares && Object.keys(editingExpense.paidByShares).length > 0) {
      const initialMap: Record<string, string> = {};
      Object.entries(editingExpense.paidByShares).forEach(([id, val]) => {
        initialMap[id] = String(val);
      });
      return initialMap;
    }
    const initialPayerId = editingExpense?.paidBy
      || resolveDefaultExpensePayerId(visibleMembers, {
        parsedPaidById: initialTemplate?.paidBy,
        currentMemberId,
        fallbackToFirstMember: true,
      })
      || '';
    const initialAmt = editingExpense ? String(editingExpense.amount) : (initialTemplate?.amount != null ? String(initialTemplate.amount) : '');
    return initialPayerId && initialAmt ? { [initialPayerId]: initialAmt } : {};
  });
  const [splitMode, setSplitMode] = useState<SplitMode>(
    (editingExpense?.splitMode as SplitMode) || initialTemplate?.splitMode || 'equal'
  );
  const [horizonDetails, setHorizonDetails] = useState(false);
  const [showHorizonSplit, setShowHorizonSplit] = useState(false);
  const [horizonPick, setHorizonPick] = useState<'category' | 'payer' | null>(null);
  
  const [selectedSplitMembers, setSelectedSplitMembers] = useState<Record<string, boolean>>(() => {
    const initialSplit: Record<string, boolean> = {};
    if (editingExpense) {
      editingExpense.splitMemberIds.forEach((id) => { initialSplit[id] = true; });
    } else if (initialTemplate?.splitMemberIds && initialTemplate.splitMemberIds.length > 0) {
      visibleMembers.forEach((m) => { initialSplit[m.id] = false; });
      initialTemplate.splitMemberIds.forEach((id) => { initialSplit[id] = true; });
    } else {
      const storeState = useTripStore.getState();
      const dateRangeMembershipEnabled = storeState.isFeatureEnabled('enableDateRangeMembership', { tripId: trip?.id });
      const exclusionDefaultsEnabled = storeState.isFeatureEnabled('enableSplitExclusionDefaults', { tripId: trip?.id });
      const excludedForCategory = exclusionDefaultsEnabled ? trip?.splitExclusionDefaults?.[category] || [] : [];
      visibleMembers.forEach((m) => {
        const inDateRange = dateRangeMembershipEnabled ? isMemberPresentOnDate(m, date) : true;
        initialSplit[m.id] = inDateRange && !excludedForCategory.includes(m.id);
      });
    }
    return initialSplit;
  });

  const [splitConfig, setSplitConfig] = useState<Record<string, string>>(() => {
    const initialConfig: Record<string, string> = {};
    const source = editingExpense?.splitConfig || initialTemplate?.splitConfig;
    if (source) {
      Object.entries(source).forEach(([id, val]) => {
        initialConfig[id] = String(val);
      });
    }
    return initialConfig;
  });

  // Itemized Receipt state
  const [receiptItems, setReceiptItems] = useState<ReceiptItem[]>(() => {
    if (editingExpense?.itemizedConfig?.items) {
      return editingExpense.itemizedConfig.items;
    }
    return [];
  });
  const [receiptTax, setReceiptTax] = useState<string>(() => editingExpense?.itemizedConfig?.tax ? String(editingExpense.itemizedConfig.tax) : '');
  const [receiptTip, setReceiptTip] = useState<string>(() => editingExpense?.itemizedConfig?.tip ? String(editingExpense.itemizedConfig.tip) : '');
  const [receiptDiscount, setReceiptDiscount] = useState<string>(() => editingExpense?.itemizedConfig?.discount ? String(editingExpense.itemizedConfig.discount) : '');

  const itemizedSubtotal = receiptItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  const itemizedTax = parseFloat(receiptTax) || 0;
  const itemizedTip = parseFloat(receiptTip) || 0;
  const itemizedDiscount = parseFloat(receiptDiscount) || 0;
  const itemizedCalculatedTotal = Math.max(0, itemizedSubtotal + itemizedTax + itemizedTip - itemizedDiscount);

  const handleSyncItemizedTotal = () => {
    if (itemizedCalculatedTotal > 0) {
      setAmount(itemizedCalculatedTotal.toFixed(2));
      triggerHaptic('light');
    }
  };

  const handleAddReceiptItem = () => {
    triggerHaptic('light');
    const newItem: ReceiptItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `Item ${receiptItems.length + 1}`,
      amount: 0,
      assignedMemberIds: visibleMembers.map((m) => m.id),
    };
    setReceiptItems((prev) => [...prev, newItem]);
  };

  const handleUpdateReceiptItem = (id: string, updates: Partial<ReceiptItem>) => {
    setReceiptItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...updates } : item)));
  };

  const handleToggleMemberOnItem = (itemId: string, memberId: string) => {
    triggerHaptic('light');
    setReceiptItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const exists = item.assignedMemberIds.includes(memberId);
        const newAssigned = exists
          ? item.assignedMemberIds.filter((m) => m !== memberId)
          : [...item.assignedMemberIds, memberId];
        return { ...item, assignedMemberIds: newAssigned };
      })
    );
  };

  const handleRemoveReceiptItem = (id: string) => {
    triggerHaptic('light');
    setReceiptItems((prev) => prev.filter((item) => item.id !== id));
  };

  const [receiptImage, setReceiptImage] = useState('');
  const [receiptProcessing, setReceiptProcessing] = useState(false);
  const [showReceiptSection, setShowReceiptSection] = useState(!!editingExpense?.receiptImage);

  // Extra photos attached after the expense already has an id -- reuses the
  // same signed-url + upload plumbing as the primary receipt (see
  // TripMediaGalleryModal for the same pattern).
  const [extraPhotoUrls, setExtraPhotoUrls] = useState<Record<string, string>>({});
  const [extraPhotoUploading, setExtraPhotoUploading] = useState(false);

  useEffect(() => {
    const paths = editingExpense?.photoPaths;
    if (!paths || paths.length === 0) return;
    const pending = paths.filter((p) => !extraPhotoUrls[p]);
    if (pending.length === 0) return;
    let cancelled = false;
    (async () => {
      for (const path of pending) {
        try {
          const url = await getReceiptSignedUrl(path);
          if (!cancelled) setExtraPhotoUrls((prev) => ({ ...prev, [path]: url }));
        } catch (err) {
          console.warn('Failed to resolve photo url', path, err);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editingExpense?.photoPaths, extraPhotoUrls]);

  const handleExtraPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingExpense) return;
    setExtraPhotoUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await useTripStore.getState().addExpensePhoto(editingExpense.id, dataUrl);
    } finally {
      setExtraPhotoUploading(false);
    }
  };

  const handleRemoveExtraPhoto = (path: string) => {
    if (!editingExpense) return;
    void useTripStore.getState().removeExpensePhoto(editingExpense.id, path);
  };
  const [formError, setFormError] = useState('');
  const [honeypotVal, setHoneypotVal] = useState('');

  // Currency conversion state
  const baseCurrency = trip?.baseCurrency || 'INR';
  const [selectedCurrency, setSelectedCurrency] = useState(editingExpense?.currency || baseCurrency);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  // Receipt OCR suggestion state
  const [ocrSuggestion, setOcrSuggestion] = useState<ExtractedReceiptData | null>(null);

  // Quick Fill state & Smart Category Auto-Predictor feedback
  const [quickInput, setQuickInput] = useState('');
  const [showQuickFill, setShowQuickFill] = useState(false);
  const [autoSelectedCategoryName, setAutoSelectedCategoryName] = useState<string | null>(null);

  useHistoryBack(showCurrencyPicker, () => setShowCurrencyPicker(false));
  useEscapeKey(showCurrencyPicker, () => setShowCurrencyPicker(false));
  useHistoryBack(showQuickFill, () => setShowQuickFill(false));
  useEscapeKey(showQuickFill, () => setShowQuickFill(false));
  useHistoryBack(showHorizonSplit, () => setShowHorizonSplit(false));
  useEscapeKey(showHorizonSplit, () => setShowHorizonSplit(false));
  useHistoryBack(!!horizonPick, () => setHorizonPick(null));
  useEscapeKey(!!horizonPick, () => setHorizonPick(null));

  // Duplicate warning interactives state
  const [ignoredDuplicateId, setIgnoredDuplicateId] = useState<string | null>(null);
  const [showDuplicateDetails, setShowDuplicateDetails] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [countInTotals, setCountInTotals] = useState<boolean>(() => !editingExpense?.excludeFromTotals);

  // Draft auto-recovery via sessionStorage
  const DRAFT_KEY = trip ? `tt_draft_expense_${trip.id}` : 'tt_draft_expense_default';
  // enablePersistentExpenseDraft: localStorage + 24h expiry (survives the app
  // being closed) and also covers payers, currency, location and itemized
  // receipt. Flag OFF keeps the original session-only draft, unchanged.
  const persistentDraft = useTripStore((s) => s.isFeatureEnabled('enablePersistentExpenseDraft', { tripId: trip?.id }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const readDraft = (): Record<string, any> | null => {
    try {
      if (persistentDraft) return loadDraft(localStorage, DRAFT_KEY);
      const raw = sessionStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const removeDraft = () => {
    try {
      (persistentDraft ? localStorage : sessionStorage).removeItem(DRAFT_KEY);
    } catch {
      // storage blocked — nothing to clear
    }
  };
  const [isDraftRestored, setIsDraftRestored] = useState(false);
  const [location, setLocation] = useState<ExpenseLocation | null>(editingExpense?.location || null);
  // enableCompactExpenseForm: "More details" starts open when editing an
  // expense that already has a receipt or place, and opens itself when a
  // receipt gets attached (upload or scan) so the new image is visible.
  const [moreDetailsOpen, setMoreDetailsOpen] = useState(
    () => !!editingExpense && (!!editingExpense.receiptImage || !!editingExpense.location),
  );
  useEffect(() => {
    if (receiptImage) setMoreDetailsOpen(true);
  }, [receiptImage]);

  useEffect(() => {
    if (editingExpense) return;
    try {
      const draft = readDraft();
      if (draft) {
        if (draft.title && !initialTemplate?.title) setTitle(draft.title);
        if (draft.amount) setAmount(draft.amount);
        if (draft.category && categories.some((c) => c.id === draft.category)) setCategory(draft.category);
        if (draft.date) setDate(draft.date);
        if (draft.payer && visibleMembers.some((m) => m.id === draft.payer)) setPayer(draft.payer);
        if (draft.splitMode) setSplitMode(draft.splitMode);
        if (draft.selectedSplitMembers) setSelectedSplitMembers(draft.selectedSplitMembers);
        if (draft.splitConfig) setSplitConfig(draft.splitConfig);
        if (persistentDraft) {
          if (draft.payerMode === 'single' || draft.payerMode === 'multiple') setPayerMode(draft.payerMode);
          if (draft.multiPayerShares) setMultiPayerShares(draft.multiPayerShares);
          if (typeof draft.selectedCurrency === 'string') setSelectedCurrency(draft.selectedCurrency);
          if (draft.location) setLocation(draft.location);
          if (Array.isArray(draft.receiptItems)) setReceiptItems(draft.receiptItems);
          if (draft.receiptTax) setReceiptTax(draft.receiptTax);
          if (draft.receiptTip) setReceiptTip(draft.receiptTip);
          if (draft.receiptDiscount) setReceiptDiscount(draft.receiptDiscount);
        }
        setIsDraftRestored(true);
        return;
      }
    } catch {}

    if (initialTemplate?.splitMemberIds && initialTemplate.splitMemberIds.length > 0) return;
    if (!trip?.id) return;
    const rememberOn = useTripStore.getState().isFeatureEnabled('enableRememberDefaultSplit', { tripId: trip.id });
    if (!rememberOn) return;
    const stored = loadDefaultSplit(trip.id);
    if (!stored) return;
    const allowed = new Set(visibleMembers.map((m) => m.id));
    const ids = stored.splitMemberIds.filter((id) => allowed.has(id));
    if (ids.length === 0) return;
    const nextSplit: Record<string, boolean> = {};
    visibleMembers.forEach((m) => { nextSplit[m.id] = ids.includes(m.id); });
    setSelectedSplitMembers(nextSplit);
    setSplitMode(stored.splitMode);
    if (stored.splitConfig) {
      const nextConfig: Record<string, string> = {};
      Object.entries(stored.splitConfig).forEach(([id, val]) => {
        if (allowed.has(id)) nextConfig[id] = String(val);
      });
      setSplitConfig(nextConfig);
    }
  }, []);

  useEffect(() => {
    if (editingExpense) return;
    const write = () => {
      try {
        if (title.trim() || amount.trim()) {
          const draft = {
            title,
            amount,
            category,
            date,
            payer,
            splitMode,
            selectedSplitMembers,
            splitConfig,
          };
          if (persistentDraft) {
            saveDraft(localStorage, DRAFT_KEY, {
              ...draft,
              payerMode,
              multiPayerShares,
              selectedCurrency,
              location,
              receiptItems,
              receiptTax,
              receiptTip,
              receiptDiscount,
            });
          } else {
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
          }
        }
      } catch {
        // storage blocked or full — the draft is best-effort
      }
    };
    const timer = setTimeout(write, 350);
    // The debounce can lose the last edit if the OS kills the app right
    // after backgrounding it, so flush immediately on hide.
    const flushOnHide = () => {
      if (document.visibilityState === 'hidden') write();
    };
    if (persistentDraft) {
      document.addEventListener('visibilitychange', flushOnHide);
      window.addEventListener('pagehide', write);
    }
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', flushOnHide);
      window.removeEventListener('pagehide', write);
    };
  }, [title, amount, category, date, payer, splitMode, selectedSplitMembers, splitConfig, editingExpense, DRAFT_KEY, persistentDraft, payerMode, multiPayerShares, selectedCurrency, location, receiptItems, receiptTax, receiptTip, receiptDiscount]);

  const handleDiscardDraft = () => {
    removeDraft();
    setTitle('');
    setAmount('');
    setCategory(categories[0]?.id || '');
    setDate(getTodayDateString());
    setPayer(
      resolveDefaultExpensePayerId(visibleMembers, {
        currentMemberId,
        fallbackToFirstMember: true,
      }) || ''
    );
    setSplitMode('equal');
    setIsDraftRestored(false);
    triggerHaptic('light');
  };

  // Feature Flags & Role Governance
  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);
  const enableGeotagging = isFeatureEnabled('enableGeotagging');
  const enableAdvancedLocationSearch = true;
  const enableAdvancedSplits = isFeatureEnabled('enableAdvancedSplits');
  const enableItemizedSplit = isFeatureEnabled('enableItemizedSplit');
  const enableReceiptOcr = isFeatureEnabled('enableReceiptOcr');
  const enableReceiptUpload = isFeatureEnabled('enableReceiptUpload');
  const enableExpensePhotoLinking = isFeatureEnabled('enableExpensePhotoLinking', { tripId: trip?.id });
  const enablePredictiveChips = isFeatureEnabled('enablePredictiveChips');
  const enableCategoryReorder = isFeatureEnabled('enableCategoryReorder', { tripId: trip?.id });
  // Local to the picker only -- `categories` itself stays in its original
  // order everywhere else in this file (default-category fallback logic
  // elsewhere relies on categories[0] meaning the untouched first category).
  const orderedPickerCategories = enableCategoryReorder ? getOrderedCategories(categories, trip?.categoryOrder) : categories;
  const enableCloneLastExpense = isFeatureEnabled('enableCloneLastExpense', { tripId: trip?.id });
  const enableDuplicateDetector = isFeatureEnabled('enableDuplicateDetector');
  const enableVoiceInput = isFeatureEnabled('enableVoiceInput');
  const enableCurrencyFx = isFeatureEnabled('enableCurrencyFx', { tripId: trip?.id });
  const enableAutoCurrencyDetection = isFeatureEnabled('enableAutoCurrencyDetection', { tripId: trip?.id });
  const isHorizonUi = isFeatureEnabled('enableHorizonUi', { tripId: trip?.id });

  // Duplicate expense detection
  const expenses = useTripStore((s) => s.expenses);
  const allTripExpenses = useMemo(() => expenses.filter((e) => e.tripId === trip?.id), [expenses, trip?.id]);

  // Contextual smart quick-chips (time of day + frequent trip items)
  const predictiveChips = useMemo(() => {
    if (!enablePredictiveChips) return [];
    return getPredictiveQuickChips(categories, allTripExpenses);
  }, [enablePredictiveChips, categories, allTripExpenses]);

  const lastExpense = useMemo(
    () => getLatestNonSettlementExpense(allTripExpenses, trip?.id),
    [allTripExpenses, trip?.id]
  );

  const applyLastExpense = () => {
    if (!lastExpense) return;
    triggerHaptic('light');
    setTitle(lastExpense.title);
    setAmount(String(lastExpense.amount));
    if (categories.some((c) => c.id === lastExpense.category)) setCategory(lastExpense.category);
    setDate(getTodayDateString());
    if (visibleMembers.some((m) => m.id === lastExpense.paidBy)) setPayer(lastExpense.paidBy);
    setSplitMode(lastExpense.splitMode);
    const nextSplit: Record<string, boolean> = {};
    visibleMembers.forEach((m) => {
      nextSplit[m.id] = lastExpense.splitMemberIds.includes(m.id);
    });
    setSelectedSplitMembers(nextSplit);
    const nextConfig: Record<string, string> = {};
    if (lastExpense.splitConfig) {
      Object.entries(lastExpense.splitConfig).forEach(([id, val]) => {
        nextConfig[id] = String(val);
      });
    }
    setSplitConfig(nextConfig);
  };

  // Snapshot initial expense IDs on mount so we never match against newly submitted/optimistic items
  const initialExpenseIdsRef = useRef<Set<string> | null>(null);
  if (!initialExpenseIdsRef.current) {
    initialExpenseIdsRef.current = new Set(allTripExpenses.map((e) => e.id));
  }

  const duplicateMatch = useMemo(() => {
    if (!enableDuplicateDetector) return null;
    if (isSubmitting || editingExpense || !parseFloat(amount) || parseFloat(amount) <= 0) return null;
    return detectDuplicateExpense(
      {
        amount: parseFloat(amount),
        currency: selectedCurrency,
        title: title.trim(),
        date,
        categoryId: category,
        paidById: payer,
      },
      allTripExpenses.filter((e) => initialExpenseIdsRef.current?.has(e.id)),
      categories,
      visibleMembers
    );
  }, [enableDuplicateDetector, amount, selectedCurrency, title, date, category, payer, editingExpense, allTripExpenses, categories, visibleMembers, isSubmitting]);

  const duplicateExpense = duplicateMatch?.matchedExpense || null;

  // Reset details expansion if the duplicate target changes
  useEffect(() => {
    setShowDuplicateDetails(false);
  }, [duplicateExpense?.id]);

  // Live conversion calculation & math evaluation
  const evaluatedMath = evaluateMathExpression(amount);
  const numericAmount = evaluatedMath !== null ? evaluatedMath : (parseFloat(amount) || 0);
  const currencyConversion = enableCurrencyFx && selectedCurrency !== baseCurrency && numericAmount > 0
    ? convertCurrency(numericAmount, selectedCurrency, baseCurrency, trip?.fxConfig?.customRates)
    : null;

  const [isReceiptScannerOpen, setIsReceiptScannerOpen] = useState(false);

  // One-time nudge toward the split presets, shown only on the first-ever
  // new expense a person creates — dismissed permanently after they see it
  // once (or use a preset), same plain-localStorage pattern App.tsx uses
  // for theme-pref rather than pulling in a store for one boolean.
  const [showPresetsTip, setShowPresetsTip] = useState(
    () => !editingExpense && !localStorage.getItem('expense-presets-tip-seen')
  );
  const dismissPresetsTip = () => {
    localStorage.setItem('expense-presets-tip-seen', '1');
    setShowPresetsTip(false);
  };

  // Geotagging
  const [locationLoading, setLocationLoading] = useState(false);
  const hasAttemptedGeoRef = useRef(false);

  useEffect(() => {
    if (!editingExpense && enableGeotagging && !location && !hasAttemptedGeoRef.current) {
      hasAttemptedGeoRef.current = true;
      setLocationLoading(true);
      captureCurrentExpenseLocation()
        .then((loc) => {
          if (loc) setLocation(loc);
        })
        .finally(() => setLocationLoading(false));
    }
  }, [editingExpense, enableGeotagging, location]);

  // Currency suggestion -- reuses the coordinates Geotagging already
  // captured above rather than requesting device location a second time.
  const [detectedCurrency, setDetectedCurrency] = useState<string | null>(null);
  const [currencyChipDismissed, setCurrencyChipDismissed] = useState(false);

  useEffect(() => {
    if (editingExpense || !enableAutoCurrencyDetection || !location || detectedCurrency) return;
    let cancelled = false;
    detectCurrencyFromLocation(location.lat, location.lng).then((currency) => {
      if (!cancelled && currency) setDetectedCurrency(currency);
    });
    return () => {
      cancelled = true;
    };
  }, [editingExpense, enableAutoCurrencyDetection, location, detectedCurrency]);

  const sheetRef = useRef<HTMLElement>(null);
  const amountInputRef = useRef<HTMLInputElement>(null);

  useFocusTrap(sheetRef, true, true, onCancel);

  useEffect(() => {
    // Automatically focus and select the amount field on open so the user can immediately type
    const timer = setTimeout(() => {
      if (amountInputRef.current) {
        amountInputRef.current.focus();
        amountInputRef.current.select();
      } else {
        sheetRef.current?.focus();
      }
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  // Backdrop click only dismisses while the form is still untouched — once
  // the user has entered anything, a stray tap outside the sheet shouldn't
  // silently discard it (use the explicit Close/Cancel buttons instead).
  const isFormEmpty =
    !title.trim() &&
    !amount &&
    !receiptImage &&
    !location &&
    Object.keys(splitConfig).length === 0;

  // Web only: a reload or tab close would silently drop a half-filled new
  // expense (native shells have no unload prompt). Skipped when the
  // persistent draft flag is on — the draft already survives a reload.
  const hasUnsavedNewExpense = !editingExpense && !isFormEmpty && !isSubmitting && !persistentDraft;
  useEffect(() => {
    if (Capacitor.isNativePlatform() || !hasUnsavedNewExpense) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedNewExpense]);

  // Derived Splits States
  const splitSelectedIds = Object.keys(selectedSplitMembers)
    .filter((id) => selectedSplitMembers[id])
    .filter((id) => visibleMembers.some((m) => m.id === id));

  const splitConfigSum = splitSelectedIds.reduce(
    (sum, id) => sum + (parseFloat(splitConfig[id] || '') || 0),
    0
  );

  const itemizedBreakdownResult = useMemo(() => {
    return calculateItemizedBreakdown(receiptItems, receiptTax, receiptTip, receiptDiscount, splitSelectedIds);
  }, [receiptItems, receiptTax, receiptTip, receiptDiscount, splitSelectedIds]);

  const splitConfigTarget = splitMode === 'percentage' ? 100 : splitMode === 'exact' ? (parseFloat(amount) || 0) : null;
  const splitConfigMatches = splitConfigTarget === null || Math.abs(splitConfigSum - splitConfigTarget) < 0.02;

  // Handlers
  const handleApplyQuickFill = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!quickInput.trim()) return;
    const parsed = parseQuickExpense(quickInput, categories, allTripExpenses, visibleMembers, currentMemberId);
    if (parsed) {
      triggerHaptic('medium');
      if (parsed.amount !== null && parsed.amount > 0) {
        setAmount(String(parsed.amount));
      }
      if (parsed.currency && POPULAR_CURRENCIES.some((c) => c.code === parsed.currency)) {
        setSelectedCurrency(parsed.currency);
      }
      if (parsed.title) {
        setTitle(parsed.title);
      }
      if (parsed.categoryId) {
        setCategory(parsed.categoryId);
        setAutoSelectedCategoryName(parsed.categoryName || null);
      }
      if (parsed.paidById) {
        setPayer(parsed.paidById);
      }
      setQuickInput('');
      setShowQuickFill(false);
    }
  };

  const handleReceiptFileChangeLocal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReceiptProcessing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setReceiptImage(dataUrl);
      const parsed = parseReceiptText(file.name.replace(/[-_.]/g, ' '));
      if (parsed.amount || parsed.merchant) {
        setOcrSuggestion(parsed);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not process that image. Try a different photo.';
      setFormError(msg);
    } finally {
      setReceiptProcessing(false);
    }
  };

  const handleNativeCameraCapture = async () => {
    setReceiptProcessing(true);
    try {
      const photo = await Camera.getPhoto({
        quality: 90,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
      });
      if (photo.dataUrl) {
        const compressed = await compressDataUrlToDataUrl(photo.dataUrl);
        setReceiptImage(compressed);
      }
    } catch (err) {
      // The Capacitor Camera plugin rejects with this exact message (both
      // iOS and Android) when the user backs out of the picker — that's
      // not an error state, leave receiptImage as-is. Anything else
      // (permission denial, hardware/decode error) is a real failure.
      const message = err instanceof Error ? err.message : '';
      if (message !== 'User cancelled photos app') {
        setFormError('Could not process that image. Try a different photo.');
      }
    } finally {
      setReceiptProcessing(false);
    }
  };

  const handleApplyGroupToSplitLocal = (memberIds: string[], checked: boolean) => {
    const updatedConfig = { ...splitConfig };
    if (checked) {
      const updatedSelection: Record<string, boolean> = {};
      visibleMembers.forEach((m) => {
        const inGroup = memberIds.includes(m.id);
        updatedSelection[m.id] = inGroup;
        if (!inGroup) delete updatedConfig[m.id];
      });
      setSelectedSplitMembers(updatedSelection);
    } else {
      const updatedSelection = { ...selectedSplitMembers };
      memberIds.forEach((id) => {
        updatedSelection[id] = false;
        delete updatedConfig[id];
      });
      setSelectedSplitMembers(updatedSelection);
    }
    setSplitConfig(updatedConfig);
  };

  const applyPresetEqualAll = () => {
    triggerHaptic('light');
    dismissPresetsTip();
    const allChecked: Record<string, boolean> = {};
    visibleMembers.forEach((m) => { allChecked[m.id] = true; });
    setSelectedSplitMembers(allChecked);
    setSplitConfig({});
    setSplitMode('equal');
  };

  const applyPresetPayerFiftyGroup = () => {
    triggerHaptic('medium');
    dismissPresetsTip();
    if (!payer) return;
    const allChecked: Record<string, boolean> = {};
    const newConfig: Record<string, string> = {};
    const otherMembers = visibleMembers.filter((m) => m.id !== payer);
    allChecked[payer] = true;
    newConfig[payer] = '50';
    if (otherMembers.length > 0) {
      const sharePerOther = (50 / otherMembers.length).toFixed(1);
      otherMembers.forEach((m) => {
        allChecked[m.id] = true;
        newConfig[m.id] = sharePerOther;
      });
    }
    setSelectedSplitMembers(allChecked);
    setSplitConfig(newConfig);
    setSplitMode('percentage');
  };

  const applyPresetOnlyPayer = () => {
    triggerHaptic('warning');
    dismissPresetsTip();
    if (!payer) return;
    const selection: Record<string, boolean> = { [payer]: true };
    setSelectedSplitMembers(selection);
    setSplitConfig({});
    setSplitMode('equal');
  };

  const applyPresetExcludePayer = () => {
    triggerHaptic('medium');
    dismissPresetsTip();
    if (!payer) return;
    const selection: Record<string, boolean> = {};
    visibleMembers.forEach((m) => {
      selection[m.id] = m.id !== payer;
    });
    setSelectedSplitMembers(selection);
    setSplitConfig({});
    setSplitMode('equal');
  };

  useEffect(() => {
    let mounted = true;
    isSpeechRecognitionSupported().then((supported) => {
      if (mounted) setSpeechSupported(supported);
    });
    return () => {
      mounted = false;
      recognitionRef.current?.stop();
    };
  }, []);

  const handleToggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    if (!speechSupported) return;
    triggerHaptic('light');

    const controller = startSpeechRecognition({
      language: 'en-IN',
      continuous: false,
      maxAlternatives: 3,
      silenceTimeoutMs: 2200,
      onStart: () => setIsListening(true),
      onResult: (payload) => {
        const candidates = payload.alternatives && payload.alternatives.length > 0
          ? payload.alternatives
          : [payload.transcript];

        const best = pickBestQuickExpenseParse(
          candidates,
          categories,
          allTripExpenses,
          visibleMembers,
          currentMemberId
        );

        const chosenTranscript = best?.bestTranscript || payload.transcript;
        const parsed = best?.parsed || parseQuickExpense(chosenTranscript, categories, allTripExpenses, visibleMembers, currentMemberId);

        if (parsed) {
          if (parsed.title) {
            setTitle(parsed.title);
          }
          if (parsed.amount && parsed.amount > 0) {
            setAmount(String(parsed.amount));
          }
          if (parsed.categoryId) {
            setCategory(parsed.categoryId);
            const foundCat = categories.find((c) => c.id === parsed.categoryId);
            setAutoSelectedCategoryName(foundCat?.name || null);
          }
          if (parsed.paidById) {
            setPayer(parsed.paidById);
          }
          if (parsed.date) {
            setDate(parsed.date);
          }
          triggerHaptic('success');
        } else {
          setTitle(chosenTranscript);
          const suggested = autoSuggestCategory(chosenTranscript, categories, allTripExpenses);
          if (suggested) {
            setCategory(suggested);
            const foundCat = categories.find((c) => c.id === suggested);
            setAutoSelectedCategoryName(foundCat?.name || null);
          }
        }
      },
      onError: () => setIsListening(false),
      onEnd: () => setIsListening(false),
    });

    recognitionRef.current = controller;
  };

  const handleSubmitLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || honeypotVal) return;
    const resolvedAmt = evaluateMathExpression(amount) ?? parseFloat(amount);
    const amountVal = resolvedAmt;
    if (isNaN(amountVal) || amountVal <= 0) {
      setFormError('Please enter a valid amount greater than 0.');
      return;
    }

    if (!title.trim()) {
      setFormError('Please enter a title for the expense.');
      return;
    }

    if (splitSelectedIds.length === 0) {
      setFormError('Please select at least one member to split the expense with.');
      return;
    }

    if (splitMode !== 'itemized' && !splitConfigMatches) {
      const modeLabel = splitMode === 'percentage' ? 'percentages' : 'exact amounts';
      const targetLabel = splitMode === 'percentage' ? '100%' : `${currencySymbol} ${amountVal.toFixed(2)}`;
      setFormError(`Split ${modeLabel} sum (${splitConfigSum.toFixed(2)}) must equal ${targetLabel}.`);
      return;
    }

    let finalItemizedConfig: ItemizedReceiptConfig | undefined = undefined;
    if (splitMode === 'itemized') {
      if (receiptItems.length === 0) {
        setFormError('Please add at least one item to the itemized receipt breakdown.');
        return;
      }
      finalItemizedConfig = {
        items: receiptItems.map((item) => ({
          ...item,
          assignedMemberIds: item.assignedMemberIds.length > 0 ? item.assignedMemberIds : splitSelectedIds,
        })),
        tax: parseFloat(receiptTax) || undefined,
        tip: parseFloat(receiptTip) || undefined,
        discount: parseFloat(receiptDiscount) || undefined,
      };
    }

    setFormError('');

    const numberedConfig: Record<string, number> = {};
    if (splitMode === 'percentage' || splitMode === 'exact' || splitMode === 'custom') {
      splitSelectedIds.forEach((id) => {
        numberedConfig[id] = parseFloat(splitConfig[id] || '') || 0;
      });
    }
    const finalSplitConfig = splitConfigForSave(splitMode, numberedConfig, editingExpense?.splitConfig);

    setIsSubmitting(true);
    try {
      // Amount is always persisted in the trip's base currency -- every
      // other total/balance/settlement calc assumes that. If the user
      // picked a different currency, convert now rather than trusting them
      // to have clicked "Use {base}" first (that button was the only path
      // to a correct save; forgetting it silently saved the foreign number
      // as if it were base-currency).
      const finalAmount = selectedCurrency !== baseCurrency && currencyConversion
        ? currencyConversion.convertedAmount
        : amountVal;

      let finalPaidBy = payer;
      let finalPaidByShares: Record<string, number> | undefined = undefined;

      const multiPayerActive = isFeatureEnabled('enableMultiPayerExpenses', { tripId: trip?.id });
      if (multiPayerActive && payerMode === 'multiple') {
        const parsedPayers: Record<string, number> = {};
        let totalMultiPaid = 0;
        Object.entries(multiPayerShares).forEach(([id, val]) => {
          const num = parseFloat(val);
          if (!isNaN(num) && num > 0.005) {
            parsedPayers[id] = Number(num.toFixed(2));
            totalMultiPaid += parsedPayers[id];
          }
        });

        if (Object.keys(parsedPayers).length === 0) {
          setFormError('Please allocate payment amounts for at least one member.');
          return;
        }

        if (Math.abs(totalMultiPaid - amountVal) > 0.02) {
          setFormError(`Multi-payer sum (${currencySymbol} ${totalMultiPaid.toFixed(2)}) must equal total expense (${currencySymbol} ${amountVal.toFixed(2)}). Difference: ${currencySymbol} ${Math.abs(totalMultiPaid - amountVal).toFixed(2)}.`);
          return;
        }

        if (selectedCurrency !== baseCurrency && currencyConversion && amountVal > 0) {
          const ratio = finalAmount / amountVal;
          const baseShares: Record<string, number> = {};
          let allocatedBase = 0;
          const payerEntries = Object.entries(parsedPayers);
          payerEntries.forEach(([id, amt]) => {
            const inBase = Number((amt * ratio).toFixed(2));
            baseShares[id] = inBase;
            allocatedBase += inBase;
          });
          const diffBase = Number((finalAmount - allocatedBase).toFixed(2));
          if (diffBase !== 0 && payerEntries.length > 0) {
            const largestPayer = payerEntries.sort((a, b) => b[1] - a[1])[0][0];
            baseShares[largestPayer] = Number((baseShares[largestPayer] + diffBase).toFixed(2));
          }
          finalPaidByShares = baseShares;
        } else {
          finalPaidByShares = parsedPayers;
        }

        const sortedPayers = Object.entries(parsedPayers).sort((a, b) => b[1] - a[1]);
        finalPaidBy = sortedPayers[0][0];
      }

      const res = await onSave({
        title: title.trim(),
        amount: finalAmount,
        currency: selectedCurrency,
        category,
        date,
        paidBy: finalPaidBy,
        paidByShares: finalPaidByShares,
        splitMode,
        splitMemberIds: splitSelectedIds,
        splitConfig: finalSplitConfig,
        itemizedConfig: finalItemizedConfig,
        receiptImage: receiptImage || undefined,
        location: location || null,
        excludeFromTotals: !countInTotals ? true : undefined,
      });

      if (!res.success && res.error) {
        setFormError(res.error);
      } else if (res.success) {
        removeDraft();
        if (
          !editingExpense &&
          trip?.id &&
          useTripStore.getState().isFeatureEnabled('enableRememberDefaultSplit', { tripId: trip.id })
        ) {
          saveDefaultSplit(trip.id, {
            splitMode,
            splitMemberIds: splitSelectedIds,
            splitConfig: finalSplitConfig,
          });
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Single classification for where formError renders, so amount/title
  // validation failures show once near their field instead of duplicating
  // at the bottom -- any error that isn't specifically about amount or
  // title (split sum, membership, API errors) falls through to the
  // bottom banner.
  const isAmountFormError = Boolean(formError) && (!amount || numericAmount <= 0);
  const isTitleFormError = Boolean(formError) && !isAmountFormError && !title.trim() && numericAmount > 0;
  const isGeneralFormError = Boolean(formError) && !isAmountFormError && !isTitleFormError;

  // enableCompactExpenseForm: amount, title, payer and split stay up top;
  // category, date, place, receipt and extra photos move under "More details".
  // Each section is built once here and placed in either layout below.
  const compactForm = isFeatureEnabled('enableCompactExpenseForm', { tripId: trip?.id });
  const calmDesk = isFeatureEnabled('enableWebCalmDesk', { tripId: trip?.id });
  const categoryField = (
    <>
      <fieldset className="form-group">
        <legend className="form-label">Category</legend>
        <div className="badge-row">
          {orderedPickerCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`category-badge${category === c.id ? ' active' : ''}`}
              onClick={() => setCategory(c.id)}
              aria-pressed={category === c.id}
            >
              <CategoryIcon categoryId={c.id} fallbackEmoji={c.icon} size={15} />
              {c.name}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
  const dateLocationFields = (
    <>
      <div className="form-group">
        <label className="form-label" htmlFor="expense-date">Date</label>
        <input
          id="expense-date"
          type="date"
          className="input-field"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      {/* Hidden entirely when the trip's Geotag Expenses setting is off and
          there's no pre-existing location to display/remove — this is the
          only thing that can trigger a location-permission prompt, so
          keeping it out of the DOM keeps that prompt from ever firing
          unless the setting is on, advanced search is on, or the user
          explicitly tagged a location. */}
      {(enableGeotagging || enableAdvancedLocationSearch || location) && (
        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: 'var(--primary-accent)', display: 'flex', alignItems: 'center' }}><IconMapPin size={15} /></span> Location
            </span>
            {enableGeotagging && !location && !locationLoading && (
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '2px var(--space-2)', fontSize: 'var(--text-xs)', color: 'var(--primary-accent)', borderColor: 'color-mix(in srgb, var(--primary-accent) 30%, transparent)' }}
                onClick={async () => {
                  setLocationLoading(true);
                  const loc = await captureCurrentExpenseLocation();
                  if (loc) setLocation(loc);
                  setLocationLoading(false);
                }}
              >
                + Tag Location
              </button>
            )}
          </div>

          {locationLoading ? (
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 0' }}>
              <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '50%', border: '2px solid var(--primary-accent)', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
              Fetching GPS coordinates...
            </div>
          ) : location ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                padding: '6px var(--space-3)',
                borderRadius: 'var(--border-radius-pill)',
                background: 'rgba(23,182,166,0.08)',
                border: '1px solid rgba(23,182,166,0.28)',
                fontSize: 'var(--text-sm)',
                color: 'var(--text-primary)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}><IconMapPin size={13} /> {location.placeName || `${location.lat.toFixed(3)}, ${location.lng.toFixed(3)}`}</span>
              <button
                type="button"
                className="dismiss-glyph-btn"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: 'var(--text-md)',
                  lineHeight: 1,
                }}
                onClick={() => setLocation(null)}
                title="Remove location"
                aria-label="Remove location"
              >
                &times;
              </button>
            </div>
          ) : (
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
              No GPS location attached.
            </div>
          )}
        </div>
      )}
    </>
  );
  const receiptFields = (
    <>
      {/* Receipt & Travel Polaroid Attachment */}
      {(enableReceiptUpload || !!receiptImage) && (
        <div style={{ marginTop: 'var(--space-4)', paddingTop: '14px', borderTop: '1px dashed var(--border-color)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>
              <IconCamera size={14} className="text-icon" />Receipt / Travel Photo
            </span>
            {receiptImage && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setReceiptImage('');
                }}
                style={{ background: 'none', border: 'none', color: 'var(--color-danger)', fontSize: 'var(--text-xs)', fontWeight: 600, cursor: 'pointer' }}
              >
                Remove Photo
              </button>
            )}
          </div>

          {receiptImage ? (
            <div
              style={{
                position: 'relative',
                width: '100px',
                height: '100px',
                borderRadius: 'var(--border-radius-sm)',
                overflow: 'hidden',
                border: '2px solid var(--primary-accent)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              }}
            >
              <img src={receiptImage} alt="Receipt preview" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            </div>
          ) : Capacitor.isNativePlatform() ? (
            // Native apps use the Capacitor camera sheet (take or choose), same
            // as the old second receipt control this section now replaces.
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: 'var(--space-2) 14px', fontSize: 'var(--text-sm)' }}
              onClick={handleNativeCameraCapture}
              disabled={receiptProcessing}
            >
              {receiptProcessing ? 'Compressing…' : 'Take or Choose Photo'}
            </button>
          ) : (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: 'var(--space-2) 14px',
                borderRadius: 'var(--border-radius-sm)',
                border: '1.5px dashed var(--border-color)',
                background: 'var(--bg-surface-hover)',
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
                color: 'var(--text-primary)',
                cursor: 'pointer',
                transition: 'background 0.2s ease',
              }}
            >
              <input
                type="file"
                accept="image/*"
                onChange={handleReceiptFileChangeLocal}
                style={{ display: 'none' }}
                disabled={receiptProcessing}
              />
              <span>{receiptProcessing ? '⏳ Compressing...' : '＋ Attach Photo / Bill'}</span>
            </label>
          )}
        </div>
      )}

      {/* Extra photos -- only once the expense has a stable id to attach to */}
      {editingExpense && enableExpensePhotoLinking && (
        <div style={{ marginTop: 'var(--space-4)', paddingTop: '14px', borderTop: '1px dashed var(--border-color)' }}>
          <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>
            <IconImage size={14} className="text-icon" />More Photos
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            {(editingExpense.photoPaths || []).map((path) => (
              <div
                key={path}
                style={{
                  position: 'relative',
                  width: '72px',
                  height: '72px',
                  borderRadius: 'var(--border-radius-sm)',
                  overflow: 'hidden',
                  border: '1px solid var(--border-color)',
                }}
              >
                {extraPhotoUrls[path] ? (
                  <img src={extraPhotoUrls[path]} alt="Trip photo" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--text-lg)', opacity: 0.5 }}>⏳</div>
                )}
                <button
                  type="button"
                  onClick={() => { triggerHaptic('light'); handleRemoveExtraPhoto(path); }}
                  aria-label="Remove photo"
                  style={{
                    position: 'absolute',
                    top: '2px',
                    right: '2px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    border: 'none',
                    background: 'rgba(0,0,0,0.6)',
                    color: '#fff',
                    fontSize: 'var(--text-xs)',
                    lineHeight: 1,
                    cursor: 'pointer',
                  }}
                >
                  <IconX size={14} />
                </button>
              </div>
            ))}
            <label
              style={{
                width: '72px',
                height: '72px',
                borderRadius: 'var(--border-radius-sm)',
                border: '1.5px dashed var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '20px',
                color: 'var(--text-muted)',
              }}
            >
              <input
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handleExtraPhotoFileChange}
                disabled={extraPhotoUploading}
              />
              {extraPhotoUploading ? '⏳' : '＋'}
            </label>
          </div>
        </div>
      )}
    </>
  );
  const moreDetailsPreview = [
    categories.find((c) => c.id === category)?.name,
    date === getTodayDateString() ? 'Today' : date,
    location ? 'Place' : null,
    receiptImage ? 'Receipt' : null,
  ].filter(Boolean).join(' · ');

  const useHorizonAdd = isHorizonUi && !editingExpense && !horizonDetails;
  if (useHorizonAdd) {
    const sym = getCurrencySymbol(selectedCurrency);
    const equalShare =
      splitMode === 'equal' && numericAmount > 0 && splitSelectedIds.length > 0
        ? numericAmount / splitSelectedIds.length
        : null;
    const saveLabel =
      equalShare != null && splitSelectedIds.length > 1
        ? `Save · ${formatAmount(equalShare, sym)} each`
        : 'Save';
    const payerMember = visibleMembers.find((m) => m.id === payer);
    /** Flutter-matched ActionChip labels. */
    const payerChipLabel =
      payerMode === 'multiple'
        ? 'Multiple payers'
        : !payerMember
          ? 'Who paid'
          : payerMember.id === currentMemberId
            ? 'You paid'
            : `${payerMember.name.split(/\s+/)[0] || payerMember.name} paid`;
    const splitCount = splitSelectedIds.length;
    const splitChipLabel =
      splitMode === 'equal'
        ? `Equal · ${splitCount}`
        : splitMode === 'custom'
          ? `Shares · ${splitCount}`
          : splitMode === 'exact'
            ? `Exact · ${splitCount}`
            : splitMode === 'percentage'
              ? `% · ${splitCount}`
              : 'Split';
    const eachText = equalShare != null ? `${formatAmount(equalShare, sym)} each` : null;
    const splitSentence =
      splitMode === 'equal'
        ? `Split equally (${splitCount})`
        : splitMode === 'custom'
          ? `Split by shares (${splitCount})`
          : splitMode === 'exact'
            ? `Exact split (${splitCount})`
            : splitMode === 'percentage'
              ? `Split by % (${splitCount})`
              : `Custom split (${splitCount})`;
    const paidBySentence =
      payerMode === 'multiple' || !payerMember
        ? payerChipLabel
        : payerMember.id === currentMemberId
          ? 'Paid by You'
          : `Paid by ${payerMember.name}`;
    const sharePreview =
      splitCount <= 1
        ? null
        : calmDesk
          ? [paidBySentence, splitSentence, eachText].filter(Boolean).join(' · ')
          : eachText;
    const openSplit = () => {
      triggerHaptic('light');
      if (splitMode === 'itemized') setHorizonDetails(true);
      else setShowHorizonSplit(true);
    };
    const dateChipLabel = (() => {
      const d = new Date(`${date}T00:00:00`);
      if (Number.isNaN(d.getTime())) return date;
      const short = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return date === getTodayDateString() ? `Today, ${short}` : short;
    })();
    const subLine = currencyConversion
      ? `≈ ${formatAmount(currencyConversion.convertedAmount, getCurrencySymbol(baseCurrency))} · ${baseCurrency}`
      : null;

    // One notice at a time on the short screen; a likely duplicate outranks a restored draft.
    const horizonNotice: HorizonFormNotice | null = !compactForm
      ? null
      : duplicateExpense && ignoredDuplicateId !== duplicateExpense.id
        ? {
            tone: 'warning',
            message: `Possible duplicate: ${duplicateExpense.title}, ${formatAmount(duplicateExpense.amount, currencySymbol).replace(/ /g, '\u00a0')} on ${duplicateExpense.date}.`,
            actionLabel: 'Not a duplicate',
            onAction: () => {
              triggerHaptic('light');
              setIgnoredDuplicateId(duplicateExpense.id);
            },
          }
        : isDraftRestored
          ? { tone: 'info', message: 'Restored your unsaved draft.', actionLabel: 'Discard', onAction: handleDiscardDraft }
          : null;

    const handleHorizonKey = (k: string) => {
      triggerHaptic('light');
      setAmount((prev) => {
        if (k === 'back') return prev.slice(0, -1);
        if (k === '.') {
          if (prev.includes('.')) return prev;
          return prev === '' ? '0.' : `${prev}.`;
        }
        if (prev.includes('.') && (prev.split('.')[1]?.length ?? 0) >= 2) return prev;
        return prev === '0' ? k : `${prev}${k}`;
      });
      if (formError) setFormError('');
    };

    const horizonModes = [
      { id: 'equal', label: 'Equal' },
      ...((enableAdvancedSplits || splitMode === 'custom' || splitMode === 'exact' || splitMode === 'percentage')
        ? [
            { id: 'custom', label: 'Shares' },
            { id: 'exact', label: 'Exact' },
            { id: 'percentage', label: '%' },
          ]
        : []),
    ];
    let splitWarning: string | null = null;
    if ((splitMode === 'exact' || splitMode === 'percentage') && !splitConfigMatches) {
      const target = splitConfigTarget ?? 0;
      const gap = Math.abs(target - splitConfigSum);
      const gapText =
        splitMode === 'percentage'
          ? `${gap.toFixed(gap % 1 === 0 ? 0 : 1)}%`
          : `${formatAmount(gap, sym)}`;
      splitWarning = target >= splitConfigSum ? `${gapText} left to assign` : `${gapText} over assigned`;
    }
    const amountShown =
      numericAmount > 0 ? `${formatAmount(numericAmount, sym)}` : '';
    const splitTitle = amountShown ? `Split ${amountShown}` : 'Split between';
    const needsSplitInput = splitMode === 'custom' || splitMode === 'exact' || splitMode === 'percentage';

    return (
      <div className="modal-backdrop" onClick={isFormEmpty ? onCancel : undefined}>
        <div
          ref={sheetRef as React.RefObject<HTMLDivElement>}
          tabIndex={-1}
          className="modal-sheet expense-form-sheet horizon-expense-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-form-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none', height: 0, overflow: 'hidden' }} aria-hidden="true">
            <input
              type="text"
              name="expense_vendor_code_security"
              tabIndex={-1}
              autoComplete="off"
              value={honeypotVal}
              onChange={(e) => setHoneypotVal(e.target.value)}
            />
          </div>
          {showHorizonSplit ? (
            <HorizonSplitPanel
              title={splitTitle}
              modes={horizonModes}
              mode={splitMode === 'itemized' ? 'equal' : splitMode}
              onMode={(id) => {
                triggerHaptic('light');
                setSplitMode(id as SplitMode);
              }}
              members={visibleMembers.map((m) => ({
                id: m.id,
                name: m.id === currentMemberId ? 'You' : m.name,
                selected: !!selectedSplitMembers[m.id],
                shareLabel: equalShare != null ? `${formatAmount(equalShare, sym)}` : null,
                configValue: splitConfig[m.id] || '',
              }))}
              onToggle={(id) => {
                triggerHaptic('light');
                setSelectedSplitMembers((prev) => ({ ...prev, [id]: !prev[id] }));
              }}
              onConfig={(id, value) => {
                setSplitConfig((prev) => ({ ...prev, [id]: value }));
              }}
              warning={splitWarning}
              canFinish={splitSelectedIds.length > 0 && !splitWarning}
              needsInput={needsSplitInput}
              onReset={applyPresetEqualAll}
              onFinish={() => setShowHorizonSplit(false)}
              onBack={() => setShowHorizonSplit(false)}
            />
          ) : (
            <HorizonAmountFirst
              symbol={sym}
              amountText={amount}
              calmDesk={calmDesk}
              title={title}
              onTitleChange={(v) => {
                setTitle(v);
                if (formError) setFormError('');
              }}
              categoryChips={categories.map((c) => ({
                id: c.id,
                label: shortCategoryLabel(c.name),
                active: c.id === category,
                icon: <CategoryIcon categoryId={c.id} size={14} />,
                onClick: () => {
                  triggerHaptic('light');
                  setCategory(c.id);
                },
              }))}
              onCategoryMore={() => {
                triggerHaptic('light');
                setHorizonPick('category');
              }}
              sharePreview={sharePreview}
              onAdjustSplit={calmDesk && splitCount > 1 ? openSplit : undefined}
              chips={[
                {
                  key: 'horizon-chip-payer',
                  fieldLabel: 'Paid by',
                  label: payerChipLabel,
                  icon: <IconUser size={16} />,
                  onClick: () => {
                    triggerHaptic('light');
                    if (payerMode === 'multiple') setHorizonDetails(true);
                    else setHorizonPick('payer');
                  },
                },
                {
                  key: 'horizon-chip-split',
                  fieldLabel: 'Split',
                  label: splitChipLabel,
                  icon: (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M14 4l6 6m0-6l-6 6M10 20l-6-6m0 6l6-6M12 2v8.5M12 13.5V22"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ),
                  onClick: openSplit,
                },
                ...(calmDesk
                  ? [
                      {
                        key: 'horizon-chip-date',
                        label: dateChipLabel,
                        secondary: true,
                        onClick: () => {
                          triggerHaptic('light');
                          const input = dateInputRef.current;
                          if (!input) return;
                          try {
                            input.showPicker();
                          } catch {
                            setHorizonDetails(true);
                          }
                        },
                      },
                    ]
                  : []),
                ...(enableReceiptUpload
                  ? [
                      {
                        key: 'horizon-chip-receipt',
                        label: receiptImage ? 'Receipt attached' : 'Add receipt',
                        secondary: true,
                        onClick: () => {
                          triggerHaptic('light');
                          setHorizonDetails(true);
                        },
                      },
                    ]
                  : []),
                ...(calmDesk && onCloneLast
                  ? [
                      {
                        key: 'horizon-chip-clone',
                        label: 'Clone last',
                        secondary: true,
                        onClick: () => {
                          triggerHaptic('light');
                          onCloneLast();
                        },
                      },
                    ]
                  : []),
              ]}
              onKey={handleHorizonKey}
              saveLabel={saveLabel}
              onSave={() => {
                void handleSubmitLocal({ preventDefault() {} } as React.FormEvent);
              }}
              onMore={() => {
                triggerHaptic('light');
                setHorizonDetails(true);
              }}
              onCancel={onCancel}
              subLine={subLine}
              notice={horizonNotice}
              error={formError || null}
              saving={isSubmitting}
            />
          )}
          <input
            ref={dateInputRef}
            type="date"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
          />
          {horizonPick ? (
            <div className="horizon-pick-sheet" role="dialog" aria-modal="true">
              <div className="horizon-pick-sheet-scrim" onClick={() => setHorizonPick(null)} />
              <div className="horizon-pick-sheet-panel">
                <h3 className="horizon-pick-sheet-title">
                  {horizonPick === 'category' ? 'Pick a category' : 'Who paid?'}
                </h3>
                <ul className="horizon-pick-sheet-list">
                  {horizonPick === 'category'
                    ? orderedPickerCategories.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            className={`horizon-pick-sheet-item${c.id === category ? ' selected' : ''}`}
                            onClick={() => {
                              triggerHaptic('light');
                              setCategory(c.id);
                              setHorizonPick(null);
                            }}
                          >
                            <CategoryIcon categoryId={c.id} size={18} />
                            <span>{c.name}</span>
                            {c.id === category ? <IconCheck size={16} /> : null}
                          </button>
                        </li>
                      ))
                    : visibleMembers.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            className={`horizon-pick-sheet-item${m.id === payer ? ' selected' : ''}`}
                            data-testid={`horizon-payer-${m.id}`}
                            onClick={() => {
                              triggerHaptic('light');
                              setPayer(m.id);
                              setHorizonPick(null);
                            }}
                          >
                            <span>{m.id === currentMemberId ? 'You' : m.name}</span>
                            {m.id === payer ? <IconCheck size={16} /> : null}
                          </button>
                        </li>
                      ))}
                </ul>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={isFormEmpty ? onCancel : undefined}>
      <form
        ref={sheetRef as React.RefObject<HTMLFormElement>}
        tabIndex={-1}
        className="modal-sheet expense-form-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-form-title"
        onSubmit={handleSubmitLocal}
        onClick={(e) => e.stopPropagation()}
      >
      {/* Honeypot field for automated bot trap */}
      <div style={{ position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none', height: 0, overflow: 'hidden' }} aria-hidden="true">
        <input
          type="text"
          name="expense_vendor_code_security"
          tabIndex={-1}
          autoComplete="off"
          value={honeypotVal}
          onChange={(e) => setHoneypotVal(e.target.value)}
        />
      </div>

      <div className="expense-form-scroll">
      <header className="app-header" style={{ margin: '-20px -20px 20px', paddingTop: 'max(20px, var(--safe-top, 0px))' }}>
        <div className="app-header-top">
          <div className="app-title-group">
            <span className="app-eyebrow">{trip?.name}</span>
            <h2 id="expense-form-title" className="app-logo" style={{ fontSize: 'var(--text-xl)', color: '#FFFFFF', viewTransitionName: editingExpense ? 'expense-shared-title' : undefined }}>{editingExpense ? 'Edit Expense' : 'New Expense'}</h2>
          </div>
          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '7px var(--space-2)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.1)', flexShrink: 0 }}
            aria-label="Close"
            title="Close"
            onClick={onCancel}
          >
            <IconClose size={16} className="icon-sm" />
          </button>
        </div>
      </header>

      {isDraftRestored && !editingExpense && (
        <div
          className="fade-in"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--border-radius-sm)',
            padding: '6px 10px',
            marginBottom: 'var(--space-3)',
            fontSize: 'var(--text-sm)',
            color: 'var(--text-secondary)',
          }}
        >
          <div className="u-row-6">
            <IconEdit size={13} style={{ color: 'var(--text-muted)' }} />
            <span>Restored unsaved draft from your last session</span>
          </div>
          <button
            type="button"
            onClick={handleDiscardDraft}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-danger)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 'var(--text-xs)',
              padding: '2px 6px',
            }}
          >
            Discard
          </button>
        </div>
      )}

      {!editingExpense && (
        <div style={{ marginBottom: '14px' }}>
          {!showQuickFill ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowQuickFill(true);
              }}
              className="pill-chip"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px var(--space-3)',
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
                background: 'rgba(var(--primary-accent-rgb, 59, 130, 246), 0.1)',
                color: 'var(--primary-accent)',
                border: '1px dashed var(--primary-accent)',
                borderRadius: 'var(--border-radius-lg)',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><IconSparkles size={14} /> Quick Fill</span>
              <span style={{ fontSize: 'var(--text-xs)', opacity: 0.8, fontWeight: 400 }}>e.g. "Dinner 1450 food" or "Uber 350"</span>
            </button>
          ) : (
            <div
              className="fade-in"
              style={{
                padding: '10px var(--space-3)',
                background: 'var(--bg-secondary)',
                borderRadius: 'var(--border-radius-md)',
                border: '1px solid var(--primary-accent)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-2)',
              }}
            >
              <div className="u-between">
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--primary-accent)', display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <IconZap size={14} className="text-icon" />Smart Quick Fill
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuickFill(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '2px' }}
                >
                  <IconClose size={14} />
                </button>
              </div>
              <div className="u-flex-gap-8">
                <input
                  type="text"
                  className="input-field"
                  style={{ fontSize: 'var(--text-sm)', padding: 'var(--space-2) 10px', flex: 1 }}
                  placeholder='e.g. "Dinner 1450 food" or "Uber to airport 420"'
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyQuickFill();
                    }
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  className="primary-btn"
                  style={{ padding: '0 14px', fontSize: 'var(--text-sm)', height: '38px', flexShrink: 0 }}
                  onClick={() => handleApplyQuickFill()}
                >
                  Fill
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="form-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <label className="form-label" style={{ margin: 0 }} htmlFor="expense-amount">
            Amount ({selectedCurrency})
          </label>
          <div className="u-row-6">
            {enableCurrencyFx ? (
              <button
                type="button"
                className="currency-pill-btn"
                style={{
                  fontSize: 'var(--text-xs)',
                  padding: '3px var(--space-2)',
                  borderRadius: 'var(--border-radius-sm)',
                  background: selectedCurrency !== baseCurrency ? 'var(--primary-accent)' : 'var(--bg-card-hover)',
                  color: selectedCurrency !== baseCurrency ? '#fff' : 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-1)'
                }}
                onClick={() => setShowCurrencyPicker(!showCurrencyPicker)}
                title="Change Currency"
              >
                <span>{getCurrencySymbol(selectedCurrency)}</span>
                <span>{selectedCurrency}</span>
              </button>
            ) : (
              <span
                style={{
                  fontSize: 'var(--text-xs)',
                  padding: '3px var(--space-2)',
                  borderRadius: 'var(--border-radius-sm)',
                  background: 'var(--bg-card-hover)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-1)'
                }}
              >
                <span>{getCurrencySymbol(selectedCurrency)}</span>
                <span>{selectedCurrency}</span>
              </span>
            )}
          </div>
        </div>

        <div className={`amount-hero ${formError && (!amount || numericAmount <= 0) ? 'amount-hero-error' : ''}`}>
          <span className="amount-hero-symbol">{getCurrencySymbol(selectedCurrency)}</span>
          <input
            id="expense-amount"
            ref={amountInputRef}
            type="text"
            inputMode="text"
            autoFocus
            className="amount-hero-input"
            placeholder="0.00"
            value={formatAmountDisplay(amount)}
            onChange={(e) => {
              const raw = e.target.value.replace(/,/g, '');
              if (/^[\d\s.+\-*/x()]*$/i.test(raw)) setAmount(raw);
              if (formError) setFormError('');
            }}
            onBlur={() => {
              if (/[+\-*/x()]/.test(amount)) {
                const evalVal = evaluateMathExpression(amount);
                if (evalVal !== null && evalVal >= 0) {
                  setAmount(String(evalVal));
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && /[+\-*/x()]/.test(amount)) {
                e.preventDefault();
                const evalVal = evaluateMathExpression(amount);
                if (evalVal !== null && evalVal >= 0) {
                  setAmount(String(evalVal));
                }
              }
            }}
          />
        </div>

        {detectedCurrency && !currencyChipDismissed && detectedCurrency !== selectedCurrency && (
          <div
            className="fade-in"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-2)',
              padding: '6px 10px',
              marginTop: 'var(--space-2)',
              marginBottom: 'var(--space-1)',
              borderRadius: 'var(--border-radius-sm)',
              background: 'rgba(15, 111, 99, 0.08)',
              border: '1px solid rgba(15, 111, 99, 0.25)',
              fontSize: 'var(--text-sm)',
            }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>
              Near a {detectedCurrency} location &mdash; use it instead?
            </span>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                className="pill-chip"
                style={{ fontSize: 'var(--text-xs)', padding: '3px var(--space-2)', borderRadius: 'var(--border-radius-sm)', border: 'none', background: 'var(--primary-accent)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => {
                  setSelectedCurrency(detectedCurrency);
                  setCurrencyChipDismissed(true);
                }}
              >
                Use {detectedCurrency}
              </button>
              <button
                type="button"
                style={{ fontSize: 'var(--text-xs)', padding: '3px var(--space-2)', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer' }}
                onClick={() => setCurrencyChipDismissed(true)}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {enableCurrencyFx && showCurrencyPicker && (
          <div className="fade-in" style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            marginTop: 'var(--space-2)',
            marginBottom: 'var(--space-1)',
            padding: 'var(--space-2)',
            background: 'var(--bg-secondary)',
            borderRadius: 'var(--border-radius-sm)',
            border: '1px solid var(--border-color)'
          }}>
            {POPULAR_CURRENCIES.map((c) => (
              <button
                key={c.code}
                type="button"
                className={`pill-chip ${selectedCurrency === c.code ? 'active' : ''}`}
                style={{
                  fontSize: 'var(--text-xs)',
                  padding: 'var(--space-1) var(--space-2)',
                  borderRadius: 'var(--border-radius-sm)',
                  border: '1px solid var(--border-color)',
                  background: selectedCurrency === c.code ? 'var(--primary-accent)' : 'var(--bg-primary)',
                  color: selectedCurrency === c.code ? '#fff' : 'var(--text-primary)',
                  cursor: 'pointer',
                  fontWeight: selectedCurrency === c.code ? 700 : 500
                }}
                onClick={() => {
                  setSelectedCurrency(c.code);
                  setShowCurrencyPicker(false);
                }}
              >
                {c.symbol} {c.code}
              </button>
            ))}
          </div>
        )}

        {/* Live Calculation Preview when user types math expression */}
        {/[+\-*/x()]/.test(amount) && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)', margin: 'var(--space-1) 0 10px' }}>
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: evaluatedMath !== null ? 'var(--primary-accent)' : 'var(--text-secondary)' }}>
              {evaluatedMath !== null ? `= ${getCurrencySymbol(selectedCurrency)} ${evaluatedMath.toFixed(2)}` : 'Incomplete calculation…'}
            </span>
            {evaluatedMath !== null && (
              <button
                type="button"
                className="secondary-btn"
                style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)', borderRadius: 'var(--border-radius-sm)' }}
                onClick={() => setAmount(String(evaluatedMath))}
              >
                <IconCheck size={14} className="text-icon" />Apply
              </button>
            )}
          </div>
        )}

        {/* Quick Amount Increment / Rounding Chips */}
        <div className="quick-amount-chips">
          {[10, 50, 100, 500].map((inc) => (
            <button
              key={inc}
              type="button"
              className="quick-amount-chip"
              onClick={() => {
                const current = numericAmount || 0;
                setAmount(String(Math.round((current + inc) * 100) / 100));
                if (formError) setFormError('');
              }}
            >
              +{inc}
            </button>
          ))}
          {numericAmount > 0 && Math.round(numericAmount) !== numericAmount && (
            <button
              type="button"
              className="quick-amount-chip"
              onClick={() => {
                const current = numericAmount || 0;
                setAmount(String(Math.ceil(current)));
              }}
            >
              Round ↑
            </button>
          )}
        </div>

        {/* Live Currency Conversion Ticker */}
        {currencyConversion && (
          <div className="form-fx-ticker fade-in" role="status" aria-live="polite">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <div className="u-row-6">
                <span style={{ fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.04em', opacity: 0.75, fontWeight: 600 }}>Trip Base Value</span>
                <span style={{ fontSize: 'var(--text-xs)', padding: '1px 5px', borderRadius: '4px', background: 'color-mix(in srgb, var(--primary-accent) 16%, transparent)', color: 'var(--primary-accent)', fontWeight: 700 }}>
                  1 {selectedCurrency} = {currencyConversion.rate} {baseCurrency}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-1)', fontSize: 'var(--text-md)', fontWeight: 800, color: 'var(--text-primary)' }}>
                <span>≈</span>
                <RollingNumber
                  value={currencyConversion.convertedAmount}
                  prefix={getCurrencySymbol(baseCurrency)}
                  decimals={2}
                />
                <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>{baseCurrency}</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'stretch' }}>
              <button
                type="button"
                className="btn-pill"
                style={{
                  background: 'var(--primary-accent)',
                  color: '#fff',
                  border: 'none',
                  padding: '6px var(--space-3)',
                  borderRadius: 'var(--border-radius-sm)',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 'var(--text-xs)',
                  letterSpacing: '0.02em',
                  boxShadow: '0 2px 8px color-mix(in srgb, var(--primary-accent) 28%, transparent)',
                  whiteSpace: 'nowrap'
                }}
                onClick={() => {
                  triggerHaptic('medium');
                  setAmount(String(currencyConversion.convertedAmount));
                  setSelectedCurrency(baseCurrency);
                }}
                title={`Switch expense directly to ${baseCurrency}`}
              >
                Apply {baseCurrency}
              </button>
              {onOpenFxRates && (
                <button
                  type="button"
                  className="btn-ghost"
                  style={{
                    padding: 'var(--space-1) var(--space-2)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    color: 'var(--primary-accent)',
                    whiteSpace: 'nowrap',
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenFxRates();
                  }}
                  title="Edit exchange rate for this trip"
                >
                  Edit rate
                </button>
              )}
            </div>
          </div>
        )}

        {/* Receipt OCR Auto-Fill Suggestion Chip */}
        {ocrSuggestion && (
          <div className="fade-in" style={{
            marginTop: 'var(--space-2)',
            padding: 'var(--space-2) 10px',
            borderRadius: 'var(--border-radius-sm)',
            background: 'rgba(230,162,60,0.12)',
            border: '1px solid rgba(230,162,60,0.35)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 'var(--text-sm)'
          }}>
            <span style={{ color: 'var(--text-primary)' }}>
              <IconZap size={14} className="text-icon" /><strong>Receipt OCR:</strong> Found {ocrSuggestion.amount ? `${currencySymbol} ${ocrSuggestion.amount}` : ''} {ocrSuggestion.merchant ? `at ${ocrSuggestion.merchant}` : ''}
            </span>
            <button
              type="button"
              className="primary-btn"
              style={{ padding: '3px var(--space-2)', fontSize: 'var(--text-xs)' }}
              onClick={() => {
                if (ocrSuggestion.amount) setAmount(String(ocrSuggestion.amount));
                if (ocrSuggestion.merchant) {
                  setTitle(ocrSuggestion.merchant);
                  const suggestedCat = autoSuggestCategory(ocrSuggestion.merchant, categories, allTripExpenses);
                  if (suggestedCat) {
                    setCategory(suggestedCat);
                    const foundCat = categories.find((c) => c.id === suggestedCat);
                    setAutoSelectedCategoryName(foundCat?.name || null);
                  }
                }
                if (ocrSuggestion.date) setDate(ocrSuggestion.date);
                setOcrSuggestion(null);
              }}
            >
              Apply
            </button>
          </div>
        )}

        {/* Duplicate Expense Warning */}
        {duplicateExpense && ignoredDuplicateId !== duplicateExpense.id && (
          <div className="fade-in" style={{
            marginTop: '6px',
            padding: 'var(--space-2) 10px',
            borderRadius: 'var(--border-radius-sm)',
            background: 'rgba(235,107,86,0.1)',
            border: '1px solid rgba(235,107,86,0.3)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-danger)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
              <IconAlertCircle size={14} style={{ flexShrink: 0 }} />
              <span style={{ marginRight: 'auto' }}>
                <strong>Duplicate check:</strong> {duplicateMatch?.reason || `Similar expense found on ${duplicateExpense.date}.`}
              </span>
              <button
                type="button"
                className="secondary-btn hit-area hit-area-tall"
                style={{ padding: '2px 6px', fontSize: 'var(--text-xs)', height: '20px', display: 'flex', alignItems: 'center', minWidth: '42px', justifyContent: 'center' }}
                onClick={() => setShowDuplicateDetails(!showDuplicateDetails)}
              >
                {showDuplicateDetails ? 'Hide' : 'Details'}
              </button>
              <button
                type="button"
                className="secondary-btn hit-area hit-area-tall"
                style={{ padding: '2px 6px', fontSize: 'var(--text-xs)', height: '20px', display: 'flex', alignItems: 'center', background: 'rgba(235,107,86,0.15)', minWidth: '42px', justifyContent: 'center' }}
                onClick={() => {
                  triggerHaptic('light');
                  setIgnoredDuplicateId(duplicateExpense.id);
                }}
              >
                Ignore
              </button>
            </div>

            {showDuplicateDetails && (
              <div className="fade-in" style={{
                padding: 'var(--space-2)',
                background: 'var(--bg-app)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                color: 'var(--text-secondary)',
                fontSize: 'var(--text-xs)',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px'
              }}>
                <div>Title: <strong>{duplicateExpense.title}</strong></div>
                <div>Amount: <strong>{formatAmount(duplicateExpense.amount, currencySymbol)}</strong></div>
                <div>Date: <strong>{duplicateExpense.date}</strong></div>
                <div>Paid By: <strong>{visibleMembers.find(m => m.id === duplicateExpense.paidBy)?.name || 'Unknown'}</strong></div>
                <div style={{ gridColumn: 'span 2' }}>
                  Split mode: <strong>{duplicateExpense.splitMode}</strong> ({duplicateExpense.splitMemberIds.length} members)
                </div>
              </div>
            )}
          </div>
        )}

        {isAmountFormError && (
          <p style={{ color: 'var(--color-danger)', fontSize: 'var(--text-sm)', marginTop: '6px', marginBottom: 0 }}>
            {formError}
          </p>
        )}
      </div>

      <div className="form-group">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
          <label className="form-label" htmlFor="expense-title" style={{ marginBottom: 0 }}>
            Expense Title
          </label>
        </div>

        {/* Smart Predictive Quick-Chips */}
        {!editingExpense && (predictiveChips.length > 0 || (enableCloneLastExpense && lastExpense)) && (
          <div
            style={{
              display: 'flex',
              gap: '6px',
              overflowX: 'auto',
              paddingBottom: '6px',
              marginBottom: 'var(--space-1)',
              scrollbarWidth: 'none',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {enableCloneLastExpense && lastExpense && (
              <button
                type="button"
                onClick={applyLastExpense}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 11px',
                  borderRadius: 'var(--border-radius-pill)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  background: 'var(--bg-surface-hover, rgba(255, 255, 255, 0.07))',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Copy last
              </button>
            )}
            {predictiveChips.map((chip) => {
              const isSelected = title.trim().toLowerCase() === chip.title.trim().toLowerCase();
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    triggerHaptic('light');
                    setTitle(chip.title);
                    if (formError) setFormError('');
                    if (chip.categoryId) {
                      setCategory(chip.categoryId);
                      const foundCat = categories.find((c) => c.id === chip.categoryId);
                      setAutoSelectedCategoryName(foundCat?.name || null);
                    }
                    if (!amount || parseFloat(amount) <= 0) {
                      amountInputRef.current?.focus();
                    }
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 11px',
                    borderRadius: 'var(--border-radius-pill)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    background: isSelected ? 'var(--primary-accent)' : 'var(--bg-surface-hover, rgba(255, 255, 255, 0.07))',
                    color: isSelected ? '#fff' : 'var(--text-primary)',
                    border: isSelected ? '1px solid var(--primary-accent)' : '1px solid var(--border-color)',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span style={{ fontSize: 'var(--text-sm)' }}>{chip.icon}</span>
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div style={{ position: 'relative' }}>
          <input
            id="expense-title"
            type="text"
            className="input-field"
            placeholder="e.g. Flight Tickets"
            value={title}
            style={enableVoiceInput && speechSupported ? { paddingRight: '40px' } : undefined}
            onChange={(e) => {
              const val = e.target.value;
              setTitle(val);
              if (formError) setFormError('');
              const suggested = autoSuggestCategory(val, categories, allTripExpenses);
              if (suggested) {
                setCategory(suggested);
                const foundCat = categories.find((c) => c.id === suggested);
                setAutoSelectedCategoryName(foundCat?.name || null);
              }
            }}
          />
          {enableVoiceInput && speechSupported && (
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              aria-label={isListening ? 'Stop voice input' : 'Fill title by voice'}
              aria-pressed={isListening}
              title={isListening ? 'Listening… tap to stop' : 'Speak expense title'}
              style={{
                position: 'absolute',
                right: '6px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '6px',
                display: 'flex',
                color: isListening ? 'var(--color-danger)' : 'var(--text-muted)',
                animation: isListening ? 'pulse-dot 1.2s ease-in-out infinite' : undefined,
              }}
            >
              <IconMic size={16} />
            </button>
          )}
        </div>
        {autoSelectedCategoryName && (
          <div className="fade-in" style={{ marginTop: '5px', fontSize: 'var(--text-xs)', color: 'var(--primary-accent)', display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
            <IconSparkles size={12} />
            <span>Auto-selected: <strong>{autoSelectedCategoryName}</strong></span>
          </div>
        )}
        {isTitleFormError && (
          <p style={{ color: 'var(--color-danger)', fontSize: 'var(--text-sm)', marginTop: '6px', marginBottom: 0 }}>
            {formError}
          </p>
        )}
      </div>

      {!compactForm && categoryField}

      <fieldset className="form-group">
        {(() => {
          const multiPayerActive = isFeatureEnabled('enableMultiPayerExpenses', { tripId: trip?.id });
          return (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                <legend className="form-label" style={{ marginBottom: 0 }}>Paid By</legend>
                {multiPayerActive && (
                  <div style={{ display: 'inline-flex', background: 'var(--bg-surface-hover)', borderRadius: 'var(--border-radius-sm)', padding: '2px', border: '1px solid var(--border-color)' }}>
                    <button
                      type="button"
                      className={`segment-btn ${payerMode === 'single' ? 'active' : ''}`}
                      onClick={() => {
                        triggerHaptic('light');
                        setPayerMode('single');
                      }}
                      style={{
                        padding: '3px 10px',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        background: payerMode === 'single' ? 'var(--primary-accent)' : 'transparent',
                        color: payerMode === 'single' ? '#FFF' : 'var(--text-secondary)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      Single Payer
                    </button>
                    <button
                      type="button"
                      className={`segment-btn ${payerMode === 'multiple' ? 'active' : ''}`}
                      onClick={() => {
                        triggerHaptic('light');
                        setPayerMode('multiple');
                        if (Object.keys(multiPayerShares).length === 0 && payer) {
                          setMultiPayerShares({ [payer]: amount || '' });
                        }
                      }}
                      style={{
                        padding: '3px 10px',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        background: payerMode === 'multiple' ? 'var(--primary-accent)' : 'transparent',
                        color: payerMode === 'multiple' ? '#FFF' : 'var(--text-secondary)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      Multiple Payers
                    </button>
                  </div>
                )}
              </div>

              {payerMode === 'single' ? (
                <>
                  {payer && !visibleMembers.some((m) => m.id === payer) && (
                    <p style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--color-warning-text)', marginBottom: 'var(--space-1)' }}>
                      <IconAlertCircle size={14} className="icon-sm" /> Previous payer was removed — choose someone new.
                    </p>
                  )}
                  <div className="member-grid">
                    {visibleMembers.map((m) => {
                      const isSelected = payer === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className="member-card"
                          style={isSelected ? { borderColor: 'var(--primary-accent)', background: 'color-mix(in srgb, var(--primary-accent) 10%, transparent)' } : undefined}
                          onClick={() => setPayer(m.id)}
                          aria-pressed={isSelected}
                        >
                          <div className="member-avatar" style={{ background: isSelected ? 'var(--primary-accent)' : avatarColorForName(m.name) }}>
                            {initial(m.name)}
                          </div>
                          <span className="member-name">{m.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', background: 'var(--bg-surface-hover)', padding: 'var(--space-3)', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-1)' }}>
                    <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>Enter how much each member paid:</span>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        triggerHaptic('light');
                        const numericAmt = parseFloat(amount) || 0;
                        const activePayerIds = visibleMembers.filter((m) => {
                          const val = multiPayerShares[m.id];
                          return val && parseFloat(val) > 0;
                        }).map((m) => m.id);
                        const targetIds = activePayerIds.length > 0 ? activePayerIds : visibleMembers.map((m) => m.id);
                        if (targetIds.length === 0 || numericAmt <= 0) return;
                        const perPerson = Number((numericAmt / targetIds.length).toFixed(2));
                        const newMap: Record<string, string> = {};
                        let sumAssigned = 0;
                        targetIds.forEach((id, idx) => {
                          if (idx === targetIds.length - 1) {
                            newMap[id] = Number((numericAmt - sumAssigned).toFixed(2)).toString();
                          } else {
                            newMap[id] = perPerson.toString();
                            sumAssigned += perPerson;
                          }
                        });
                        setMultiPayerShares(newMap);
                      }}
                      style={{ fontSize: 'var(--text-xs)', color: 'var(--primary-accent)', padding: '2px var(--space-2)', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer' }}
                    >
                      Split Equally
                    </button>
                  </div>

                  {visibleMembers.map((m) => {
                    const val = multiPayerShares[m.id] ?? '';
                    const isIncluded = parseFloat(val) > 0;
                    return (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0 }}>
                          <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: isIncluded ? 'var(--primary-accent)' : avatarColorForName(m.name), color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--text-xs)', fontWeight: 700, flexShrink: 0 }}>
                            {initial(m.name)}
                          </div>
                          <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {m.name}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', flexShrink: 0 }}>
                          <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>{selectedCurrency}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            placeholder="0.00"
                            value={val}
                            onChange={(e) => {
                              const newV = e.target.value;
                              setMultiPayerShares((prev) => ({ ...prev, [m.id]: newV }));
                            }}
                            style={{
                              width: '85px',
                              padding: '6px var(--space-2)',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                              fontSize: 'var(--text-sm)',
                              fontWeight: 600,
                              fontVariantNumeric: 'tabular-nums',
                              textAlign: 'right',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}

                  {(() => {
                    const numericAmt = parseFloat(amount) || 0;
                    const totalAllocated = Object.values(multiPayerShares).reduce((s, v) => s + (parseFloat(v) || 0), 0);
                    const diff = Number((numericAmt - totalAllocated).toFixed(2));
                    const isMatching = Math.abs(diff) < 0.01;

                    return (
                      <div style={{ marginTop: '6px', padding: '6px 10px', borderRadius: '6px', background: isMatching ? 'rgba(52, 211, 153, 0.1)' : 'rgba(245, 158, 11, 0.1)', border: `1px solid ${isMatching ? 'rgba(52, 211, 153, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-sm)' }}>
                        <span style={{ color: isMatching ? 'var(--color-success-text)' : 'var(--color-warning-text)', fontWeight: 600 }}>
                          {isMatching ? <><IconCheck size={14} className="text-icon" />Total allocated matches expense</> : diff > 0 ? `Remaining: ${selectedCurrency} ${diff.toFixed(2)}` : `Over allocated: ${selectedCurrency} ${(-diff).toFixed(2)}`}
                        </span>
                        <span style={{ fontFamily: 'var(--font-family-mono)', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {totalAllocated.toFixed(2)} / {numericAmt.toFixed(2)}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          );
        })()}
      </fieldset>

      {!compactForm && dateLocationFields}

      <fieldset className="form-group">
        <legend className="form-label">Split Mode</legend>
        <div className="segmented-control">
          <button type="button" className={splitMode === 'equal' ? 'active' : ''} onClick={() => { triggerHaptic('light'); setSplitMode('equal'); }}>Equal</button>
          {(enableItemizedSplit || splitMode === 'itemized') && (
            <button type="button" className={splitMode === 'itemized' ? 'active' : ''} onClick={() => { triggerHaptic('light'); setSplitMode('itemized'); }}>Itemized</button>
          )}
          {(enableAdvancedSplits || splitMode === 'custom' || splitMode === 'exact' || splitMode === 'percentage') && (
            <>
              <button type="button" className={splitMode === 'custom' ? 'active' : ''} onClick={() => { triggerHaptic('light'); setSplitMode('custom'); }}>Shares</button>
              <button type="button" className={splitMode === 'exact' ? 'active' : ''} onClick={() => { triggerHaptic('light'); setSplitMode('exact'); }}>Exact</button>
              <button type="button" className={splitMode === 'percentage' ? 'active' : ''} onClick={() => { triggerHaptic('light'); setSplitMode('percentage'); }}>Percent</button>
            </>
          )}
        </div>
      </fieldset>

      {/* enableCompactExpenseForm: the receipt lives in "More details" (receiptFields
          attaches the same receiptImage), so this second entry point is hidden there. */}
      {!compactForm && (enableReceiptUpload || !!receiptImage) && (
        <div className="form-group">
          {!showReceiptSection && !receiptImage ? (
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: 'var(--space-2) 14px', fontSize: 'var(--text-sm)' }}
              onClick={() => setShowReceiptSection(true)}
            >
              + Add Receipt
            </button>
          ) : (
            <>
              <label className="form-label" id="expense-receipt-label">Receipt (optional)</label>
              {receiptImage ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <img
                    src={receiptImage}
                    alt="Receipt preview"
                    decoding="async"
                    style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}
                  />
                  <button type="button" className="secondary-btn" style={{ padding: '6px var(--space-3)', fontSize: 'var(--text-sm)' }} onClick={() => setReceiptImage('')}>
                    Remove
                  </button>
                </div>
              ) : Capacitor.isNativePlatform() ? (
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ padding: 'var(--space-2) 14px', fontSize: 'var(--text-sm)' }}
                  onClick={handleNativeCameraCapture}
                  disabled={receiptProcessing}
                >
                  <IconCamera size={14} className="text-icon" />Take or Choose Photo
                </button>
              ) : (
                <input
                  type="file"
                  accept="image/*"
                  className="input-field"
                  aria-labelledby="expense-receipt-label"
                  onChange={handleReceiptFileChangeLocal}
                  disabled={receiptProcessing}
                />
              )}
              {receiptProcessing && (
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 'var(--space-1)' }}>Processing image...</p>
              )}
            </>
          )}
        </div>
      )}

      {/* One-time tip pointing new users at the presets below, dismissed
          permanently on first sight or first preset tap. */}
      {showPresetsTip && (
        <div
          className="fade-in"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 'var(--space-2)',
            marginTop: 'var(--space-2)',
            padding: 'var(--space-2) 10px',
            borderRadius: 'var(--border-radius-sm)',
            background: 'color-mix(in srgb, var(--primary-accent) 10%, transparent)',
            border: '1px solid color-mix(in srgb, var(--primary-accent) 24%, transparent)',
            fontSize: 'var(--text-sm)',
            color: 'var(--text-primary)',
          }}
        >
          <span style={{ flex: 1 }}>
            <strong>Tip:</strong> use a Preset below for common splits — equal, 50/50, or a personal expense — instead of checking members one by one.
          </span>
          <button
            type="button"
            onClick={dismissPresetsTip}
            aria-label="Dismiss tip"
            title="Dismiss"
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0 2px', fontSize: 'var(--text-md)', lineHeight: 1, flexShrink: 0 }}
          >
            &times;
          </button>
        </div>
      )}

      {/* Smart Split Presets Bar */}
      <div className="form-group" style={{ marginTop: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontWeight: 600, marginRight: '2px' }}>Presets:</span>
          <button
            type="button"
            className="split-preset-chip"
            onClick={applyPresetEqualAll}
            title="Split expense equally among all members"
          >
            <IconZap size={14} className="text-icon" />Equal All
          </button>
          <button
            type="button"
            className="split-preset-chip"
            onClick={applyPresetPayerFiftyGroup}
            title="Payer pays 50%, remaining members split 50%"
          >
            <IconScale size={14} className="text-icon" />50% Payer / 50% Group
          </button>
          <button
            type="button"
            className="split-preset-chip"
            onClick={applyPresetOnlyPayer}
            title="Payer pays 100% (personal expense)"
          >
            <IconUser size={14} className="text-icon" />Only Payer
          </button>
          <button
            type="button"
            className="split-preset-chip"
            onClick={applyPresetExcludePayer}
            title="Split equally among everyone except the payer"
          >
            <IconBan size={14} className="text-icon" />Exclude Payer
          </button>
        </div>
      </div>

      {/* Checkboxes to select division participants */}
      <div className="form-group" style={{ marginTop: 'var(--space-2)' }}>
        <div className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Division of Expense</span>
          <div style={{ display: 'flex', gap: 'var(--space-2)', fontSize: 'var(--text-xs)', textTransform: 'none' }}>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--primary-accent)', cursor: 'pointer', fontWeight: 600 }}
              onClick={() => {
                triggerHaptic('light');
                const allChecked: Record<string, boolean> = {};
                visibleMembers.forEach((m) => { allChecked[m.id] = true; });
                setSelectedSplitMembers(allChecked);
              }}
            >
              Select All
            </button>
            <span style={{ color: 'var(--text-muted)' }}>|</span>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--primary-accent)', cursor: 'pointer', fontWeight: 600 }}
              onClick={() => {
                triggerHaptic('light');
                setSelectedSplitMembers({});
                setSplitConfig({});
              }}
            >
              Clear All
            </button>
          </div>
        </div>

        {/* Itemized Receipt Breakdown Builder */}
        {splitMode === 'itemized' && (
          <div style={{
            padding: 'var(--space-4)',
            borderRadius: 'var(--border-radius-md)',
            background: 'var(--bg-card-subtle, rgba(0,0,0,0.03))',
            border: '1px solid var(--border-color)',
            marginBottom: 'var(--space-4)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--text-primary)' }}>
                  <IconReceipt size={14} className="text-icon" />Line Items Breakdown
                </h4>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                  Assign items to participants who shared them
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                {enableReceiptOcr && (
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{
                      padding: 'var(--space-1) 10px',
                      fontSize: 'var(--text-xs)',
                      borderRadius: 'var(--border-radius-sm)',
                      background: 'rgba(20, 184, 166, 0.1)',
                      borderColor: 'rgba(20, 184, 166, 0.3)',
                      color: 'var(--primary-accent)',
                      fontWeight: 600,
                    }}
                    onClick={() => {
                      triggerHaptic('light');
                      setIsReceiptScannerOpen(true);
                    }}
                  >
                    <IconCamera size={14} className="text-icon" />Scan OCR
                  </button>
                )}
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ padding: 'var(--space-1) 10px', fontSize: 'var(--text-xs)', borderRadius: 'var(--border-radius-sm)' }}
                  onClick={handleAddReceiptItem}
                >
                  ＋ Add Item
                </button>
              </div>
            </div>

            {receiptItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 'var(--space-4)', color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
                No line items added yet. Click <strong>"＋ Add Item"</strong> to break down dishes, drinks, or tickets.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {receiptItems.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{
                      padding: 'var(--space-3)',
                      borderRadius: 'var(--border-radius-sm)',
                      background: 'var(--bg-surface, #fff)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
                      <input
                        type="text"
                        className="input-field"
                        placeholder={`Item ${idx + 1} (e.g. Pizza)`}
                        value={item.name}
                        onChange={(e) => handleUpdateReceiptItem(item.id, { name: e.target.value })}
                        style={{ flex: 2, padding: '6px 10px', fontSize: 'var(--text-sm)' }}
                      />
                      <div style={{ position: 'relative', flex: 1 }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          className="input-field"
                          placeholder="0.00"
                          value={item.amount || ''}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            handleUpdateReceiptItem(item.id, { amount: val });
                          }}
                          style={{ padding: '6px 10px', fontSize: 'var(--text-sm)' }}
                        />
                      </div>
                      <button
                        type="button"
                        className="secondary-btn"
                        style={{ padding: '6px var(--space-2)', color: 'var(--color-danger)', borderColor: 'transparent' }}
                        onClick={() => handleRemoveReceiptItem(item.id)}
                        title="Remove item"
                      >
                        <IconX size={14} />
                      </button>
                    </div>

                    {/* Member Assignees Selector for this Item */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1)', alignItems: 'center' }}>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginRight: '2px' }}>Shared by:</span>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          handleUpdateReceiptItem(item.id, { assignedMemberIds: visibleMembers.map((m) => m.id) });
                        }}
                        style={{ fontSize: 'var(--text-xs)', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer' }}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          handleUpdateReceiptItem(item.id, { assignedMemberIds: [] });
                        }}
                        style={{ fontSize: 'var(--text-xs)', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer' }}
                      >
                        Clear
                      </button>
                      {item.assignedMemberIds.length > 1 && item.amount > 0 && (
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--primary-accent)', fontWeight: 600, marginLeft: 'auto' }}>
                          {currencySymbol} {(item.amount / item.assignedMemberIds.length).toFixed(2)} ea
                        </span>
                      )}
                      <div style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1)', marginTop: '2px' }}>
                        {visibleMembers.map((m) => {
                          const isAssigned = item.assignedMemberIds.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleToggleMemberOnItem(item.id, m.id)}
                              style={{
                                padding: '2px var(--space-2)',
                                borderRadius: 'var(--border-radius-pill)',
                                fontSize: 'var(--text-xs)',
                                border: isAssigned ? '1px solid var(--primary-accent)' : '1px solid var(--border-color)',
                                background: isAssigned ? 'rgba(15, 169, 143, 0.12)' : 'transparent',
                                color: isAssigned ? 'var(--primary-accent)' : 'var(--text-muted)',
                                cursor: 'pointer',
                              }}
                            >
                              {isAssigned ? <IconCheck size={12} className="text-icon" /> : '+ '}{m.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Extras: Tax, Tip, Discount */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
              <div>
                <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>Tax</label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-field"
                  placeholder="0.00"
                  value={receiptTax}
                  onChange={(e) => setReceiptTax(e.target.value)}
                  style={{ padding: '6px var(--space-2)', fontSize: 'var(--text-sm)' }}
                />
              </div>
              <div>
                <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>Tip</label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-field"
                  placeholder="0.00"
                  value={receiptTip}
                  onChange={(e) => setReceiptTip(e.target.value)}
                  style={{ padding: '6px var(--space-2)', fontSize: 'var(--text-sm)' }}
                />
              </div>
              <div>
                <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: '2px' }}>Discount</label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-field"
                  placeholder="0.00"
                  value={receiptDiscount}
                  onChange={(e) => setReceiptDiscount(e.target.value)}
                  style={{ padding: '6px var(--space-2)', fontSize: 'var(--text-sm)' }}
                />
              </div>
            </div>

            {/* Calculated Total Bar */}
            <div style={{
              marginTop: 'var(--space-3)',
              padding: '10px var(--space-3)',
              borderRadius: 'var(--border-radius-sm)',
              background: 'rgba(15, 169, 143, 0.08)',
              border: '1px solid rgba(15, 169, 143, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <div style={{ fontSize: 'var(--text-sm)' }}>
                <span>Subtotal: <strong>{currencySymbol} {formatMoneyNumber(itemizedSubtotal, currencySymbol)}</strong></span>
                <span style={{ margin: '0 6px', color: 'var(--text-muted)' }}>•</span>
                <span>Calculated: <strong style={{ color: 'var(--primary-accent)' }}>{currencySymbol} {formatMoneyNumber(itemizedCalculatedTotal, currencySymbol)}</strong></span>
              </div>
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: 'var(--space-1) var(--space-2)', fontSize: 'var(--text-xs)', color: 'var(--primary-accent)', borderColor: 'var(--primary-accent)' }}
                onClick={handleSyncItemizedTotal}
              >
                Sync Total
              </button>
            </div>

            {/* Live Member Share Breakdown */}
            {receiptItems.length > 0 && splitSelectedIds.length > 0 && (
              <div style={{ marginTop: '14px', paddingTop: 'var(--space-3)', borderTop: '1px dashed var(--border-color)' }}>
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-2)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Member Shares (incl. pro-rata tax & tip):</span>
                  <span style={{ color: 'var(--primary-accent)' }}>{formatAmount(itemizedBreakdownResult.calculatedTotal, currencySymbol)}</span>
                </div>

                {/* Segmented Proportion Bar */}
                <div className="split-proportion-bar" style={{ height: '6px', borderRadius: '3px', overflow: 'hidden', display: 'flex', marginBottom: 'var(--space-2)', background: 'var(--border-color)' }}>
                  {splitSelectedIds.map((id) => {
                    const member = visibleMembers.find((m) => m.id === id);
                    const brk = itemizedBreakdownResult.memberBreakdowns[id];
                    const memberOwed = brk?.totalOwed || 0;
                    const pct = itemizedBreakdownResult.calculatedTotal > 0 ? (memberOwed / itemizedBreakdownResult.calculatedTotal) * 100 : 0;
                    return (
                      <div
                        key={id}
                        className="split-proportion-segment"
                        style={{
                          width: `${Math.max(0, Math.min(100, pct))}%`,
                          backgroundColor: avatarColorForName(member?.name || id),
                        }}
                        title={`${member?.name || id}: ${currencySymbol} ${memberOwed.toFixed(2)} (${pct.toFixed(1)}%)`}
                      />
                    );
                  })}
                </div>

                {/* Member breakdown pills */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '6px' }}>
                  {splitSelectedIds.map((id) => {
                    const member = visibleMembers.find((m) => m.id === id);
                    const brk = itemizedBreakdownResult.memberBreakdowns[id];
                    const memberOwed = brk?.totalOwed || 0;
                    return (
                      <div
                        key={id}
                        style={{
                          padding: '6px var(--space-2)',
                          borderRadius: 'var(--border-radius-sm)',
                          background: 'var(--bg-surface, #fff)',
                          border: '1px solid var(--border-color)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75px' }}>
                          {member?.name || 'Member'}
                        </span>
                        <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: memberOwed > 0 ? 'var(--primary-accent)' : 'var(--text-muted)' }}>
                          {formatAmount(memberOwed, currencySymbol)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {splitMode !== 'equal' && splitMode !== 'itemized' && splitSelectedIds.length > 0 && (
          <div style={{ marginBottom: '10px' }}>
            <div style={{
              fontSize: 'var(--text-sm)', fontWeight: 600, marginBottom: '6px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              color: splitMode === 'custom'
                ? 'var(--text-secondary)'
                : splitConfigMatches ? 'var(--color-success)' : 'var(--color-danger)'
            }}>
              <span>
                {splitMode === 'percentage'
                  ? `${splitConfigSum.toFixed(1)}% / 100%`
                  : splitMode === 'exact'
                    ? `${currencySymbol} ${splitConfigSum.toFixed(2)} / ${currencySymbol} ${(parseFloat(amount) || 0).toFixed(2)}`
                    : `Total shares: ${splitConfigSum.toFixed(2)}`}
              </span>
              {splitConfigMatches && (splitMode === 'exact' || splitMode === 'percentage') && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--color-success)', fontSize: 'var(--text-xs)' }}>
                  <IconCheck size={13} className="icon-sm" /> Balanced
                </span>
              )}
            </div>

            {/* Split Proportion Visual Segmented Bar */}
            <div className="split-proportion-bar">
              {splitSelectedIds.map((id) => {
                const member = visibleMembers.find((m) => m.id === id);
                const rawVal = parseFloat(splitConfig[id] || '0') || 0;
                let pct = 0;
                if (splitMode === 'percentage') {
                  pct = rawVal;
                } else if (splitMode === 'exact') {
                  const tot = parseFloat(amount) || 0;
                  pct = tot > 0 ? (rawVal / tot) * 100 : 0;
                } else if (splitMode === 'custom') {
                  pct = splitConfigSum > 0 ? (rawVal / splitConfigSum) * 100 : (100 / splitSelectedIds.length);
                }
                return (
                  <div
                    key={id}
                    className="split-proportion-segment"
                    style={{
                      width: `${Math.max(0, Math.min(100, pct))}%`,
                      backgroundColor: avatarColorForName(member?.name || id),
                    }}
                    title={`${member?.name || id}: ${pct.toFixed(1)}%`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Select Group Buttons */}
        {visibleTripGroups.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: 'var(--space-2)' }}>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', alignSelf: 'center', marginRight: 'var(--space-1)' }}>Groups:</span>
            {visibleTripGroups.map((grp) => (
              <button
                key={grp.id}
                type="button"
                className="secondary-btn"
                style={{ padding: 'var(--space-1) var(--space-2)', fontSize: 'var(--text-xs)', borderRadius: 'var(--border-radius-sm)' }}
                onClick={() => handleApplyGroupToSplitLocal(grp.memberIds, true)}
              >
                ＋ {grp.name}
              </button>
            ))}
          </div>
        )}

        {/* Member avatar-card multi-select, with inline config input for non-equal splits */}
        <div className="member-grid">
          {visibleMembers.map((m) => {
            const isChecked = !!selectedSplitMembers[m.id];
            const toggle = () => {
              const nextChecked = !isChecked;
              setSelectedSplitMembers({
                ...selectedSplitMembers,
                [m.id]: nextChecked
              });
              if (!nextChecked) {
                const updatedConfig = { ...splitConfig };
                delete updatedConfig[m.id];
                setSplitConfig(updatedConfig);
              }
            };
            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                className="member-card"
                style={isChecked ? { borderColor: 'var(--color-success)', background: 'rgba(44,122,75,0.07)' } : undefined}
                aria-pressed={isChecked}
                onClick={toggle}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle();
                  }
                }}
              >
                <div className="member-avatar" style={{ background: avatarColorForName(m.name) }}>
                  {initial(m.name)}
                  {isChecked && (
                    <span className="member-check-badge">
                      <IconCheck size={10} className="icon-sm" />
                    </span>
                  )}
                </div>
                <span className="member-name">{m.name}</span>
                {isChecked && splitMode !== 'equal' && splitMode !== 'itemized' && (
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={
                      splitMode === 'custom' ? 'e.g. 2' :
                      splitMode === 'exact' ? 'e.g. 200' : 'e.g. 25'
                    }
                    className="input-field member-config-input"
                    aria-label={`${splitMode === 'custom' ? 'Split share' : splitMode === 'exact' ? 'Exact amount' : 'Percentage'} for ${m.name}`}
                    value={splitConfig[m.id] || ''}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      setSplitConfig({
                        ...splitConfig,
                        [m.id]: e.target.value
                      });
                    }}
                  />
                )}
                {isChecked && (splitMode === 'custom' || splitMode === 'percentage') && splitConfig[m.id] && (
                  <span className="member-config-equiv">
                    = {formatAmount(
                      splitMode === 'percentage'
                        ? ((parseFloat(splitConfig[m.id]) || 0) / 100) * (parseFloat(amount) || 0)
                        : splitConfigSum > 0
                          ? ((parseFloat(splitConfig[m.id]) || 0) / splitConfigSum) * (parseFloat(amount) || 0)
                          : 0,
                      currencySymbol,
                    )}
                  </span>
                )}
                {isChecked && splitMode === 'equal' && splitSelectedIds.length > 0 && (
                  <span className="member-config-equiv">
                    = {formatAmount((parseFloat(amount) || 0) / splitSelectedIds.length, currencySymbol)}
                  </span>
                )}
              </div>
            );
          })}

          {/* Any checked members that are now deleted — kept visible so they can be unchecked */}
          {Object.keys(selectedSplitMembers)
            .filter((id) => selectedSplitMembers[id] && !visibleMembers.some((m) => m.id === id))
            .map((id) => (
              <button
                key={id}
                type="button"
                className="member-card"
                style={{ borderColor: 'var(--color-danger)', background: 'rgba(184,69,46,0.06)' }}
                onClick={() => {
                  setSelectedSplitMembers({
                    ...selectedSplitMembers,
                    [id]: false
                  });
                  const updatedConfig = { ...splitConfig };
                  delete updatedConfig[id];
                  setSplitConfig(updatedConfig);
                }}
              >
                <div className="member-avatar" style={{ background: 'var(--color-danger)' }}>
                  <IconAlertCircle size={16} className="icon-sm" />
                </div>
                <span className="member-name" style={{ color: 'var(--color-danger)' }}>Removed</span>
              </button>
            ))}
        </div>
      </div>

      {calmDesk && compactForm ? categoryField : null}
      {compactForm ? (
        <details
          className="expense-more-details"
          open={moreDetailsOpen}
          onToggle={(e) => setMoreDetailsOpen((e.currentTarget as HTMLDetailsElement).open)}
        >
          <summary className="expense-more-summary">
            <span className="expense-more-title">More details</span>
            <span className="expense-more-preview">{moreDetailsPreview}</span>
            <IconChevronDown size={18} className="expense-more-chevron" />
          </summary>
          <div className="expense-more-body">
            {calmDesk ? null : categoryField}
            {dateLocationFields}
            {receiptFields}
          </div>
        </details>
      ) : receiptFields}


      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--space-3) 14px',
          marginTop: 'var(--space-3)',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--border-radius-sm)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', paddingRight: 'var(--space-3)' }}>
          <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>
            Count in trip totals & balances
          </span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.3 }}>
            When off, expense remains in your list but is excluded from group totals and balances
          </span>
        </div>
        <input
          type="checkbox"
          checked={countInTotals}
          onChange={(e) => {
            triggerHaptic('light');
            setCountInTotals(e.target.checked);
          }}
          aria-label="Count in trip totals and balances"
          style={{ width: '20px', height: '20px', cursor: 'pointer', accentColor: 'var(--primary-accent)' }}
        />
      </div>
      {isGeneralFormError && (
        <p id="expense-form-error" role="alert" aria-live="assertive" style={{ color: 'var(--color-danger)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-3)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <IconAlertCircle size={15} />
          <span>{formError}</span>
        </p>
      )}
      </div>


      <div className="expense-form-actions">
        <button type="submit" className="gradient-btn" style={{ flex: 1 }} disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : editingExpense ? 'Update Expense' : calmDesk ? 'Save' : 'Add Expense'}
        </button>
        <button
          type="button"
          className="secondary-btn"
          style={{ flex: 1 }}
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </button>
      </div>
      </form>

      {/* OCR Receipt Scanner Modal */}
      <ReceiptScannerModal
        isOpen={isReceiptScannerOpen}
        onClose={() => setIsReceiptScannerOpen(false)}
        currencySymbol={getCurrencySymbol(selectedCurrency)}
        defaultMemberIds={visibleMembers.map((m) => m.id)}
        members={visibleMembers}
        onApplyReceipt={(config, detectedTotal, receiptBase64) => {
          if (config.items && config.items.length > 0) {
            setReceiptItems(config.items);
            setSplitMode('itemized');
          }
          if (detectedTotal && (!amount || parseFloat(amount) === 0)) {
            setAmount(String(detectedTotal));
          }
          if (config.tax) setReceiptTax(String(config.tax));
          if (config.tip) setReceiptTip(String(config.tip));
          if (config.discount) setReceiptDiscount(String(config.discount));
          if (receiptBase64) {
            setReceiptImage(receiptBase64);
            setShowReceiptSection(true);
          }
        }}
      />
    </div>
  );
}
