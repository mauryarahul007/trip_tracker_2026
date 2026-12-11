import { useState, useEffect, useRef, useMemo } from 'react';
import type { Category, Expense, Member } from '../types';
import { parseQuickExpense, resolveDefaultExpensePayerId, pickBestQuickExpenseParse } from '../utils/expenseQuickParser';
import {
  isSpeechRecognitionSupported,
  startSpeechRecognition,
  type SpeechRecognitionController,
} from '../utils/speechRecognition';
import { triggerHaptic } from '../utils/haptics';
import { formatAmount, getCurrencySymbol } from '../utils/currency';
import { CategoryIcon } from './CategoryIcon';
import { useEscapeKey } from '../utils/useEscapeKey';
import { useHistoryBack } from '../utils/useHistoryBack';
import { detectDuplicateExpense } from '../utils/duplicateExpenseDetector';
import { useTripStore } from '../store/tripStore';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  autoListen?: boolean;
  categories: Category[];
  historicalExpenses: Expense[];
  visibleMembers: Member[];
  currentMemberId?: string | null;
  baseCurrency: string;
  tripName?: string;
  tripId?: string | null;
  onSaveQuickExpense: (expense: {
    title: string;
    amount: number;
    currency: string;
    category: string;
    date: string;
    paidBy: string;
    splitMode: 'equal';
    splitMemberIds: string[];
  }) => Promise<{ success: boolean; error?: string }>;
  onOpenFullFormWithTemplate?: (template: {
    title: string;
    amount: number;
    category: string;
    paidBy?: string;
    date?: string;
    splitMemberIds?: string[];
  }) => void;
}

