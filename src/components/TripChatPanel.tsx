import { Fragment, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import {
  chatExpenseStackLabel,
  getChatExpenseCardPresentation,
  getChatExpenseLiveStatus,
  groupChatMessagesForRender,
  isChatMoneyEventKind,
  shouldMarkChatExpenseCardStale,
} from '../utils/chatExpenseCards';
import { useChatMuteEventCards } from '../hooks/useChatMuteEventCards';
import { useTripStore } from '../store/tripStore';
import { isSettlementExpense } from '../utils/settlement';
import type {
  Member,
  TripMessage,
  TripMessageExpenseLinkPayload,
  TripMessageExpensePayload,
  TripMessageKind,
  TripMessageMediaPayload,
} from '../types';
import {
  deleteTripMessage,
  editTripMessage,
  fetchTripMessages,
  sendExpenseLinkMessage,
  sendImageMessage,
  sendTripMessage,
  sendVoiceNoteMessage,
  sendRefundRecordedEventMessage,
  subscribeToTripMessages,
  updateMessageReactions,
  updateMessagePin,
} from '../services/tripMessagesApi';
import { getChatMediaSignedUrl, uploadChatMedia, uploadChatMediaDataUrl } from '../services/chatMediaApi';
import {
  fetchReadCursors,
  subscribeToReadCursors,
  upsertReadCursor,
  type TripChatReadCursor,
} from '../services/chatReadCursorApi';
import { supabase } from '../services/supabaseClient';
import { sendPushNotification } from '../services/pushApi';
import { triggerHaptic } from '../utils/haptics';
import { compressDataUrlToDataUrl, compressImageToDataUrl } from '../utils/image';
import { parseQuickExpense, type ParsedQuickExpense } from '../utils/expenseQuickParser';
import { ActionSheet, type ActionSheetItem } from './common/ActionSheet';
import type { ConfirmRequest } from './ConfirmDialog';
import { IconEdit, IconTrash, IconClose, IconChevronRight } from './Icons';
import { LiveLocationChatBanner } from './LiveLocationChatBanner';
import { ExpenseSplitExplainSheet, type SplitShareRow } from './ExpenseSplitExplainSheet';
import { TripbotConfirmSheet } from './TripbotConfirmSheet';
import {
  queueOfflineMessage,
  getOfflineMessagesForTrip,
  removeOfflineMessage,
  type QueuedChatMessage,
} from '../services/offlineChatStore';
import { newId } from '../utils/uuid';
import { formatMoneyNumber } from '../utils/currency';
import { PulseLoader } from './PulseLoader';

const CHAT_PUSH_PREVIEW_LENGTH = 80;
const EDIT_WINDOW_MS = 15 * 60 * 1000;
const LONG_PRESS_MS = 400;
const LONG_PRESS_MOVE_TOLERANCE = 10;
const SWIPE_REPLY_THRESHOLD = 45;
const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '🔥'];
const VOICE_MAX_MS = 60_000;
const TYPING_DEBOUNCE_MS = 400;
const TYPING_CLEAR_MS = 2500;
const TRIPBOT_RE = /^@tripbot\s+/i;
const EMPTY_CHAT_SUGGESTIONS = [
  "Who's free for dinner?",
  'Cab from airport?',
  "What's the plan today?",
];

const EVENT_CARD_KINDS = new Set<TripMessageKind>([
  'expense_added',
  'settlement_recorded',
  'expense_disputed',
  'expense_dispute_resolved',
  'expense_link',
  'expense_deleted',
  'expense_restored',
  'settlement_confirmed',
]);

interface Props {
  tripId: string;
  members: Member[];
  isAdmin?: boolean;
  onComposerFocusChange?: (focused: boolean) => void;
  onRequestConfirm: (request: ConfirmRequest) => void;
  onOpenLiveLocationShare?: () => void;
  onOpenExpenseFromChat?: (expenseId: string) => void;
  /** Calm desk empty chat: navigate to Balances (does not send a message). */
  onOpenBalances?: () => void;
  /** Calm desk empty chat: open settle sheet on Balances. */
  onOpenSettle?: () => void;
}

function isPlainPayload(p: TripMessage['payload']): boolean {
  return Boolean(p) && typeof p === 'object' && !Array.isArray(p);
}

function isExpensePayload(p: TripMessage['payload']): p is TripMessageExpensePayload {
  if (!isPlainPayload(p) || !p) return false;
  return (
    typeof (p as TripMessageExpensePayload).expenseId === 'string' &&
    typeof (p as TripMessageExpensePayload).title === 'string' &&
    typeof (p as TripMessageExpensePayload).amount === 'number'
  );
}

function isMediaPayload(p: TripMessage['payload']): p is TripMessageMediaPayload {
  if (!isPlainPayload(p) || !p) return false;
  return (
    typeof (p as TripMessageMediaPayload).storagePath === 'string' &&
    typeof (p as TripMessageMediaPayload).mimeType === 'string'
  );
}

function isLinkPayload(p: TripMessage['payload']): p is TripMessageExpenseLinkPayload {
  if (!isPlainPayload(p) || !p) return false;
  const link = p as TripMessageExpenseLinkPayload & { storagePath?: string };
  return typeof link.expenseId === 'string' && typeof link.title === 'string' && typeof link.storagePath !== 'string';
}

function formatExpenseAmount(currency: string | undefined, amount: unknown): string {
  const n = typeof amount === 'number' ? amount : Number(amount);
  const safe = Number.isFinite(n) ? n : 0;
  return `${currency || ''} ${formatMoneyNumber(safe, currency || '')}`.trim();
}

function ChatMediaImage({ path, alt }: { path: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    getChatMediaSignedUrl(path)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);
  if (!url) return <div className="trip-chat-media-placeholder">Loading image…</div>;
  return <img src={url} alt={alt} className="trip-chat-media-image" loading="lazy" />;
}

function ChatVoicePlayer({ path, durationMs }: { path: string; durationMs?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    getChatMediaSignedUrl(path)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);
  const secs = durationMs ? Math.round(durationMs / 1000) : null;
  return (
    <div className="trip-chat-voice-bubble">
      <span aria-hidden="true">🎤</span>
      {url ? <audio controls preload="none" src={url} className="trip-chat-voice-audio" /> : <span>Loading…</span>}
      {secs != null ? <span className="trip-chat-voice-duration">{secs}s</span> : null}
    </div>
  );
}