export function SmartExpenseQuickAddModal({
  isOpen,
  onClose,
  autoListen = false,
  categories,
  historicalExpenses,
  visibleMembers,
  currentMemberId = null,
  baseCurrency,
  tripName,
  tripId = null,
  onSaveQuickExpense,
  onOpenFullFormWithTemplate,
}: Props) {
  const isHorizonUi = useTripStore((s) => s.isFeatureEnabled('enableHorizonUi', { tripId: tripId || undefined }));
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [isVoiceGenerated, setIsVoiceGenerated] = useState(false);
  const [payerOverride, setPayerOverride] = useState<string | null>(null);
  const [voiceLang, setVoiceLang] = useState<string>(() => {
    const saved = localStorage.getItem('trip_tracker_voice_lang');
    if (saved) return saved;
    if (baseCurrency === 'INR') return 'en-IN';
    const userLang = navigator.language || 'en-IN';
    return userLang.startsWith('en') ? userLang : 'en-IN';
  });

  const recognitionRef = useRef<SpeechRecognitionController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useHistoryBack(isOpen, onClose);
  useEscapeKey(isOpen, onClose);

  // Check speech recognition availability across Web and Native platforms
  useEffect(() => {
    let mounted = true;
    isSpeechRecognitionSupported().then((supported) => {
      if (mounted) setSpeechSupported(supported);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const cancelAutoSaveCountdown = () => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownSeconds(null);
  };

  const startAutoSaveCountdown = () => {
    cancelAutoSaveCountdown();
    setCountdownSeconds(3);
    countdownTimerRef.current = setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev === null || prev <= 1) {
          if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setIsRecording(false);
  };

  const startListening = () => {
    // Clean up any stale session first
    stopListening();

    try {
      const controller = startSpeechRecognition({
        language: voiceLang,
        continuous: true,
        maxAlternatives: 3,
        silenceTimeoutMs: 2400,
        onStart: () => {
          setIsRecording(true);
          setErrorMessage('');
        },
        onResult: (payload) => {
          const candidates = payload.alternatives && payload.alternatives.length > 0
            ? payload.alternatives
            : [payload.transcript];

          const best = pickBestQuickExpenseParse(
            candidates,
            categories,
            historicalExpenses,
            visibleMembers,
            currentMemberId
          );

          const chosenText = best?.bestTranscript || payload.transcript;
          if (chosenText && chosenText.trim()) {
            setInputText(chosenText.trim());
            setIsVoiceGenerated(true);
          }
        },
        onError: (errText) => {
          setIsRecording(false);
          setErrorMessage(errText);
        },
        onEnd: () => {
          setIsRecording(false);
        },
      });

      recognitionRef.current = controller;
      triggerHaptic('medium');
    } catch (e) {
      console.warn('Failed to start speech recognition:', e);
      setIsRecording(false);
      setErrorMessage('Could not activate microphone. Please tap mic again or type below.');
    }
  };

  const toggleRecording = () => {
    cancelAutoSaveCountdown();
    if (isRecording) {
      stopListening();
      triggerHaptic('light');
    } else {
      startListening();
    }
  };

  // Trigger speech recognition on modal open if autoListen requested
  useEffect(() => {
    if (isOpen) {
      setInputText('');
      setErrorMessage('');
      cancelAutoSaveCountdown();
      setIsVoiceGenerated(false);
      setPayerOverride(null);

      if (autoListen) {
        const timer = setTimeout(() => {
          startListening();
        }, 220);
        return () => clearTimeout(timer);
      } else {
        setTimeout(() => inputRef.current?.focus(), 100);
      }
    } else {
      cancelAutoSaveCountdown();
      stopListening();
    }
  }, [isOpen, autoListen]);

  useEffect(() => {
    return () => {
      cancelAutoSaveCountdown();
      stopListening();
    };
  }, []);

  const parsed = parseQuickExpense(
    inputText,
    categories,
    historicalExpenses,
    visibleMembers,
    currentMemberId
  );

  const inferredPayerId = resolveDefaultExpensePayerId(visibleMembers, {
    parsedPaidById: parsed?.paidById,
    currentMemberId,
  });
  const selectedPayerId = payerOverride || inferredPayerId;
  const selectedPayer = visibleMembers.find((m) => m.id === selectedPayerId);

  const duplicateMatch = useMemo(() => {
    if (!parsed || !parsed.amount || parsed.amount <= 0) return null;
    return detectDuplicateExpense(
      {
        amount: parsed.amount,
        currency: parsed.currency || baseCurrency,
        title: parsed.title,
        date: parsed.date || new Date().toISOString().slice(0, 10),
        categoryId: parsed.categoryId,
        paidById: parsed.paidById || selectedPayerId || undefined,
      },
      historicalExpenses,
      categories,
      visibleMembers
    );
  }, [parsed, historicalExpenses, categories, visibleMembers, baseCurrency, selectedPayerId]);

  // Once voice recognition completes and a valid amount is detected, start 3-second auto-save countdown
  // Pauses automatically if a candidate duplicate is detected to prevent accidental double-logging
  useEffect(() => {
    if (
      !isRecording &&
      isVoiceGenerated &&
      parsed?.amount &&
      parsed.amount > 0 &&
      selectedPayerId &&
      countdownSeconds === null &&
      !isSubmitting &&
      !duplicateMatch
    ) {
      startAutoSaveCountdown();
    }
  }, [isRecording, isVoiceGenerated, parsed?.amount, selectedPayerId, isSubmitting, countdownSeconds, duplicateMatch]);

  // Execute auto-save on countdown reach 0
  useEffect(() => {
    if (countdownSeconds === 0) {
      setCountdownSeconds(null);
      handle1TapSave();
    }
  }, [countdownSeconds]);

  const handle1TapSave = async () => {
    cancelAutoSaveCountdown();
    if (!parsed || !parsed.amount || parsed.amount <= 0) {
      setErrorMessage('Please specify a valid expense amount.');
      return;
    }

    const payer = selectedPayerId;
    if (!payer) {
      setErrorMessage('Who paid? Pick your name (or another member) before saving.');
      return;
    }

    const splitMembers =
      parsed.splitMemberIds && parsed.splitMemberIds.length > 0
        ? parsed.splitMemberIds
        : visibleMembers.map((m) => m.id);

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const res = await onSaveQuickExpense({
        title: parsed.title || 'Quick Expense',
        amount: parsed.amount,
        currency: parsed.currency || baseCurrency,
        category: parsed.categoryId || categories[0]?.id || 'cat-misc',
        date: parsed.date || new Date().toISOString().slice(0, 10),
        paidBy: payer,
        splitMode: 'equal',
        splitMemberIds: splitMembers,
      });

      if (res.success) {
        triggerHaptic('success');
        onClose();
      } else {
        setErrorMessage(res.error || 'Failed to save quick expense.');
      }
    } catch {
      setErrorMessage('An unexpected error occurred while saving.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCustomizeInFullForm = () => {
    cancelAutoSaveCountdown();
    if (!parsed) return;
    triggerHaptic('light');
    onClose();
    if (onOpenFullFormWithTemplate) {
      onOpenFullFormWithTemplate({
        title: parsed.title,
        amount: parsed.amount || 0,
        category: parsed.categoryId || categories[0]?.id || 'cat-misc',
        paidBy: selectedPayerId || undefined,
        date: parsed.date,
        splitMemberIds: parsed.splitMemberIds,
      });
    }
  };

  if (!isOpen) return null;

  if (isHorizonUi) {
    const payerName = selectedPayer
      ? selectedPayer.id === currentMemberId
        ? 'You paid'
        : `${selectedPayer.name} paid`
      : 'Who paid?';
    const splitCount = parsed?.splitMemberIds?.length || visibleMembers.length || 0;
    const previewSub = [payerName, `Equal · ${splitCount}`, 'Today'].join(' · ');
    const saveLabel =
      tripName && tripName.trim()
        ? `Add to ${tripName}`
        : parsed?.amount
          ? `Save · ${parsed.title}`
          : 'Save';

    return (
      <div className="modal-overlay" onClick={onClose}>
        <div
          className="horizon-quick-add"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-add-title"
          data-testid="horizon-quick-add"
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 8 }}>
            <h3 id="quick-add-title" className="horizon-quick-add-title">
              Quick add
            </h3>
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '6px 10px', fontSize: 13, borderRadius: 8, fontWeight: 600 }}
              onClick={() => {
                cancelAutoSaveCountdown();
                triggerHaptic('light');
                onClose();
              }}
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
            <label className="horizon-quick-add-field">
              <span className="horizon-quick-add-label">Type it like a message</span>
              <input
                ref={inputRef}
                type="text"
                data-testid="quick-add-text"
                className="horizon-quick-add-input"
                placeholder='e.g. "lunch 2400" or "500 coffee"'
                value={inputText}
                onChange={(e) => {
                  cancelAutoSaveCountdown();
                  setInputText(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && parsed?.amount) {
                    e.preventDefault();
                    handle1TapSave();
                  }
                }}
              />
            </label>
            {speechSupported && (
              <button
                type="button"
                className="hit-area"
                data-testid="quick-add-mic"
                onClick={toggleRecording}
                aria-label={isRecording ? 'Stop listening' : 'Start voice recording'}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  border: 'none',
                  background: isRecording ? 'color-mix(in srgb, var(--color-danger) 16%, transparent)' : 'var(--horizon-primary-light, color-mix(in srgb, var(--primary-accent) 14%, transparent))',
                  color: isRecording ? 'var(--color-danger)' : 'var(--primary-accent)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="22" />
                </svg>
              </button>
            )}
          </div>

          {isRecording && (
            <p data-testid="quick-add-listening" style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text-secondary)', fontStyle: 'italic' }}>
              Listening… say &ldquo;500 lunch at the dhaba&rdquo;
            </p>
          )}

          {parsed?.amount ? (
            <div className="horizon-quick-add-preview" data-testid="quick-add-preview">
              <div className="horizon-quick-add-preview-icon">
                <CategoryIcon categoryId={parsed.categoryId || ''} size={20} />
              </div>
              <div className="horizon-quick-add-preview-copy">
                <p className="horizon-quick-add-preview-title" data-testid="quick-add-preview-title">
                  {parsed.title || 'Expense'}
                </p>
                <p className="horizon-quick-add-preview-sub" data-testid="quick-add-preview-sub">
                  {previewSub}
                </p>
              </div>
              <span className="horizon-quick-add-preview-amount amount-mono" data-testid="quick-add-preview-amount">
                {formatAmount(
                  parsed.amount,
                  getCurrencySymbol(parsed.currency || baseCurrency),
                )}
              </span>
            </div>
          ) : null}

          {errorMessage && (
            <div style={{ color: 'var(--color-danger)', fontSize: 12, marginTop: 10 }} data-testid="quick-add-error">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            className="horizon-quick-add-save"
            data-testid="quick-add-save"
            disabled={!parsed?.amount || isSubmitting}
            onClick={handle1TapSave}
          >
            {isSubmitting ? 'Saving…' : saveLabel}
          </button>

          {onOpenFullFormWithTemplate && parsed?.amount ? (
            <button
              type="button"
              className="secondary-btn"
              style={{ width: '100%', marginTop: 8, padding: '10px 14px', fontSize: 13 }}
              onClick={handleCustomizeInFullForm}
            >
              Customize…
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '480px',
          width: '92%',
          padding: '24px',
          borderRadius: 'var(--border-radius-lg, 20px)',
          background: 'var(--card-bg, var(--bg-surface))',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
            <button
              type="button"
              className="secondary-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                fontSize: '12.5px',
                borderRadius: '8px',
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
              onClick={() => {
                cancelAutoSaveCountdown();
                triggerHaptic('light');
                onClose();
              }}
              aria-label="Go back"
              title="Go back"
            >
              <span>←</span>
              <span>Back</span>
            </button>
            <span style={{ fontSize: '20px', flexShrink: 0 }}>🎙️</span>
            <div style={{ minWidth: 0 }}>
              <h3 id="quick-add-title" style={{ margin: 0, fontSize: '17px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Voice Quick-Add
              </h3>
              <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Speak or type in natural language
              </p>
            </div>
          </div>
          <div className="u-row-8">
            {speechSupported && (
              <select
                value={voiceLang}
                onChange={(e) => {
                  const newLang = e.target.value;
                  setVoiceLang(newLang);
                  localStorage.setItem('trip_tracker_voice_lang', newLang);
                  if (isRecording) {
                    stopListening();
                    setTimeout(() => startListening(), 100);
                  }
                }}
                style={{
                  padding: '5px 8px',
                  fontSize: '11.5px',
                  borderRadius: '8px',
                  background: 'var(--bg-subtle, rgba(255,255,255,0.06))',
                  color: 'var(--text-secondary, #94a3b8)',
                  border: '1px solid var(--border-color, rgba(255,255,255,0.12))',
                  cursor: 'pointer',
                  fontWeight: 600,
                  outline: 'none',
                }}
                title="Voice recognition dialect/accent"
                aria-label="Voice recognition dialect/accent"
              >
                <option value="en-IN">🇮🇳 English (India)</option>
                <option value="en-US">🇺🇸 English (US)</option>
                <option value="en-GB">🇬🇧 English (UK)</option>
                <option value="hi-IN">🇮🇳 हिन्दी (Hindi)</option>
              </select>
            )}
            <button
              type="button"
              className="secondary-btn"
              style={{
                padding: '6px 10px',
                fontSize: '13px',
                borderRadius: '8px',
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
              onClick={() => {
                cancelAutoSaveCountdown();
                triggerHaptic('light');
                onClose();
              }}
              aria-label="Close"
              title="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Pulsing Audio Waveform Bar during Active Recording */}
        {isRecording && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '14px 16px',
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.08), rgba(249, 115, 22, 0.08))',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: '14px',
              marginBottom: '14px',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', height: '28px' }}>
              <span className="voice-wave-bar bar-1" />
              <span className="voice-wave-bar bar-2" />
              <span className="voice-wave-bar bar-3" />
              <span className="voice-wave-bar bar-4" />
              <span className="voice-wave-bar bar-5" />
            </div>
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-danger, #ef4444)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ animation: 'pulse 1.2s infinite', display: 'inline-block' }}>🔴</span>
              <span>Listening... Speak naturally (e.g. &ldquo;500 coffee&rdquo; or &ldquo;Lunch 1200 paid by Rahul&rdquo;)</span>
            </div>
          </div>
        )}

        {/* 3-Second Hands-Free Auto-Save Countdown Banner */}
        {countdownSeconds !== null && countdownSeconds > 0 && parsed?.amount && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(6, 182, 212, 0.12))',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '14px',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span style={{ fontSize: '18px' }}>⚡</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#059669' }}>
                  Auto-saving in {countdownSeconds}s...
                </div>
                <div className="u-hint">
                  Hands-free quick save active
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                className="secondary-btn"
                onClick={cancelAutoSaveCountdown}
                style={{ padding: '4px 8px', fontSize: '11.5px', borderRadius: '7px', fontWeight: 600 }}
              >
                ⏸️ Pause / Edit
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={handle1TapSave}
                style={{ padding: '4px 10px', fontSize: '11.5px', borderRadius: '7px', fontWeight: 700 }}
              >
                Save Now ⚡
              </button>
            </div>
          </div>
        )}

        {/* Duplicate Warning Alert Banner (Pauses Auto-Save) */}
        {duplicateMatch && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '12px',
              background: duplicateMatch.confidence === 'high' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              border: `1px solid ${duplicateMatch.confidence === 'high' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}
          >
            <span style={{ fontSize: '18px', flexShrink: 0 }}>⚠️</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: duplicateMatch.confidence === 'high' ? 'var(--color-danger, #ef4444)' : '#d97706' }}>
                Possible Duplicate Found (Auto-Save Paused)
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {duplicateMatch.reason}
              </div>
            </div>
          </div>
        )}

        {/* Input Bar with Voice Microphone Button */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <input
            ref={inputRef}
            type="text"
            className="input-field"
            placeholder='e.g. "500 coffee", "Paid 200 for cab by Rahul", "1450 dinner"'
            value={inputText}
            onChange={(e) => {
              cancelAutoSaveCountdown();
              setInputText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && parsed?.amount) {
                e.preventDefault();
                handle1TapSave();
              }
            }}
            style={{
              paddingRight: speechSupported ? '44px' : '12px',
              fontSize: '14px',
            }}
          />
          {speechSupported && (
            <button className="hit-area"
              type="button"
              onClick={toggleRecording}
              aria-label={isRecording ? 'Stop listening' : 'Start voice recording'}
              title={isRecording ? 'Listening...' : 'Voice Quick-Add'}
              style={{
                position: 'absolute',
                right: '6px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: isRecording ? 'var(--color-danger, #ef4444)' : 'rgba(239, 68, 68, 0.12)',
                color: isRecording ? '#fff' : 'var(--color-danger, #ef4444)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </button>
          )}
        </div>

        {/* Parsed Result Preview Card */}
        {parsed && (
          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'var(--bg-card-subtle, rgba(255, 255, 255, 0.04))',
              border: '1px solid var(--border-color)',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Parsed Preview
              </span>
              <span style={{ fontSize: '11px', color: parsed.amount ? 'var(--color-success, #10b981)' : 'var(--text-muted)' }}>
                {parsed.amount ? '✓ Ready to Save' : '⚠️ Need Amount'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ fontSize: '15.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {parsed.title}
              </div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--primary-accent)' }}>
                {parsed.amount ? formatAmount(parsed.amount, parsed.currency || baseCurrency) : '—'}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {parsed.categoryName && (
                <span className="member-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'rgba(15, 169, 143, 0.12)', color: 'var(--primary-accent)', border: '1px solid rgba(15, 169, 143, 0.25)' }}>
                  <CategoryIcon categoryId={parsed.categoryId || ''} size={12} />
                  {parsed.categoryName}
                </span>
              )}
              {visibleMembers.length > 0 ? (
                <label
                  className="member-badge"
                  style={{
                    background: selectedPayer ? 'rgba(59, 130, 246, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                    color: selectedPayer ? '#3b82f6' : '#d97706',
                    border: selectedPayer
                      ? '1px solid rgba(59, 130, 246, 0.25)'
                      : '1px solid rgba(245, 158, 11, 0.35)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: 'pointer',
                  }}
                >
                  👤 {selectedPayer ? 'Paid by' : 'Who paid?'}
                  <select
                    value={selectedPayerId || ''}
                    aria-label="Who paid for this expense"
                    onChange={(e) => {
                      cancelAutoSaveCountdown();
                      setPayerOverride(e.target.value || null);
                    }}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: 'inherit',
                      fontWeight: 700,
                      fontSize: 'inherit',
                      cursor: 'pointer',
                      outline: 'none',
                      maxWidth: '160px',
                    }}
                  >
                    {!selectedPayerId ? <option value="">Select member</option> : null}
                    {visibleMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}{m.id === currentMemberId ? ' (you)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {parsed.paymentMode && (
                <span className="member-badge" style={{ background: 'rgba(234, 179, 8, 0.12)', color: '#eab308', border: '1px solid rgba(234, 179, 8, 0.25)' }}>
                  💳 {parsed.paymentMode}
                </span>
              )}
              {parsed.splitMemberIds && parsed.splitMemberIds.length > 0 && (
                <span className="member-badge" style={{ background: 'rgba(168, 85, 247, 0.12)', color: '#a855f7', border: '1px solid rgba(168, 85, 247, 0.25)' }}>
                  👥 {parsed.splitMemberIds.length} members
                </span>
              )}
              {parsed.date && (
                <span className="member-badge" style={{ color: 'var(--text-muted)' }}>
                  📅 {parsed.date}
                </span>
              )}
            </div>
          </div>
        )}

        {errorMessage && (
          <div style={{ color: 'var(--color-danger, #ef4444)', fontSize: '12px', marginBottom: '12px' }}>
            {errorMessage}
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
          <button
            type="button"
            className="primary-btn"
            style={{ flex: 1, padding: '10px 16px', fontSize: '14px', fontWeight: 600 }}
            disabled={!parsed?.amount || isSubmitting}
            onClick={handle1TapSave}
          >
            {isSubmitting
              ? 'Saving...'
              : parsed?.amount
              ? `⚡ 1-Tap Save · ${parsed.title} (${formatAmount(parsed.amount, parsed.currency || baseCurrency)})`
              : '⚡ 1-Tap Save'}
          </button>
          {onOpenFullFormWithTemplate && (
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '10px 14px', fontSize: '13px' }}
              onClick={handleCustomizeInFullForm}
            >
              Customize...
            </button>
          )}
          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '10px 14px', fontSize: '13px' }}
            onClick={() => {
              cancelAutoSaveCountdown();
              triggerHaptic('light');
              onClose();
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