export function TripChatPanel({
  tripId,
  members,
  isAdmin,
  onComposerFocusChange,
  onRequestConfirm,
  onOpenLiveLocationShare,
  onOpenExpenseFromChat,
  onOpenBalances,
  onOpenSettle,
}: Props) {
  const userId = useTripStore((s) => s.userId);
  const trip = useTripStore((s) => s.trips.find((t) => t.id === tripId));
  const tripName = trip?.name || 'Trip Tracker';
  const baseCurrency = trip?.baseCurrency || 'INR';
  const categories = useTripStore((s) => s.categories);
  // Select the stable expenses array from the store, then filter in useMemo.
  // Filtering inside the zustand selector returns a new array every snapshot and
  // trips React 18's useSyncExternalStore into "Maximum update depth exceeded".
  const allExpenses = useTripStore((s) => s.expenses);
  const allDeletedExpenses = useTripStore((s) => s.deletedExpenses);
  const expenses = useMemo(
    () => allExpenses.filter((e) => e.tripId === tripId && !e.deletedAt),
    [allExpenses, tripId]
  );
  const liveExpenseIds = useMemo(() => new Set(expenses.map((e) => e.id)), [expenses]);
  const confirmedExpenseIds = useMemo(
    () => new Set(expenses.filter((e) => e.settlementConfirmedAt).map((e) => e.id)),
    [expenses]
  );
  const deletedExpenseIds = useMemo(
    () => new Set(allDeletedExpenses.filter((e) => e.tripId === tripId).map((e) => e.id)),
    [allDeletedExpenses, tripId]
  );
  const addExpense = useTripStore((s) => s.addExpense);
  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);

  const myMemberId = useMemo(
    () => members.find((m) => m.linkedUserId === userId)?.id ?? null,
    [members, userId]
  );

  const isSocialEnabled = isFeatureEnabled('enableChatReactionsAndReplies', { tripId });
  const isOutboxEnabled = isFeatureEnabled('enableChatOfflineOutbox', { tripId });
  const explainEnabled = isFeatureEnabled('enableExplainThisNumber', { tripId });
  const attachmentsEnabled = isFeatureEnabled('enableChatAttachments', { tripId });
  const voiceEnabled = isFeatureEnabled('enableChatVoiceNotes', { tripId });
  const typingEnabled = isFeatureEnabled('enableChatTypingIndicators', { tripId });
  const readReceiptsEnabled = isFeatureEnabled('enableChatReadReceipts', { tripId });
  const calmDesk = isFeatureEnabled('enableWebCalmDesk', { tripId });
  const horizonUi = isFeatureEnabled('enableHorizonUi', { tripId });
  const showMoneyChips = calmDesk && horizonUi && (onOpenBalances || onOpenSettle);
  const tripbotEnabled = isFeatureEnabled('enableTripbotNlExpenses', { tripId });
  const eventCardsEnabled = isFeatureEnabled('enableInChatEventCards', { tripId });
  const [hideMoneyEvents, setHideMoneyEvents] = useChatMuteEventCards(tripId);

  const [messages, setMessages] = useState<TripMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [editingMessage, setEditingMessage] = useState<TripMessage | null>(null);
  const [replyingToMessage, setReplyingToMessage] = useState<TripMessage | null>(null);
  const [actionSheetMessage, setActionSheetMessage] = useState<TripMessage | null>(null);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [expensePickOpen, setExpensePickOpen] = useState(false);
  const [explainShares, setExplainShares] = useState<SplitShareRow[] | null>(null);
  const [explainTitle, setExplainTitle] = useState('');
  const [tripbotParsed, setTripbotParsed] = useState<ParsedQuickExpense | null>(null);
  const [tripbotSubmitting, setTripbotSubmitting] = useState(false);
  const [typingNames, setTypingNames] = useState<string[]>([]);
  const [readCursors, setReadCursors] = useState<TripChatReadCursor[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [expandedStacks, setExpandedStacks] = useState<Set<string>>(() => new Set());

  const listRef = useRef<HTMLDivElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingClearRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const recordStartedAtRef = useRef(0);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordMaxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const visibleMembers = useMemo(() => members.filter((m) => !m.archived), [members]);

  const loadAllMessages = useCallback(async () => {
    try {
      const [serverRows, queuedRows] = await Promise.all([
        fetchTripMessages(tripId).catch(() => []),
        getOfflineMessagesForTrip(tripId).catch(() => []),
      ]);

      const queuedMapped: TripMessage[] = queuedRows.map((q) => ({
        id: q.id,
        tripId: q.tripId,
        memberId: q.memberId,
        body: q.body,
        replyToId: q.replyToId,
        replyToSenderName: q.replyToSenderName,
        replyToBody: q.replyToBody,
        createdAt: q.createdAt,
        status: 'sending',
      }));

      const existingIds = new Set(serverRows.map((r) => r.id));
      const merged = [...serverRows];
      queuedMapped.forEach((q) => {
        if (!existingIds.has(q.id)) merged.push(q);
      });

      // Backfill any recorded refunds that didn't post due to schema check constraint
      const refundExpenses = useTripStore.getState().expenses.filter((e) => e.tripId === tripId && e.refundOfExpenseId);
      const existingExpenseIds = new Set(
        merged.map((m) => (m.payload && 'expenseId' in m.payload ? (m.payload as any).expenseId : null)).filter(Boolean)
      );
      for (const refund of refundExpenses) {
        if (!existingExpenseIds.has(refund.id) && myMemberId) {
          void sendRefundRecordedEventMessage(tripId, myMemberId, {
            expenseId: refund.id,
            title: refund.title,
            amount: refund.amount,
            currency: refund.currency,
          }).then((newMsg: TripMessage | null) => {
            if (newMsg) {
              setMessages((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
            }
          });
        }
      }

      setMessages(merged.sort((a, b) => a.createdAt - b.createdAt));
    } finally {
      setIsLoading(false);
    }
  }, [tripId]);

  const drainOutbox = useCallback(async () => {
    if (!navigator.onLine) return;
    const queued = await getOfflineMessagesForTrip(tripId).catch(() => []);
    if (queued.length === 0) return;

    for (const q of queued) {
      try {
        const sent = await sendTripMessage(tripId, q.memberId, q.body, { replyToId: q.replyToId });
        await removeOfflineMessage(q.id);
        setMessages((prev) => prev.map((m) => (m.id === q.id ? { ...sent, status: 'delivered' } : m)));
      } catch (err) {
        console.warn('[TripChatPanel] Failed to drain queued message:', err);
        break;
      }
    }
  }, [tripId]);

  useEffect(() => {
    loadAllMessages();
    drainOutbox();

    const unsubscribe = subscribeToTripMessages(tripId, {
      onInsert: (message) => {
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      },
      onUpdate: (message) => {
        setMessages((prev) => prev.map((m) => (m.id === message.id ? message : m)));
      },
    });

    const handleOnline = () => {
      drainOutbox();
    };
    window.addEventListener('online', handleOnline);

    return () => {
      unsubscribe();
      window.removeEventListener('online', handleOnline);
    };
  }, [tripId, loadAllMessages, drainOutbox]);

  // Read cursors
  useEffect(() => {
    if (!readReceiptsEnabled) {
      setReadCursors([]);
      return;
    }
    void fetchReadCursors(tripId).then(setReadCursors);
    return subscribeToReadCursors(tripId, setReadCursors);
  }, [tripId, readReceiptsEnabled]);

  // Own read cursor always updates while this panel is open so unread
  // badges (enableChatUnreadOnNotes) work even if peer receipts are off.
  useEffect(() => {
    if (!myMemberId || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (!last || last.deletedAt) return;
    void upsertReadCursor(tripId, myMemberId, last.id);
  }, [tripId, myMemberId, messages]);

  // Typing indicators (broadcast)
  useEffect(() => {
    if (!typingEnabled || !myMemberId) {
      typingChannelRef.current = null;
      return;
    }

    const channelName = `trip_chat_typing:${tripId}`;
    try {
      for (const existing of supabase.getChannels()) {
        if (existing.topic === channelName || existing.topic.endsWith(`:${channelName}`)) {
          void supabase.removeChannel(existing);
        }
      }
    } catch (err) {
      console.warn('[TripChatPanel] typing channel cleanup skipped:', err);
      return;
    }

    const channel = supabase.channel(channelName);
    channel
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const peerId = payload?.memberId as string | undefined;
        const name = (payload?.name as string) || 'Someone';
        if (!peerId || peerId === myMemberId) return;
        setTypingNames((prev) => (prev.includes(name) ? prev : [...prev, name]));
        const existingClear = typingClearRef.current.get(peerId);
        if (existingClear) clearTimeout(existingClear);
        typingClearRef.current.set(
          peerId,
          setTimeout(() => {
            setTypingNames((prev) => prev.filter((n) => n !== name));
            typingClearRef.current.delete(peerId);
          }, TYPING_CLEAR_MS)
        );
      })
      .subscribe();

    typingChannelRef.current = channel;
    return () => {
      typingChannelRef.current = null;
      void supabase.removeChannel(channel);
      typingClearRef.current.forEach((t) => clearTimeout(t));
      typingClearRef.current.clear();
    };
  }, [tripId, typingEnabled, myMemberId]);

  const broadcastTyping = useCallback(() => {
    if (!typingEnabled || !myMemberId || !typingChannelRef.current) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      void typingChannelRef.current?.send({
        type: 'broadcast',
        event: 'typing',
        payload: { memberId: myMemberId, name: memberById.get(myMemberId)?.name || 'Traveler' },
      });
    }, TYPING_DEBOUNCE_MS);
  }, [typingEnabled, myMemberId, memberById]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length, typingNames.length]);

  const isMessageReadByPeers = useCallback(
    (message: TripMessage) => {
      if (!readReceiptsEnabled || !myMemberId) return false;
      return readCursors.some(
        (c) => c.memberId !== myMemberId && c.lastReadAt >= message.createdAt
      );
    },
    [readCursors, readReceiptsEnabled, myMemberId]
  );

  const openExplainForMessage = (message: TripMessage) => {
    const payload = message.payload;
    if (!isExpensePayload(payload)) return;
    const expense = expenses.find((e) => e.id === payload.expenseId);
    const currency = expense?.currency || payload.currency || baseCurrency;
    const shares: SplitShareRow[] = expense
      ? Object.entries(expense.resolvedShares || {}).map(([memberId, amount]) => ({
          memberId,
          name: memberById.get(memberId)?.name || 'Traveler',
          amount,
          currency,
        }))
      : [];
    setExplainTitle(payload.title);
    setExplainShares(shares);
    setActionSheetMessage(null);
  };

  const handleCancelEdit = () => {
    setEditingMessage(null);
    setDraft('');
    setSendError(null);
  };

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || !myMemberId || !userId || isSending) return;

    // @tripbot intercept
    if (tripbotEnabled && !editingMessage && TRIPBOT_RE.test(body)) {
      const nl = body.replace(TRIPBOT_RE, '').trim();
      const parsed = parseQuickExpense(nl, categories, expenses, visibleMembers, myMemberId);
      if (!parsed || parsed.amount == null || parsed.amount <= 0) {
        setSendError('Could not parse that @tripbot expense. Try e.g. @tripbot Dinner 450 food');
        triggerHaptic('warning');
        return;
      }
      setTripbotParsed(parsed);
      return;
    }

    setIsSending(true);
    setSendError(null);
    triggerHaptic('light');

    const replyId = replyingToMessage?.id || null;
    const replySender = replyingToMessage ? memberById.get(replyingToMessage.memberId)?.name || 'Traveler' : null;
    const replyBody = replyingToMessage?.body || null;

    try {
      if (editingMessage) {
        await editTripMessage(editingMessage.id, body);
        setEditingMessage(null);
        setDraft('');
      } else {
        if (!navigator.onLine && isOutboxEnabled) {
          const tempId = newId();
          const queued: QueuedChatMessage = {
            id: tempId,
            tripId,
            memberId: myMemberId,
            body,
            replyToId: replyId,
            replyToSenderName: replySender,
            replyToBody: replyBody,
            createdAt: Date.now(),
            status: 'sending',
          };
          await queueOfflineMessage(queued);
          setMessages((prev) => [...prev, { ...queued }]);
          setDraft('');
          setReplyingToMessage(null);
          return;
        }

        const sent = await sendTripMessage(tripId, myMemberId, body, { replyToId: replyId });
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
        setDraft('');
        setReplyingToMessage(null);

        const senderName = memberById.get(myMemberId)?.name || 'Someone';
        const recipients = members
          .filter((m) => !m.archived && m.linkedUserId && m.linkedUserId !== userId)
          .map((m) => m.linkedUserId as string);
        const preview = body.length > CHAT_PUSH_PREVIEW_LENGTH ? `${body.slice(0, CHAT_PUSH_PREVIEW_LENGTH)}…` : body;
        sendPushNotification(recipients, tripName, 'chat_message', { senderName, preview }, tripId);
      }
    } catch {
      if (isOutboxEnabled && !editingMessage) {
        const tempId = newId();
        const queued: QueuedChatMessage = {
          id: tempId,
          tripId,
          memberId: myMemberId,
          body,
          replyToId: replyId,
          replyToSenderName: replySender,
          replyToBody: replyBody,
          createdAt: Date.now(),
          status: 'sending',
        };
        await queueOfflineMessage(queued).catch(() => {});
        setMessages((prev) => [...prev, { ...queued }]);
        setDraft('');
        setReplyingToMessage(null);
      } else {
        setSendError(
          editingMessage
            ? 'Failed to update message. Tap Update to retry.'
            : navigator.onLine
              ? 'Message failed to send. Tap Send to retry.'
              : "You're offline — message will send once you're back online."
        );
        triggerHaptic('warning');
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleTripbotConfirm = async () => {
    if (!tripbotParsed || !myMemberId) return;
    const parsed = tripbotParsed;
    if (parsed.amount == null || parsed.amount <= 0) return;

    const payer = parsed.paidById || myMemberId;
    const splitMembers =
      parsed.splitMemberIds && parsed.splitMemberIds.length > 0
        ? parsed.splitMemberIds
        : visibleMembers.map((m) => m.id);

    setTripbotSubmitting(true);
    try {
      await addExpense({
        title: parsed.title || 'Quick Expense',
        amount: parsed.amount,
        currency: parsed.currency || baseCurrency,
        category: parsed.categoryId || categories[0]?.id || 'cat-misc',
        date: parsed.date || new Date().toISOString().slice(0, 10),
        paidBy: payer,
        splitMode: 'equal',
        splitMemberIds: splitMembers,
        splitConfig: {},
      });
      setDraft('');
      setTripbotParsed(null);
      triggerHaptic('success');
    } catch {
      setSendError('Failed to add expense from @tripbot.');
      triggerHaptic('warning');
    } finally {
      setTripbotSubmitting(false);
    }
  };

  const appendLocalMessage = (msg: TripMessage) => {
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
  };

  const handleSendImageDataUrl = async (dataUrl: string) => {
    if (!myMemberId) return;
    setIsSending(true);
    setSendError(null);
    try {
      const messageId = newId();
      const { path, mimeType } = await uploadChatMediaDataUrl(tripId, messageId, dataUrl);
      const sent = await sendImageMessage(tripId, myMemberId, { storagePath: path, mimeType }, { id: messageId });
      if (sent) appendLocalMessage(sent);
      else setSendError('Photo uploaded but chat card failed. Schema may need migration 0096.');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send photo.');
      triggerHaptic('warning');
    } finally {
      setIsSending(false);
      setAttachSheetOpen(false);
    }
  };

  const handlePickGallery = async () => {
    setAttachSheetOpen(false);
    if (Capacitor.isNativePlatform()) {
      try {
        const photo = await Camera.getPhoto({
          quality: 85,
          resultType: CameraResultType.DataUrl,
          source: CameraSource.Photos,
        });
        if (photo.dataUrl) {
          const compressed = await compressDataUrlToDataUrl(photo.dataUrl);
          await handleSendImageDataUrl(compressed);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message !== 'User cancelled photos app') {
          setSendError('Could not open gallery.');
        }
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handlePickCamera = async () => {
    setAttachSheetOpen(false);
    if (Capacitor.isNativePlatform()) {
      try {
        const photo = await Camera.getPhoto({
          quality: 85,
          resultType: CameraResultType.DataUrl,
          source: CameraSource.Camera,
        });
        if (photo.dataUrl) {
          const compressed = await compressDataUrlToDataUrl(photo.dataUrl);
          await handleSendImageDataUrl(compressed);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message !== 'User cancelled photos app') {
          setSendError('Could not open camera.');
        }
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChosen = async (file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await handleSendImageDataUrl(dataUrl);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleAttachExpense = async (expenseId: string) => {
    if (!myMemberId) return;
    const expense = expenses.find((e) => e.id === expenseId);
    if (!expense) return;
    setExpensePickOpen(false);
    setIsSending(true);
    try {
      const sent = await sendExpenseLinkMessage(tripId, myMemberId, {
        expenseId: expense.id,
        title: expense.title,
        amount: expense.amount,
        currency: expense.currency,
      });
      if (sent) appendLocalMessage(sent);
    } catch {
      setSendError('Failed to attach expense.');
    } finally {
      setIsSending(false);
    }
  };

  const stopVoiceRecording = useCallback(async (cancel = false) => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recordMaxTimerRef.current) {
      clearTimeout(recordMaxTimerRef.current);
      recordMaxTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);

    if (!recorder) return;

    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      if (recorder.state !== 'inactive') recorder.stop();
      else resolve();
    });

    recorder.stream.getTracks().forEach((t) => t.stop());
    if (cancel) {
      mediaChunksRef.current = [];
      return;
    }

    const chunks = mediaChunksRef.current;
    mediaChunksRef.current = [];
    if (!myMemberId || chunks.length === 0) return;

    const mimeType = recorder.mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type: mimeType });
    const durationMs = Math.min(VOICE_MAX_MS, Date.now() - recordStartedAtRef.current);

    setIsSending(true);
    try {
      const messageId = newId();
      const path = await uploadChatMedia(tripId, messageId, blob, mimeType);
      const sent = await sendVoiceNoteMessage(
        tripId,
        myMemberId,
        { storagePath: path, mimeType, durationMs },
        { id: messageId }
      );
      if (sent) appendLocalMessage(sent);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send voice note.');
      triggerHaptic('warning');
    } finally {
      setIsSending(false);
    }
  }, [myMemberId, tripId]);

  const startVoiceRecording = async () => {
    if (!voiceEnabled || !myMemberId || isSending || isRecording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) mediaChunksRef.current.push(e.data);
      };
      mediaRecorderRef.current = recorder;
      recordStartedAtRef.current = Date.now();
      setIsRecording(true);
      setRecordSeconds(0);
      triggerHaptic('medium');
      recorder.start(250);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartedAtRef.current) / 1000));
      }, 250);
      recordMaxTimerRef.current = setTimeout(() => {
        void stopVoiceRecording(false);
      }, VOICE_MAX_MS);
    } catch {
      setSendError('Microphone permission is required for voice notes.');
      triggerHaptic('warning');
    }
  };

  const handleToggleReaction = async (message: TripMessage, emoji: string) => {
    if (!myMemberId) return;
    triggerHaptic('light');

    const currentReactions: Record<string, string[]> = { ...(message.reactions || {}) };
    const currentUsers = currentReactions[emoji] ? [...currentReactions[emoji]] : [];
    const index = currentUsers.indexOf(myMemberId);

    if (index >= 0) currentUsers.splice(index, 1);
    else currentUsers.push(myMemberId);

    if (currentUsers.length === 0) delete currentReactions[emoji];
    else currentReactions[emoji] = currentUsers;

    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, reactions: currentReactions } : m)));
    if (actionSheetMessage?.id === message.id) setActionSheetMessage(null);
    await updateMessageReactions(message.id, currentReactions);
  };

  const handleTogglePin = async (message: TripMessage) => {
    triggerHaptic('medium');
    const newPinState = !message.isPinned;
    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, isPinned: newPinState } : m)));
    setActionSheetMessage(null);
    await updateMessagePin(message.id, newPinState);
  };

  const handleRequestDelete = (message: TripMessage) => {
    onRequestConfirm({
      title: 'Delete message?',
      message: 'This will delete the message for everyone in the trip.',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => {
        deleteTripMessage(message.id).catch(() => {
          setSendError('Failed to delete message.');
          triggerHaptic('warning');
        });
      },
    });
  };

  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStart = useRef({ x: 0, y: 0 });
  const swipedMessage = useRef<TripMessage | null>(null);

  const clearTimer = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleBubblePointerDown = (message: TripMessage) => (e: React.PointerEvent) => {
    pointerStart.current = { x: e.clientX, y: e.clientY };
    swipedMessage.current = null;
    clearTimer();
    longPressTimer.current = setTimeout(() => {
      triggerHaptic('medium');
      setActionSheetMessage(message);
    }, LONG_PRESS_MS);
  };

  const handleBubblePointerMove = (message: TripMessage) => (e: React.PointerEvent) => {
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    if (Math.abs(dy) > LONG_PRESS_MOVE_TOLERANCE) clearTimer();
    if (isSocialEnabled && dx > SWIPE_REPLY_THRESHOLD && !swipedMessage.current) {
      clearTimer();
      swipedMessage.current = message;
      triggerHaptic('light');
      setReplyingToMessage(message);
    }
  };

  const handleBubblePointerUp = () => {
    clearTimer();
    swipedMessage.current = null;
  };

  useEffect(() => clearTimer, []);
  useEffect(
    () => () => {
      void stopVoiceRecording(true);
    },
    [stopVoiceRecording]
  );

  const actionSheetItems: ActionSheetItem[] = useMemo(() => {
    if (!actionSheetMessage) return [];
    const isMine = actionSheetMessage.memberId === myMemberId;
    const kind = actionSheetMessage.kind || 'text';
    const isEventCard = EVENT_CARD_KINDS.has(kind) || kind === 'image' || kind === 'voice_note';
    const isMoneyCard = isChatMoneyEventKind(kind);
    const canEdit = !isEventCard && (Boolean(isAdmin) || (isMine && Date.now() - actionSheetMessage.createdAt < EDIT_WINDOW_MS));
    const canDelete = isMine || Boolean(isAdmin);

    const items: ActionSheetItem[] = [];

    if (isSocialEnabled && (!isEventCard || isMoneyCard)) {
      items.push({
        id: 'reply',
        label: 'Reply',
        icon: <span>↩️</span>,
        onClick: () => {
          setReplyingToMessage(actionSheetMessage);
          setActionSheetMessage(null);
        },
      });
      if (isAdmin && !isEventCard) {
        items.push({
          id: 'pin',
          label: actionSheetMessage.isPinned ? 'Unpin from top' : 'Pin notice to top',
          icon: <span>📌</span>,
          onClick: () => handleTogglePin(actionSheetMessage),
        });
      }
    }

    const expenseId =
      (isExpensePayload(actionSheetMessage.payload) && actionSheetMessage.payload.expenseId) ||
      (isLinkPayload(actionSheetMessage.payload) && actionSheetMessage.payload.expenseId) ||
      null;

    if (expenseId && onOpenExpenseFromChat) {
      items.push({
        id: 'view-expense',
        label: 'View expense',
        icon: <span>💳</span>,
        onClick: () => {
          onOpenExpenseFromChat(expenseId);
          setActionSheetMessage(null);
        },
      });
    }

    if (explainEnabled && kind === 'expense_added' && isExpensePayload(actionSheetMessage.payload)) {
      items.push({
        id: 'explain-split',
        label: 'Why this split?',
        icon: <span>🧮</span>,
        onClick: () => openExplainForMessage(actionSheetMessage),
      });
    }

    if (canEdit) {
      items.push({
        id: 'edit',
        label: 'Edit',
        icon: <IconEdit size={16} />,
        onClick: () => {
          setEditingMessage(actionSheetMessage);
          setDraft(actionSheetMessage.body);
        },
      });
    }

    if (canDelete) {
      items.push({
        id: 'delete',
        label: 'Delete',
        icon: <IconTrash size={16} />,
        destructive: true,
        onClick: () => handleRequestDelete(actionSheetMessage),
      });
    }

    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionSheetMessage, myMemberId, isAdmin, isSocialEnabled, onOpenExpenseFromChat, explainEnabled, expenses]);

  const attachSheetItems: ActionSheetItem[] = useMemo(
    () => [
      {
        id: 'camera',
        label: 'Camera',
        icon: <span>📷</span>,
        onClick: () => {
          void handlePickCamera();
        },
      },
      {
        id: 'gallery',
        label: 'Gallery',
        icon: <span>🖼️</span>,
        onClick: () => {
          void handlePickGallery();
        },
      },
      {
        id: 'expense',
        label: 'Attach expense',
        icon: <span>💳</span>,
        onClick: () => {
          setAttachSheetOpen(false);
          setExpensePickOpen(true);
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const expensePickItems: ActionSheetItem[] = useMemo(
    () => {
      if (!attachmentsEnabled) return [];
      return expenses
        .filter((e) => !isSettlementExpense(e))
        .slice(0, 20)
        .map((e) => ({
          id: e.id,
          label: e.title,
          subtitle: formatExpenseAmount(e.currency, e.amount),
          onClick: () => {
            void handleAttachExpense(e.id);
          },
        }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses, attachmentsEnabled]
  );

  const pinnedMessages = useMemo(() => messages.filter((m) => m.isPinned && !m.deletedAt), [messages]);
  const renderItems = useMemo(
    () => groupChatMessagesForRender(messages, hideMoneyEvents),
    [messages, hideMoneyEvents]
  );

  const renderEventCard = (message: TripMessage) => {
    const kind = message.kind || 'text';
    const isMine = message.memberId === myMemberId;
    const sender = memberById.get(message.memberId);
    const payload = message.payload;

    if (kind === 'image' && isMediaPayload(payload)) {
      return (
        <div key={message.id} id={`msg-${message.id}`} className="trip-chat-media-wrap" style={{ alignSelf: isMine ? 'flex-end' : 'flex-start' }}>
          <div
            className="trip-chat-media-card"
            onPointerDown={handleBubblePointerDown(message)}
            onPointerUp={handleBubblePointerUp}
            onPointerCancel={handleBubblePointerUp}
            onContextMenu={(e) => e.preventDefault()}
          >
            <ChatMediaImage path={payload.storagePath} alt="Chat photo" />
          </div>
        </div>
      );
    }

    if (kind === 'voice_note' && isMediaPayload(payload)) {
      return (
        <div key={message.id} id={`msg-${message.id}`} className="trip-chat-media-wrap" style={{ alignSelf: isMine ? 'flex-end' : 'flex-start' }}>
          <div
            className={`trip-chat-voice-card${isMine ? ' is-mine' : ''}`}
            onPointerDown={handleBubblePointerDown(message)}
            onPointerUp={handleBubblePointerUp}
            onPointerCancel={handleBubblePointerUp}
            onContextMenu={(e) => e.preventDefault()}
          >
            {!isMine && <span className="trip-chat-voice-sender">{sender?.name || 'Traveler'}</span>}
            <ChatVoicePlayer path={payload.storagePath} durationMs={payload.durationMs} />
          </div>
        </div>
      );
    }

    const expensePayload = isExpensePayload(payload) ? payload : isLinkPayload(payload) ? payload : null;
    if (!expensePayload) return null;

    const { variant, icon, whoLabel } = getChatExpenseCardPresentation(
      kind,
      isMine,
      sender?.name || 'Traveler'
    );
    const liveStatus = getChatExpenseLiveStatus(expensePayload.expenseId, liveExpenseIds, deletedExpenseIds);
    const isStale = shouldMarkChatExpenseCardStale(kind, liveStatus);
    const isConfirmed =
      kind === 'settlement_recorded' &&
      liveStatus === 'live' &&
      confirmedExpenseIds.has(expensePayload.expenseId);
    const canOpen = Boolean(onOpenExpenseFromChat && expensePayload.expenseId && liveStatus === 'live');

    const amountNum =
      typeof expensePayload.amount === 'number' ? expensePayload.amount : Number(expensePayload.amount);
    const amount =
      expensePayload.currency && Number.isFinite(amountNum)
        ? formatExpenseAmount(expensePayload.currency, amountNum)
        : null;
    const note = isExpensePayload(payload) ? payload.note : undefined;
    const hint = isStale
      ? liveStatus === 'deleted'
        ? 'Deleted'
        : 'Removed'
      : isConfirmed
        ? 'Confirmed'
        : kind === 'expense_deleted'
          ? 'In recycle bin'
          : 'Tap to view';

    const badgeText = isStale
      ? liveStatus === 'deleted' ? 'Deleted' : 'Removed'
      : isConfirmed
        ? 'Confirmed'
        : variant === 'refund'
          ? 'Refund'
          : variant === 'settlement'
            ? 'Settlement'
            : variant === 'dispute'
              ? 'Disputed'
              : variant === 'resolved'
                ? 'Resolved'
                : variant === 'deleted'
                  ? 'Recycled'
                  : 'Expense';

    const actionText = isStale || !canOpen
      ? hint
      : 'View transaction';

    return (
      <div
        key={message.id}
        id={`msg-${message.id}`}
        className="trip-chat-expense-card-wrap"
        style={{ alignSelf: 'center', width: '100%', maxWidth: '340px' }}
      >
        <button
          type="button"
          className={`trip-chat-expense-card trip-chat-expense-card--${variant}${isStale ? ' is-stale' : ''}${isConfirmed ? ' is-confirmed' : ''}`}
          onClick={() => {
            if (canOpen && expensePayload.expenseId) onOpenExpenseFromChat?.(expensePayload.expenseId);
          }}
          onPointerDown={handleBubblePointerDown(message)}
          onPointerUp={handleBubblePointerUp}
          onPointerCancel={handleBubblePointerUp}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="trip-chat-card-header">
            <div className="trip-chat-card-actor">
              <span className="trip-chat-card-icon-squircle" aria-hidden="true">
                {icon}
              </span>
              <span className="trip-chat-card-who">{whoLabel}</span>
            </div>
            <span className={`trip-chat-card-badge trip-chat-card-badge--${variant}`}>
              {badgeText}
            </span>
          </div>

          <div className="trip-chat-card-body">
            <span className="trip-chat-card-title">{expensePayload.title}</span>
            {amount ? <span className="trip-chat-card-amount">{amount}</span> : null}
          </div>

          {note ? <div className="trip-chat-card-note">{note}</div> : null}

          <div className="trip-chat-card-footer">
            <span className="trip-chat-card-hint">
              {actionText}
              {canOpen && <IconChevronRight size={13} style={{ marginLeft: 3, verticalAlign: 'middle' }} />}
            </span>
          </div>
        </button>
      </div>
    );
  };

  if (!myMemberId) {
    return (
      <div className="glass-card" style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
        Join this trip as a member to use chat.
      </div>
    );
  }

  const typingLine =
    typingEnabled && typingNames.length > 0
      ? typingNames.length === 1
        ? `${typingNames[0]} is typing…`
        : `${typingNames.slice(0, 2).join(', ')} are typing…`
      : null;

  return (
    <div className="trip-chat-panel">
      <LiveLocationChatBanner tripId={tripId} members={members} onShareMyLocation={onOpenLiveLocationShare} />

      {eventCardsEnabled && (
        <div className="trip-chat-bills-bar">
          <button
            type="button"
            className={`trip-chat-bills-toggle${hideMoneyEvents ? ' is-muted' : ''}`}
            onClick={() => setHideMoneyEvents(!hideMoneyEvents)}
          >
            {hideMoneyEvents ? 'Show bills' : 'Hide bills'}
          </button>
        </div>
      )}

      {isSocialEnabled && pinnedMessages.length > 0 && (
        <div className="trip-chat-pin-carousel" role="region" aria-label="Pinned notices">
          <div className="trip-chat-pin-track">
            {pinnedMessages.map((pin, index) => (
              <button
                key={pin.id}
                type="button"
                className="trip-chat-pin-slide"
                onClick={() => {
                  const el = document.getElementById(`msg-${pin.id}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
              >
                <span aria-hidden="true">📌</span>
                <span className="trip-chat-pin-label">
                  Pinned{pinnedMessages.length > 1 ? ` ${index + 1}/${pinnedMessages.length}` : ''}
                </span>
                <span className="trip-chat-pin-body">{pin.body}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={listRef}
        className="trip-chat-list"
        style={{
          flex: '1 1 auto',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          minHeight: 0,
        }}
      >
        {isLoading ? (
          <PulseLoader compact label="Loading chat…" />
        ) : messages.length === 0 ? (
          <div className="trip-chat-empty">
            <p className="trip-chat-empty-title">No messages yet</p>
            <p className="trip-chat-empty-copy">Say hi to your squad.</p>
            {showMoneyChips ? (
              <div className="trip-chat-money-chips" role="group" aria-label="Money shortcuts">
                {onOpenBalances ? (
                  <button
                    type="button"
                    className="trip-chat-money-chip"
                    onClick={() => {
                      triggerHaptic('light');
                      onOpenBalances();
                    }}
                  >
                    Check balances
                  </button>
                ) : null}
                {onOpenSettle ? (
                  <button
                    type="button"
                    className="trip-chat-money-chip"
                    onClick={() => {
                      triggerHaptic('light');
                      onOpenSettle();
                    }}
                  >
                    Settle up
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className="trip-chat-suggest-chips" role="group" aria-label="Suggested messages">
              {EMPTY_CHAT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="trip-chat-suggest-chip"
                  onClick={() => {
                    setDraft(suggestion);
                    composerInputRef.current?.focus();
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : renderItems.length === 0 ? (
          <div className="trip-chat-empty">
            <p className="trip-chat-empty-title">Bills are hidden</p>
            <p className="trip-chat-empty-copy">Chat is talk-only for now.</p>
          </div>
        ) : (
          renderItems.map((item) => {
            if (item.type === 'stack') {
              const expanded = expandedStacks.has(item.id);
              return (
                <div key={item.id} className="trip-chat-expense-stack">
                  <button
                    type="button"
                    className="trip-chat-expense-stack-toggle"
                    onClick={() => {
                      setExpandedStacks((prev) => {
                        const next = new Set(prev);
                        if (next.has(item.id)) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      });
                    }}
                  >
                    <span aria-hidden="true">💳</span>
                    <span>{chatExpenseStackLabel(item.messages.length)}</span>
                    <span className="trip-chat-expense-stack-action">{expanded ? 'Hide' : 'Show'}</span>
                  </button>
                  {expanded ? item.messages.map((stacked) => renderEventCard(stacked)) : null}
                </div>
              );
            }

            const message = item.message;
            const isMine = message.memberId === myMemberId;
            const sender = memberById.get(message.memberId);
            const isDeleted = Boolean(message.deletedAt);
            const parentMsg = message.replyToId ? messages.find((m) => m.id === message.replyToId) : null;
            const kind = message.kind || 'text';
            const isStructured =
              !isDeleted &&
              (EVENT_CARD_KINDS.has(kind) || kind === 'image' || kind === 'voice_note') &&
              Boolean(message.payload);

            if (isStructured) {
              return renderEventCard(message);
            }

            const day = new Date(message.createdAt).toDateString();
            const before = messages[messages.findIndex((m) => m.id === message.id) - 1];
            const newDay = !before || new Date(before.createdAt).toDateString() !== day;

            return (
              <Fragment key={message.id}>
              {newDay && (
                <div className="trip-chat-date">
                  {day === new Date().toDateString() ? 'Today' : new Date(message.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                </div>
              )}
              <div
                id={`msg-${message.id}`}
                className={`trip-chat-msg${isMine ? ' is-mine' : ''}`}
                style={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '82%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                {!isMine && (
                  <span className="trip-chat-sender" style={{ fontSize: '11px', fontWeight: 700, color: 'var(--primary-accent)', paddingLeft: '10px' }}>
                    {sender?.name || 'Traveler'}
                  </span>
                )}

                <div
                  onPointerDown={isDeleted ? undefined : handleBubblePointerDown(message)}
                  onPointerMove={isDeleted ? undefined : handleBubblePointerMove(message)}
                  onPointerUp={isDeleted ? undefined : handleBubblePointerUp}
                  onPointerCancel={isDeleted ? undefined : handleBubblePointerUp}
                  onContextMenu={(e) => e.preventDefault()}
                  className="trip-chat-bubble"
                  style={{
                    padding: '8px 12px',
                    borderRadius: isMine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    background: isMine ? 'var(--primary-accent)' : 'var(--bg-surface-elevated, rgba(0,0,0,0.04))',
                    color: isMine ? '#fff' : 'var(--text-primary)',
                    fontSize: '13px',
                    lineHeight: 1.4,
                    wordBreak: 'break-word',
                    fontStyle: isDeleted ? 'italic' : 'normal',
                    opacity: isDeleted ? 0.7 : 1,
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    touchAction: 'pan-y',
                    position: 'relative',
                  }}
                >
                  {parentMsg && (
                    <div
                      style={{
                        padding: '4px 8px',
                        borderRadius: '6px',
                        background: isMine ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.06)',
                        borderLeft: isMine ? '3px solid #fff' : '3px solid var(--primary-accent)',
                        marginBottom: '6px',
                        fontSize: '11px',
                        lineHeight: 1.3,
                      }}
                    >
                      <span style={{ fontWeight: 700, display: 'block', fontSize: '11px', color: isMine ? '#fff' : 'var(--primary-accent)' }}>
                        {memberById.get(parentMsg.memberId)?.name || 'Traveler'}
                      </span>
                      <span style={{ opacity: 0.9, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {parentMsg.body}
                      </span>
                    </div>
                  )}

                  {message.isPinned && (
                    <span style={{ fontSize: '11px', marginRight: '4px', opacity: 0.8 }} title="Pinned message">
                      📌
                    </span>
                  )}

                  {isDeleted ? 'This message was deleted' : message.body}
                </div>

                {isSocialEnabled &&
                  message.reactions &&
                  typeof message.reactions === 'object' &&
                  !Array.isArray(message.reactions) &&
                  Object.keys(message.reactions).length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '3px',
                      marginTop: '2px',
                      alignSelf: isMine ? 'flex-end' : 'flex-start',
                      paddingLeft: isMine ? '0' : '4px',
                      paddingRight: isMine ? '4px' : '0',
                    }}
                  >
                    {Object.entries(message.reactions).map(([emoji, memberIds]) => {
                      if (!memberIds || memberIds.length === 0) return null;
                      const hasMyReaction = myMemberId ? memberIds.includes(myMemberId) : false;
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleToggleReaction(message, emoji)}
                          style={{
                            border: hasMyReaction ? '1px solid var(--primary-accent)' : '1px solid var(--border-color)',
                            borderRadius: '12px',
                            padding: '1px 6px',
                            fontSize: '11px',
                            background: hasMyReaction ? 'rgba(63, 203, 189, 0.15)' : 'var(--bg-card)',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          <span>{emoji}</span>
                          {memberIds.length > 1 && <span style={{ fontSize: '11px', fontWeight: 600 }}>{memberIds.length}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}

                <span
                  className="trip-chat-time"
                  data-sender={isMine ? undefined : sender?.name || 'Traveler'}
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-muted)',
                    alignSelf: isMine ? 'flex-end' : 'flex-start',
                    padding: '0 4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {!isDeleted && message.editedAt ? ' · edited' : ''}

                  {isMine && isOutboxEnabled && !readReceiptsEnabled && (
                    <span style={{ fontSize: '11px' }}>
                      {message.status === 'sending' ? (
                        <span title="Queued offline">🕒</span>
                      ) : message.status === 'sent' ? (
                        <span title="Sent to server" style={{ color: 'var(--text-muted)' }}>
                          ✓
                        </span>
                      ) : (
                        <span title="Delivered" style={{ color: 'var(--primary-accent)' }}>
                          ✓✓
                        </span>
                      )}
                    </span>
                  )}

                  {isMine && readReceiptsEnabled && !isDeleted && (
                    <span
                      className={`trip-chat-read-ticks${isMessageReadByPeers(message) ? ' is-read' : ''}`}
                      title={isMessageReadByPeers(message) ? 'Read' : 'Sent'}
                    >
                      ✓✓
                    </span>
                  )}
                </span>
              </div>
              </Fragment>
            );
          })
        )}
      </div>

      {typingLine && <div className="trip-chat-typing-line">{typingLine}</div>}

      {replyingToMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 14px',
            background: 'var(--bg-secondary)',
            borderLeft: '3px solid var(--primary-accent)',
            fontSize: '12px',
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', marginRight: '8px' }}>
            <span style={{ fontWeight: 700, color: 'var(--primary-accent)', fontSize: '11px' }}>
              Replying to {memberById.get(replyingToMessage.memberId)?.name || 'Traveler'}
            </span>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--text-secondary)' }}>
              {replyingToMessage.body}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReplyingToMessage(null)}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
          >
            <IconClose size={16} />
          </button>
        </div>
      )}

      {editingMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 14px',
            fontSize: '11.5px',
            color: 'var(--text-secondary)',
            background: 'var(--bg-surface-elevated, rgba(0,0,0,0.03))',
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <span>✏️ Editing message</span>
          <button
            type="button"
            onClick={handleCancelEdit}
            style={{ background: 'none', border: 'none', color: 'var(--primary-accent)', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer', padding: '4px' }}
          >
            Cancel
          </button>
        </div>
      )}

      {sendError && (
        <div
          style={{
            padding: '6px 14px',
            fontSize: '11px',
            color: '#dc2626',
            background: 'rgba(220, 38, 38, 0.08)',
            borderTop: '1px solid rgba(220, 38, 38, 0.2)',
          }}
        >
          ⚠️ {sendError}
        </div>
      )}

      <div
        className={`trip-chat-composer${isInputFocused ? ' is-focused' : ''}${isRecording ? ' is-recording' : ''}${
          sendError || editingMessage || replyingToMessage || typingLine ? ' has-context' : ''
        }`}
      >
        {attachmentsEnabled && !editingMessage && (
          <button
            type="button"
            className="trip-chat-attach-btn"
            aria-label="Attach"
            disabled={isSending || isRecording}
            onClick={() => setAttachSheetOpen(true)}
          >
            +
          </button>
        )}

        {isRecording ? (
          <div className="trip-chat-recording-status" aria-live="polite">
            Recording… {recordSeconds}s / 60s
          </div>
        ) : (
          <input
            ref={composerInputRef}
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              broadcastTyping();
            }}
            onFocus={() => {
              setIsInputFocused(true);
              onComposerFocusChange?.(true);
              if (window.scrollY !== 0) window.scrollTo(0, 0);
              const list = listRef.current;
              if (list) list.scrollTop = list.scrollHeight;
            }}
            onBlur={() => {
              setIsInputFocused(false);
              onComposerFocusChange?.(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
              if (e.key === 'Escape') {
                if (editingMessage) handleCancelEdit();
                if (replyingToMessage) setReplyingToMessage(null);
              }
            }}
            placeholder={
              editingMessage
                ? 'Edit message...'
                : tripbotEnabled
                  ? 'Message or @tripbot Dinner 450…'
                  : isFeatureEnabled('enableWebTripHome', { tripId })
                    ? 'Message'
                    : 'Message your squad.'
            }
            maxLength={2000}
            className="trip-chat-input"
          />
        )}

        {voiceEnabled && !editingMessage && !draft.trim() ? (
          <button
            type="button"
            className={`trip-chat-voice-btn${isRecording ? ' is-active' : ''}`}
            aria-label={isRecording ? 'Release to send voice note' : 'Hold to record voice note'}
            disabled={isSending}
            onPointerDown={(e) => {
              e.preventDefault();
              void startVoiceRecording();
            }}
            onPointerUp={() => {
              void stopVoiceRecording(false);
            }}
            onPointerCancel={() => {
              void stopVoiceRecording(true);
            }}
            onPointerLeave={() => {
              if (isRecording) void stopVoiceRecording(false);
            }}
          >
            🎤
          </button>
        ) : (
          <button
            type="button"
            className="trip-chat-send-btn"
            disabled={!draft.trim() || isSending || isRecording}
            onClick={handleSend}
          >
            {editingMessage ? 'Update' : 'Send'}
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture={undefined}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null;
          e.target.value = '';
          void handleFileChosen(file);
        }}
      />

      <ActionSheet
        isOpen={Boolean(actionSheetMessage)}
        onClose={() => setActionSheetMessage(null)}
        header={
          isSocialEnabled && actionSheetMessage ? (
            <div className="wa-action-sheet-reactions" role="group" aria-label="Quick reactions">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="wa-action-sheet-reaction-btn"
                  aria-label={`React with ${emoji}`}
                  onClick={() => handleToggleReaction(actionSheetMessage, emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          ) : undefined
        }
        items={actionSheetItems}
      />

      <ActionSheet
        isOpen={attachSheetOpen}
        onClose={() => setAttachSheetOpen(false)}
        title="Attach"
        items={attachSheetItems}
      />

      <ActionSheet
        isOpen={expensePickOpen}
        onClose={() => setExpensePickOpen(false)}
        title="Attach expense"
        description={expensePickItems.length === 0 ? 'No expenses on this trip yet.' : undefined}
        items={expensePickItems}
      />

      <ExpenseSplitExplainSheet
        isOpen={explainShares !== null}
        onClose={() => setExplainShares(null)}
        title={explainTitle}
        shares={explainShares || []}
      />

      <TripbotConfirmSheet
        isOpen={Boolean(tripbotParsed)}
        onClose={() => setTripbotParsed(null)}
        onConfirm={() => {
          void handleTripbotConfirm();
        }}
        parsed={tripbotParsed}
        isSubmitting={tripbotSubmitting}
        baseCurrency={baseCurrency}
      />
    </div>
  );
}
