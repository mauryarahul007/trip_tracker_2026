import { netAmount } from '../utils/refunds';
import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { Expense, Group, Member, Trip } from '../types';
import type { MemberBalance, Transfer } from '../utils/settlement';
import { settlementPartiesForRecorder } from '../utils/settlement';
import { IconEdit, IconShare, IconClose, IconSparkles, IconMembers } from './Icons';
import { formatAmount, getCurrencySymbol, formatMoneyNumber } from '../utils/currency';
import { sendPushNotification } from '../services/pushApi';
import { useTripStore } from '../store/tripStore';
import { avatarColorForName } from '../utils/avatarColor';
import { initial } from '../utils/initials';
import { triggerHaptic } from '../utils/haptics';
import { QuietStatus } from './QuietStatus';
import { UpiPaymentModal } from './UpiPaymentModal';
import {
  canvasToPngFile,
  drawSettlementShareCard,
  getSettlementShareCardLayout,
} from '../utils/settlementShareCard';
import { BoardingPassHeroCard } from './BoardingPassHeroCard';
import { HorizonPositionHero } from './HorizonPositionHero';
import { HorizonBudgetPace } from './HorizonBudgetPace';
import { HorizonSettlePlan, type HorizonPlanRowModel } from './HorizonSettlePlan';
import { memberCashAndShare } from '../utils/passBackStub';
import { horizonSettleOrder } from '../utils/rowImpact';
import { StickyBalanceBar } from './StickyBalanceBar';
import { ConfettiBurst } from './ConfettiBurst';
import { playTicketTear, playStampThud } from '../utils/soundEffects';
import { useDataSaverEnabled } from '../hooks/useDataSaverEnabled';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useHistoryBack } from '../utils/useHistoryBack';
import { shareTextOrWhatsApp } from '../utils/shareText';


type Props = {
  trip: Trip;
  balances: MemberBalance[];
  groups: Group[];
  transfers: Transfer[];
  activeTripExpenses: Expense[];
  onSettle: (fromMemberId: string, toMemberId: string, amount: number, fromLabel: string, toLabel: string, totalDebt?: number) => void;
  isAdmin: boolean;
  myMemberId: string | null;
  members: Record<string, Member>;
  onOpenSquadBadges?: () => void;
  // Cross-linking: tapping a person's balance routes to the ledger,
  // pre-filtered to transactions involving them.
  onMemberClick?: (memberId: string) => void;
};



type TransferRowProps = {
  /** Horizon settle list layout (Remind + Mark paid / Pay). */
  horizonUi?: boolean;
  transfer: Transfer;
  rowKey: string;
  tripId: string;
  tripName?: string;
  note?: string;
  currencySymbol: string;
  myMemberId: string | null;
  isSettled: boolean;
  canSettle: boolean;
  customValue: string;
  customOpen: boolean;
  onToggleCustom: () => void;
  onCustomChange: (v: string) => void;
  onSettle: (fromMemberId: string, toMemberId: string, amount: number, fromLabel: string, toLabel: string, totalDebt?: number) => void;
  onOpenUpi?: (transfer: Transfer) => void;
  isUpiEnabled?: boolean;
  isGlobalRailsEnabled?: boolean;
  baseCurrency?: string;
  balances: MemberBalance[];
  groups: Group[];
  activeTripExpenses: Expense[];
  members: Record<string, Member>;
  onMemberClick?: (memberId: string) => void;
  isShareCardEnabled?: boolean;
  /** Flutter settle button labels / Remind tint when enableWebVisualPolish */
  visualPolish?: boolean;
};

interface MemberAuditDetails {
  memberId: string;
  name: string;
  netBalance: number;
  totalPaid: number;
  totalOwed: number;
  contributions: {
    expenseId: string;
    title: string;
    date: string;
    paid: number;
    owed: number;
    net: number;
  }[];
}

interface NodeAuditDetails {
  nodeName: string;
  isGroup: boolean;
  combinedBalance: number;
  members: MemberAuditDetails[];
}

function getAuditDetailsForNode(
  nodeId: string,
  nodeName: string,
  balances: MemberBalance[],
  groups: Group[],
  activeTripExpenses: Expense[]
): NodeAuditDetails {
  const isGroup = nodeId.startsWith('group:');
  let memberIds: string[] = [];

  if (isGroup) {
    const groupId = nodeId.slice('group:'.length);
    const group = groups.find((g) => g.id === groupId);
    memberIds = group ? group.memberIds : [];
  } else {
    memberIds = [nodeId.slice('member:'.length)];
  }

  const memberAudits: MemberAuditDetails[] = memberIds.map((mid) => {
    const name = balances.find((b) => b.memberId === mid)?.name || 'Deleted Member';
    const netBalance = balances.find((b) => b.memberId === mid)?.balance || 0;

    const contributions = activeTripExpenses
      .filter((exp) => !exp.isSettlement && !exp.deletedAt)
      .map((exp) => {
        const paid = exp.paidBy === mid ? exp.amount : 0;
        const owed = exp.resolvedShares[mid] || 0;
        return {
          expenseId: exp.id,
          title: exp.title,
          date: exp.date,
          paid,
          owed,
          net: paid - owed
        };
      })
      .filter((c) => Math.abs(c.paid) > 0.01 || Math.abs(c.owed) > 0.01);

    const totalPaid = contributions.reduce((sum, c) => sum + c.paid, 0);
    const totalOwed = contributions.reduce((sum, c) => sum + c.owed, 0);

    return {
      memberId: mid,
      name,
      netBalance,
      totalPaid,
      totalOwed,
      contributions
    };
  });

  const combinedBalance = memberAudits.reduce((sum, m) => sum + m.netBalance, 0);

  return {
    nodeName,
    isGroup,
    combinedBalance,
    members: memberAudits
  };
}

function TransferRow({
  transfer: t,
  tripId,
  tripName,
  note,
  currencySymbol,
  myMemberId,
  canSettle,
  customValue,
  customOpen,
  onToggleCustom,
  onCustomChange,
  onSettle,
  onOpenUpi,
  isUpiEnabled,
  isGlobalRailsEnabled,
  baseCurrency,
  balances,
  groups,
  activeTripExpenses,
  members,
  onMemberClick,
  isShareCardEnabled,
  horizonUi = false,
  visualPolish = false,
}: Omit<TransferRowProps, 'isSettled'> & { isSettled?: boolean; visualPolish?: boolean }) {
  const settleAmount = parseFloat(customValue) || t.amount;
  const [showAudit, setShowAudit] = useState(false);
  const showExplainNumber = useTripStore((s) => s.isFeatureEnabled('enableExplainThisNumber', { tripId }));
  const compactSummaryOn = useTripStore((s) => s.isFeatureEnabled('enableCompactSummary', { tripId }));
  const isDataSaverFlagEnabled = useTripStore((s) => s.isFeatureEnabled('enableDataSaverMode', { tripId }));
  const dataSaverPref = useDataSaverEnabled();
  const dataSaverActive = isDataSaverFlagEnabled && dataSaverPref;
  const [reminderStatus, setReminderStatus] = useState<'idle' | 'sending' | 'sent' | 'rateLimited'>('idle');
  const [moreOpen, setMoreOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [isTorn, setIsTorn] = useState(false);
  const fireCelebration = () => {
    setCelebrate(true);
    setIsTorn(true);
    playTicketTear();
    setTimeout(() => {
      playStampThud();
    }, 280);
    setTimeout(() => {
      setCelebrate(false);
      setIsTorn(false);
    }, 900);
  };

  const fromAudit = getAuditDetailsForNode(t.from, t.fromLabel, balances, groups, activeTripExpenses);
  const toAudit = getAuditDetailsForNode(t.to, t.toLabel, balances, groups, activeTripExpenses);

  const isYouPayer = !t.from.startsWith('group:') && t.fromMemberId === myMemberId;
  const isYouReceiver = !t.to.startsWith('group:') && t.toMemberId === myMemberId;
  const mine = isYouPayer || isYouReceiver;
  const otherMemberId = isYouPayer ? t.toMemberId : t.fromMemberId;
  const debtorMember = members[t.fromMemberId];
  const creditorMember = members[t.toMemberId];
  const upiId = creditorMember?.upiId || '';
  const horizonTitle = isYouReceiver
    ? `${t.fromLabel} pays you`
    : isYouPayer
      ? `You pay ${t.toLabel}`
      : `${t.fromLabel} pays ${t.toLabel}`;
  const horizonAmountColor = isYouReceiver
    ? 'var(--horizon-success, var(--color-success))'
    : isYouPayer
      ? 'var(--horizon-danger, var(--color-danger))'
      : 'var(--text-secondary)';

  const displayAvatarUrl = isYouPayer
    ? creditorMember?.avatarUrl
    : isYouReceiver
    ? debtorMember?.avatarUrl
    : debtorMember?.avatarUrl;

  const displayName = isYouPayer
    ? t.toLabel
    : isYouReceiver
    ? t.fromLabel
    : t.fromLabel;

  const doMarkPaid = () => {
    triggerHaptic('success');
    fireCelebration();
    const parties = settlementPartiesForRecorder(t, myMemberId, groups);
    onSettle(parties.fromMemberId, parties.toMemberId, t.amount, t.fromLabel, t.toLabel, t.amount);
  };

  const handleRemind = async () => {
    const fromLinkedUserId = members[t.fromMemberId]?.linkedUserId;
    if (!fromLinkedUserId) return;
    setReminderStatus('sending');
    const result = await sendPushNotification(
      [fromLinkedUserId],
      tripName || 'Trip Tracker',
      'settlement_reminder',
      { toLabel: t.toLabel, amount: formatMoneyNumber(t.amount, currencySymbol), currency: currencySymbol, fromMemberId: t.fromMemberId, toMemberId: t.toMemberId },
      tripId
    );
    setReminderStatus(result.ok ? 'sent' : result.rateLimited ? 'rateLimited' : 'idle');
  };

  const remindLabel =
    reminderStatus === 'sending' ? 'Sending…' :
    reminderStatus === 'sent' ? '✓ Reminded' :
    reminderStatus === 'rateLimited' ? 'Already reminded' :
    '🔔 Remind';

  // Kept as the last-resort fallback inside handleShareCard's catch block
  // below (e.g. canvas/share-sheet failure) -- no longer wired to its own
  // button now that "Share Card" covers the same reminder-sharing need.
  const handleShareReminder = async () => {
    triggerHaptic('light');
    const shareText = `Hey ${t.fromLabel}, just a reminder to settle ${formatAmount(settleAmount, currencySymbol)} to ${t.toLabel} for our trip "${tripName || 'Trip'}".`;

    await shareTextOrWhatsApp('Trip Settlement Reminder', shareText);
  };

  const handleShareCard = async () => {
    triggerHaptic('light');
    const input = {
      tripName: tripName || 'Trip',
      fromLabel: t.fromLabel,
      toLabel: t.toLabel,
      amount: settleAmount,
      currencySymbol,
      upiId: members[t.toMemberId]?.upiId || null,
    };
    const layout = getSettlementShareCardLayout(input);
    const shareText = layout.caption;
    const downloadPng = (file: File) => {
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(url);
    };
    const openWhatsApp = () => {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
    };

    try {
      const canvas = document.createElement('canvas');
      canvas.width = layout.width;
      canvas.height = layout.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      drawSettlementShareCard(ctx, input);
      const file = await canvasToPngFile(canvas, layout.fileName);
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (typeof navigator.share === 'function') {
        const payload: ShareData = { title: 'Trip settlement', text: shareText, files: [file] };
        if (!nav.canShare || nav.canShare(payload)) {
          try {
            await navigator.share(payload);
            return;
          } catch (err) {
            if ((err as Error).name === 'AbortError') return;
          }
        }
        try {
          await navigator.share({ title: 'Trip settlement', text: shareText });
        } catch {
          openWhatsApp();
        }
        downloadPng(file);
        return;
      }
      downloadPng(file);
      openWhatsApp();
    } catch {
      void handleShareReminder();
    }
  };

  if (horizonUi) {
    const avatar = (member: Member | undefined, label: string) =>
      member?.avatarUrl ? (
        <img src={member.avatarUrl} alt="" className="horizon-settle-avatar" loading="lazy" decoding="async" />
      ) : (
        <span className="horizon-settle-avatar horizon-settle-avatar-fallback" style={{ background: avatarColorForName(label) }}>
          {initial(label)}
        </span>
      );

    const horizonRemindLabel =
      reminderStatus === 'sending' ? 'Sending…' :
      reminderStatus === 'sent' ? 'Reminded' :
      reminderStatus === 'rateLimited' ? 'Already reminded' :
      'Remind';

    return (
      <div
        className={`traveler-settlement-card horizon-settle-card${mine ? '' : ' horizon-settle-card-dim'}${isTorn ? ' perforated-tear-active' : ''}`}
        style={{ opacity: mine ? 1 : 0.75 }}
        role={!mine && canSettle ? 'button' : undefined}
        tabIndex={!mine && canSettle ? 0 : undefined}
        onClick={!mine && canSettle ? doMarkPaid : undefined}
        onKeyDown={!mine && canSettle ? (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            doMarkPaid();
          }
        } : undefined}
        aria-label={!mine && canSettle ? `Record ${horizonTitle}` : undefined}
      >
        <ConfettiBurst active={celebrate && !dataSaverActive} />
        <div className="horizon-settle-card-top">
          <div className="horizon-settle-avatars" aria-hidden="true">
            {avatar(debtorMember, t.fromLabel)}
            <span className="horizon-settle-arrow">→</span>
            {avatar(creditorMember, t.toLabel)}
          </div>
          <div className="horizon-settle-card-copy">
            <p className="horizon-settle-card-title">{horizonTitle}</p>
            {mine && upiId ? <p className="horizon-settle-upi">{upiId}</p> : null}
            {note ? <p className="horizon-settle-note">{note}</p> : null}
          </div>
          <span className="horizon-settle-amount amount-mono" style={{ color: horizonAmountColor }}>
            {visualPolish ? (
              <span className="money-text">
                {(() => {
                  const formatted = formatAmount(t.amount, currencySymbol);
                  const dot = formatted.lastIndexOf('.');
                  if (dot < 0 || formatted.length - dot > 3) return formatted;
                  return (
                    <>
                      <span className="money-text-whole">{formatted.slice(0, dot)}</span>
                      <span className="money-text-frac">{formatted.slice(dot)}</span>
                    </>
                  );
                })()}
              </span>
            ) : (
              formatAmount(t.amount, currencySymbol)
            )}
          </span>
        </div>
        {mine && canSettle ? (
          <div className="horizon-settle-actions" onClick={(e) => e.stopPropagation()}>
            {isYouReceiver ? (
              <button
                type="button"
                className={`horizon-settle-btn secondary${visualPolish ? ' horizon-settle-btn--remind' : ''}`}
                disabled={reminderStatus === 'sending' || reminderStatus === 'sent' || reminderStatus === 'rateLimited'}
                onClick={() => { void handleRemind(); }}
              >
                {horizonRemindLabel}
              </button>
            ) : null}
            <button
              type="button"
              className="horizon-settle-btn primary horizon-settle-btn--cta"
              onClick={doMarkPaid}
            >
              {visualPolish
                ? (isYouPayer ? 'Pay' : 'Mark paid')
                : (isYouPayer ? 'Pay now' : 'Record payment')}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`traveler-settlement-card${isTorn ? ' perforated-tear-active' : ''}`}
      style={{
        position: 'relative',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: '28px',
        padding: '18px 20px',
        marginBottom: '12px',
        boxShadow: 'var(--shadow-sm)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <ConfettiBurst active={celebrate && !dataSaverActive} />
      <div
        className="traveler-settlement-main-row"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          width: '100%',
        }}
      >
        {/* Large 56px Avatar */}
        <div
          onClick={onMemberClick ? () => onMemberClick(otherMemberId) : undefined}
          style={{ cursor: onMemberClick ? 'pointer' : undefined, flexShrink: 0 }}
        >
          {displayAvatarUrl ? (
            <img
              src={displayAvatarUrl}
              alt={displayName}
              loading="lazy"
              decoding="async"
              className="traveler-settlement-avatar"
              style={{
                width: '56px',
                height: '56px',
                minWidth: '56px',
                minHeight: '56px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid var(--bg-surface)',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.14)',
                display: 'block',
              }}
            />
          ) : (
            <div
              className="traveler-settlement-avatar"
              style={{
                width: '56px',
                height: '56px',
                minWidth: '56px',
                minHeight: '56px',
                borderRadius: '50%',
                background: avatarColorForName(displayName),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '20px',
                border: '2px solid var(--bg-surface)',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.14)',
              }}
            >
              {initial(displayName)}
            </div>
          )}
        </div>

        {/* Member Name & Debt Info */}
        <div
          className="traveler-settlement-info"
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
          }}
        >
          <h3
            className="traveler-settlement-name"
            onClick={onMemberClick ? () => onMemberClick(otherMemberId) : undefined}
            style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              margin: 0,
              cursor: onMemberClick ? 'pointer' : undefined,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {isYouPayer ? t.toLabel : isYouReceiver ? t.fromLabel : t.fromLabel}
          </h3>
          <p
            className="traveler-settlement-desc"
            style={{
              fontSize: '13.5px',
              color: 'var(--text-secondary)',
              margin: 0,
              lineHeight: 1.4,
            }}
          >
            {isYouPayer ? (
              <>
                You owe{' '}
                <strong
                  className="traveler-settlement-amount owe"
                  style={{
                    color: 'var(--accent-orange, #FF7A00)',
                    fontFamily: 'var(--font-family-mono)',
                    fontWeight: 700,
                    fontSize: '15px',
                  }}
                >
                  {currencySymbol}
                  {formatMoneyNumber(t.amount, currencySymbol)}
                </strong>
              </>
            ) : isYouReceiver ? (
              <>
                Owes you{' '}
                <strong
                  className="traveler-settlement-amount owed"
                  style={{
                    color: 'var(--primary-accent, #0F6F63)',
                    fontFamily: 'var(--font-family-mono)',
                    fontWeight: 700,
                    fontSize: '15px',
                  }}
                >
                  {currencySymbol}
                  {formatMoneyNumber(t.amount, currencySymbol)}
                </strong>
              </>
            ) : (
              <>
                Owes {t.toLabel}{' '}
                <strong
                  className="traveler-settlement-amount owed"
                  style={{
                    color: 'var(--primary-accent, #0F6F63)',
                    fontFamily: 'var(--font-family-mono)',
                    fontWeight: 700,
                    fontSize: '15px',
                  }}
                >
                  {currencySymbol}
                  {formatMoneyNumber(t.amount, currencySymbol)}
                </strong>
              </>
            )}
          </p>
          {note && (
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
              {note}
            </p>
          )}
        </div>

        {/* Audit breakdown button */}
        {showExplainNumber && (
        <button
          type="button"
          onClick={() => setShowAudit(!showAudit)}
          aria-expanded={showAudit}
          aria-label={showAudit ? 'Hide settlement breakdown' : 'Why this amount?'}
          title={showAudit ? 'Hide settlement breakdown' : 'Why this amount?'}
          className="traveler-settlement-audit-btn"
        >
          ⓘ Why?
        </button>
        )}
      </div>

      {/* Main Settle Up Action Button */}
      {canSettle ? (
        !customOpen ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('success');
              fireCelebration();
              const parties = settlementPartiesForRecorder(t, myMemberId, groups);
              onSettle(parties.fromMemberId, parties.toMemberId, t.amount, t.fromLabel, t.toLabel, t.amount);
            }}
            className="traveler-settlement-btn-settle"
            style={{
              width: '100%',
              padding: '13px 20px',
              background: 'linear-gradient(135deg, #FF7A00 0%, #EA580C 100%)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '9999px',
              fontSize: '14px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(255, 122, 0, 0.28)',
              cursor: 'pointer',
              transition: 'transform 0.15s ease, filter 0.15s ease',
            }}
          >
            <span>Settle Up</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', paddingTop: '4px' }}>
            <div className="u-row-8">
              <input
                type="text"
                inputMode="decimal"
                className="input-field"
                placeholder={t.amount.toFixed(2)}
                title="Custom settlement amount"
                autoFocus
                value={customValue}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^\d*\.?\d*$/.test(v)) onCustomChange(v);
                }}
                style={{ flex: 1, padding: '8px 12px', fontSize: '14px', height: '38px', margin: 0 }}
              />
              <button
                type="button"
                className="gradient-btn"
                style={{ padding: '0 16px', height: '38px', borderRadius: '9999px', fontSize: '12px', fontWeight: 700 }}
                onClick={() => {
                  triggerHaptic('success');
                  fireCelebration();
                  const parties = settlementPartiesForRecorder(t, myMemberId, groups);
                  onSettle(parties.fromMemberId, parties.toMemberId, settleAmount, t.fromLabel, t.toLabel, t.amount);
                  onToggleCustom();
                  onCustomChange('');
                }}
              >
                Settle {formatAmount(settleAmount, currencySymbol)}
              </button>
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '0 12px', height: '38px', borderRadius: '9999px', fontSize: '12px' }}
                onClick={onToggleCustom}
                aria-label="Cancel custom amount"
              >
                Cancel
              </button>
            </div>

            {/* Quick Percentage Split Chips */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap', paddingTop: '4px' }}>
              <span className="u-hint">Quick Split:</span>
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className="split-preset-chip"
                  style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '9999px' }}
                  onClick={() => {
                    triggerHaptic('light');
                    const amt = Math.round((t.amount * (pct / 100)) * 100) / 100;
                    onCustomChange(String(amt));
                  }}
                >
                  {pct}% ({currencySymbol} {Math.round(t.amount * (pct / 100))})
                </button>
              ))}
            </div>
          </div>
        )
      ) : (
        <div style={{ textAlign: 'center', padding: '8px 0', fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
          Settlement recorded by {t.fromLabel} or admins
        </div>
      )}

      {/* Auxiliary Action Pill Bar — compact summary folds UPI / Card / Remind under More */}
      <div
        className="traveler-settlement-actions-bar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: '10px',
          borderTop: '1px solid var(--border-color)',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {!compactSummaryOn && (isUpiEnabled || isGlobalRailsEnabled) && canSettle && (
            <button
              type="button"
              className="traveler-settlement-action-chip upi"
              style={{
                padding: '5px 10px',
                borderRadius: '9999px',
                fontSize: '11.5px',
                fontWeight: 700,
                background: 'rgba(63, 203, 189, 0.1)',
                color: 'var(--primary-accent)',
                border: '1px solid rgba(63, 203, 189, 0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
              }}
              onClick={() => onOpenUpi?.(t)}
              title={isGlobalRailsEnabled ? "1-Tap Settlement Rails (Revolut, Venmo, Cash App, PayPal, UPI, IBAN)" : "1-Tap UPI Settlement (GPay, PhonePe, Paytm, or Dynamic QR)"}
            >
              {isGlobalRailsEnabled && baseCurrency?.toUpperCase() !== 'INR' ? '⚡ Pay Rails' : '⚡ UPI Pay'}
            </button>
          )}

          {canSettle && !customOpen && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              style={{
                padding: '5px 10px',
                borderRadius: '9999px',
                fontSize: '11.5px',
                fontWeight: 600,
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
              }}
              onClick={onToggleCustom}
            >
              <IconEdit size={12} />
              <span>Custom Amt</span>
            </button>
          )}

          {compactSummaryOn && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              aria-expanded={moreOpen}
              style={{
                padding: '5px 10px',
                borderRadius: '9999px',
                fontSize: '11.5px',
                fontWeight: 600,
                background: moreOpen ? 'rgba(47, 111, 237, 0.08)' : 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
              }}
              onClick={() => setMoreOpen((v) => !v)}
            >
              More
            </button>
          )}
        </div>

        <div className="u-row-6">
          {(!compactSummaryOn || moreOpen) && members[t.fromMemberId]?.linkedUserId && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              style={{
                padding: '5px 10px',
                borderRadius: '9999px',
                fontSize: '11.5px',
                fontWeight: 600,
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
                opacity: reminderStatus === 'sending' || reminderStatus === 'sent' || reminderStatus === 'rateLimited' ? 0.5 : 1,
              }}
              onClick={handleRemind}
              disabled={reminderStatus === 'sending' || reminderStatus === 'sent' || reminderStatus === 'rateLimited'}
            >
              {remindLabel}
            </button>
          )}

          {(!compactSummaryOn || moreOpen) && isShareCardEnabled && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              style={{
                padding: '5px 10px',
                borderRadius: '9999px',
                fontSize: '11.5px',
                fontWeight: 600,
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
              }}
              onClick={() => { void handleShareCard(); }}
              title="Share a settlement card image via WhatsApp"
            >
              <IconShare size={12} />
              <span>Card</span>
            </button>
          )}

          {compactSummaryOn && moreOpen && (isUpiEnabled || isGlobalRailsEnabled) && canSettle && (
            <button
              type="button"
              className="traveler-settlement-action-chip upi"
              style={{
                padding: '5px 10px',
                borderRadius: '9999px',
                fontSize: '11.5px',
                fontWeight: 700,
                background: 'rgba(63, 203, 189, 0.1)',
                color: 'var(--primary-accent)',
                border: '1px solid rgba(63, 203, 189, 0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
              }}
              onClick={() => onOpenUpi?.(t)}
              title={isGlobalRailsEnabled ? "1-Tap Settlement Rails (Revolut, Venmo, Cash App, PayPal, UPI, IBAN)" : "1-Tap UPI Settlement (GPay, PhonePe, Paytm, or Dynamic QR)"}
            >
              {isGlobalRailsEnabled && baseCurrency?.toUpperCase() !== 'INR' ? '⚡ Pay Rails' : '⚡ UPI Pay'}
            </button>
          )}
        </div>
      </div>

      {/* Audit Breakdown dropdown */}
      {showExplainNumber && showAudit && (
        <div
          className="traveler-settlement-audit-panel"
          style={{
            marginTop: '8px',
            padding: '12px 14px',
            background: 'rgba(15, 23, 42, 0.03)',
            borderRadius: '16px',
            border: '1px solid var(--border-color)',
            fontSize: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <h5 style={{ fontWeight: 600, color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px', margin: 0 }}>
            Settlement Calculation Details
          </h5>

          <div>
            <strong style={{ color: 'var(--color-danger, #F87171)' }}>{fromAudit.nodeName} debt source:</strong>
            <div style={{ paddingLeft: '8px', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {fromAudit.members.map((m) => (
                <div key={m.memberId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px' }}>
                  <span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{m.name}</span>
                    <span style={{ color: 'var(--text-muted)', marginLeft: '4px' }}>
                      (Paid: {formatAmount(m.totalPaid, currencySymbol)}, Share: {formatAmount(m.totalOwed, currencySymbol)})
                    </span>
                  </span>
                  <span
                    style={{
                      fontWeight: 700,
                      fontFamily: 'var(--font-family-mono)',
                      color: m.netBalance < 0 ? 'var(--color-danger, #F87171)' : 'var(--color-success, #34D399)',
                    }}
                  >
                    {m.netBalance >= 0 ? '+' : ''}{formatAmount(m.netBalance, currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <strong style={{ color: 'var(--color-success, #34D399)' }}>{toAudit.nodeName} credit source:</strong>
            <div style={{ paddingLeft: '8px', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {toAudit.members.map((m) => (
                <div key={m.memberId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px' }}>
                  <span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{m.name}</span>
                    <span style={{ color: 'var(--text-muted)', marginLeft: '4px' }}>
                      (Paid: {formatAmount(m.totalPaid, currencySymbol)}, Share: {formatAmount(m.totalOwed, currencySymbol)})
                    </span>
                  </span>
                  <span
                    style={{
                      fontWeight: 700,
                      fontFamily: 'var(--font-family-mono)',
                      color: m.netBalance < 0 ? 'var(--color-danger, #F87171)' : 'var(--color-success, #34D399)',
                    }}
                  >
                    {m.netBalance >= 0 ? '+' : ''}{formatAmount(m.netBalance, currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {(() => {
            const seen = new Set<string>();
            const bills = [...fromAudit.members, ...toAudit.members].flatMap((m) =>
              m.contributions.map((c) => ({ ...c, memberName: m.name }))
            ).filter((c) => {
              if (seen.has(c.expenseId)) return false;
              seen.add(c.expenseId);
              return true;
            }).slice(0, 12);
            if (bills.length === 0) return null;
            return (
              <div>
                <strong style={{ color: 'var(--text-primary)' }}>Bills in this balance</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {bills.map((c) => (
                    <li key={c.expenseId} style={{ color: 'var(--text-secondary)', fontSize: '11.5px' }}>
                      {c.title} · {c.date} · {c.net >= 0 ? '+' : '−'}{formatAmount(Math.abs(c.net), currencySymbol)}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

export function BalancesSettlements({
  trip,
  balances,
  groups,
  transfers,
  activeTripExpenses,
  onSettle,
  isAdmin,
  myMemberId,
  members,
  onOpenSquadBadges,
  onMemberClick,
}: Props) {
  const canSettleTransfer = (t: Transfer) => {
    if (isAdmin) return true;
    if (!myMemberId) return false;

    // Check direct involvement
    if (t.fromMemberId === myMemberId || t.toMemberId === myMemberId) return true;

    // If the debtor node is a group, any participant of that group can settle
    if (t.from.startsWith('group:')) {
      const fromGroupId = t.from.slice('group:'.length);
      const fromGroup = groups.find((g) => g.id === fromGroupId);
      if (fromGroup && fromGroup.memberIds.includes(myMemberId)) {
        return true;
      }
    }

    // If the creditor node is a group, any participant of that group can settle
    if (t.to.startsWith('group:')) {
      const toGroupId = t.to.slice('group:'.length);
      const toGroup = groups.find((g) => g.id === toGroupId);
      if (toGroup && toGroup.memberIds.includes(myMemberId)) {
        return true;
      }
    }

    return false;
  };
  const currencySymbol = getCurrencySymbol(trip.baseCurrency);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [customOpenKeys, setCustomOpenKeys] = useState<Record<string, boolean>>({});
  const [upiTargetTransfer, setUpiTargetTransfer] = useState<Transfer | null>(null);

  // UpiPaymentModal owns its own Back/Escape stack — do not double-register here

  const isUpiEnabled = useTripStore((s) => s.isFeatureEnabled('enableUpiPayments', { tripId: trip.id }));
  const isHorizonUi = useTripStore((s) => s.isFeatureEnabled('enableHorizonUi', { tripId: trip.id }));
  const isWebVisualPolish = useTripStore((s) => s.isFeatureEnabled('enableWebVisualPolish', { tripId: trip.id }));
  const isTripBudgetEnabled = useTripStore((s) => s.isFeatureEnabled('enableTripBudget', { tripId: trip.id }));
  const isGlobalRailsEnabled = useTripStore((s) => s.isFeatureEnabled('enableGlobalPaymentRails', { tripId: trip.id }));
  const isShareCardEnabled = useTripStore((s) => s.isFeatureEnabled('enableWhatsAppSettlementShare', { tripId: trip.id }));
  // With the new pass back on, it owns the settled-travelers bar (so this section drops its copy) and the labels that separate your balance from the group total.
  const passBackOn = useTripStore((s) => s.isFeatureEnabled('enableTravelerPassBack'));
  const isSimplifyToggleActive = useTripStore((s) => s.isFeatureEnabled('enableSimplifyDebtsToggle', { tripId: trip.id }));
  const setTripSimplifyDebts = useTripStore((s) => s.setTripSimplifyDebts);
  const [showSimplifyInfo, setShowSimplifyInfo] = useState(false);
  const simplifyInfoRef = useRef<HTMLDivElement>(null);
  const closeSimplifyInfo = useCallback(() => setShowSimplifyInfo(false), []);
  useHistoryBack(showSimplifyInfo, closeSimplifyInfo);
  useFocusTrap(simplifyInfoRef, showSimplifyInfo, false, closeSimplifyInfo);
  const isSimplified = trip.simplifyDebts !== false;
  const isApprovalThresholdEnabled = useTripStore((s) => s.isFeatureEnabled('enableExpenseApprovalThreshold', { tripId: trip.id }));
  const updateApprovalThreshold = useTripStore((s) => s.updateApprovalThreshold);
  const [thresholdInput, setThresholdInput] = useState(trip.approvalThreshold != null ? String(trip.approvalThreshold) : '');

  const setCustom = (rowKey: string, v: string) => setCustomAmounts({ ...customAmounts, [rowKey]: v });
  const toggleCustomOpen = (rowKey: string) => setCustomOpenKeys({ ...customOpenKeys, [rowKey]: !customOpenKeys[rowKey] });

  const [remindAllStatus, setRemindAllStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  /** Flutter: Settle up opens the detailed settle sheet (portaled under polish). */
  const [settleDetailOpen, setSettleDetailOpen] = useState(false);
  useHistoryBack(settleDetailOpen, () => setSettleDetailOpen(false));
  const remindableTransfers = transfers.filter((t) => members[t.fromMemberId]?.linkedUserId);
  const remindableCount = remindableTransfers.length;
  const handleRemindAll = async () => {
    triggerHaptic('light');
    setRemindAllStatus('sending');
    // Each send is independently best-effort (sendPushNotification never
    // throws) and the server's 24h-per-pair cooldown still applies per
    // transfer -- so this just fans out the same single reminder every
    // row's own button already sends, batched into one tap.
    await Promise.all(
      remindableTransfers.map((t) =>
        sendPushNotification(
          [members[t.fromMemberId]!.linkedUserId as string],
          trip.name || 'Trip Tracker',
          'settlement_reminder',
          { toLabel: t.toLabel, amount: formatMoneyNumber(t.amount, currencySymbol), currency: currencySymbol, fromMemberId: t.fromMemberId, toMemberId: t.toMemberId },
          trip.id
        )
      )
    );
    setRemindAllStatus('done');
    setTimeout(() => setRemindAllStatus('idle'), 3000);
  };

  const heroRef = useRef<HTMLDivElement>(null);
  const [isStickyBarVisible, setIsStickyBarVisible] = useState(false);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const isPast = !entry.isIntersecting && entry.boundingClientRect.top < 80;
        setIsStickyBarVisible(isPast);
      },
      { threshold: 0 }
    );
    observer.observe(el);

    const pane = document.querySelector('.tab-pane');
    const handlePaneScroll = () => {
      if (heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect();
        setIsStickyBarVisible(rect.bottom <= 60);
      }
    };
    pane?.addEventListener('scroll', handlePaneScroll, { passive: true });

    return () => {
      observer.disconnect();
      pane?.removeEventListener('scroll', handlePaneScroll);
    };
  }, []);


  const totalOutstanding = transfers.reduce((sum, t) => sum + t.amount, 0);
  const isFullySettled = transfers.length === 0;

  const myBalanceObj = myMemberId ? balances.find((b) => b.memberId === myMemberId) : null;
  const myNetBalance = myBalanceObj ? myBalanceObj.balance : 0;

  const myGroupObj = myMemberId ? groups.find((g) => g.memberIds.includes(myMemberId)) : undefined;
  const myGroup = myGroupObj ? {
    id: myGroupObj.id,
    name: myGroupObj.name,
    balance: Number(myGroupObj.memberIds.reduce((sum, mid) => {
      const b = balances.find((bal) => bal.memberId === mid);
      return sum + (b ? b.balance : 0);
    }, 0).toFixed(2)),
    otherMemberNames: myGroupObj.memberIds
      .filter((id) => id !== myMemberId)
      .map((id) => members[id]?.name || 'Traveler'),
  } : undefined;
  const myWallet = myMemberId
    ? memberCashAndShare(activeTripExpenses, myMemberId)
    : { paid: 0, share: 0 };

  const totalSpent = activeTripExpenses
    .filter((e) => !e.isSettlement && !e.title.startsWith('Settlement:') && e.approvalStatus !== 'pending_approval')
    .reduce((sum, e) => sum + netAmount(e), 0);
  const settledSoFar = activeTripExpenses.filter((e) => e.isSettlement).reduce((sum, e) => sum + e.amount, 0);

  // Horizon position hero — same numbers as boarding pass; layout matches Flutter HorizonPositionHero.
  const iAmIn = Boolean(myMemberId);
  const heroBalance = iAmIn
    ? (myGroup ? myGroup.balance : myNetBalance)
    : totalOutstanding;
  const iAmSquare = iAmIn && Math.abs(heroBalance) < 0.01;
  const heroName = myGroup?.name ?? 'You';
  const heroLabel = !iAmIn
    ? (isFullySettled ? 'All square' : 'Still to settle')
    : iAmSquare
      ? (isFullySettled ? 'All square' : "You're square · others still owe")
      : myGroup
        ? (heroBalance > 0 ? `${heroName} is owed` : `${heroName} owes`)
        : (heroBalance > 0 ? 'You are owed' : 'You owe');
  const horizonEyebrow = iAmIn && !iAmSquare && !myGroup ? 'Your position' : heroLabel;
  const horizonTone = !iAmIn || iAmSquare ? 0 : (heroBalance > 0 ? 1 : -1);
  const horizonAmount = `${!iAmIn || iAmSquare ? '' : (heroBalance > 0 ? '+' : '−')}${formatAmount(Math.abs(heroBalance), currencySymbol)}`;
  const horizonCaption = !iAmIn || iAmSquare ? '' : (heroBalance > 0 ? 'owed to you' : 'you owe');
  const horizonStats: Array<{ label: string; value: string }> = [
    ...(iAmIn
      ? [
          { label: 'Your share', value: formatAmount(myWallet.share, currencySymbol) },
          { label: 'You paid', value: formatAmount(myWallet.paid, currencySymbol) },
        ]
      : []),
    { label: 'Total spent', value: formatAmount(totalSpent, currencySymbol) },
  ];
  const orderedTransfers = isHorizonUi ? horizonSettleOrder(transfers, myMemberId) : transfers;
  const showFlutterSettlePlan = isHorizonUi && isWebVisualPolish;

  const settlePlanRows: HorizonPlanRowModel[] = showFlutterSettlePlan
    ? orderedTransfers.map((t) => {
        const isYouPayer = !t.from.startsWith('group:') && t.fromMemberId === myMemberId;
        const isYouReceiver = !t.to.startsWith('group:') && t.toMemberId === myMemberId;
        const sign: -1 | 0 | 1 = isYouReceiver ? 1 : isYouPayer ? -1 : 0;
        const youLabel = 'You';
        const title = isYouReceiver
          ? `${t.fromLabel} → ${youLabel}`
          : isYouPayer
            ? `${youLabel} → ${t.toLabel}`
            : `${t.fromLabel} → ${t.toLabel}`;
        const subtitle = isYouReceiver ? 'Owes you' : isYouPayer ? 'You pay' : 'Not you';
        const fromMember = members[t.fromMemberId];
        return {
          key: `${t.from}|${t.to}`,
          fromName: t.fromLabel,
          fromAvatarUrl: fromMember?.avatarUrl,
          title,
          subtitle,
          amount: formatAmount(t.amount, currencySymbol),
          sign,
          onTap: () => setSettleDetailOpen(true),
        };
      })
    : [];

  const settledMemberCount = balances.filter((b) => Math.abs(b.balance) < 0.01).length;
  const settledPct = balances.length > 0 ? Math.round((settledMemberCount / balances.length) * 100) : 100;

  const travelerNames = balances
    .filter((b) => b.memberId !== myMemberId)
    .map((b) => members[b.memberId]?.name)
    .filter((name): name is string => Boolean(name));
  const lastUpdatedAt = Math.max(trip.updatedAt, ...activeTripExpenses.map((e) => e.updatedAt));

  const handleScrollToTop = () => {
    const pane = document.querySelector('.tab-pane');
    if (pane) {
      pane.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div id="balances-section">
      <StickyBalanceBar
        trip={trip}
        currencySymbol={currencySymbol}
        totalOutstanding={totalOutstanding}
        myNetBalance={myNetBalance}
        isFullySettled={isFullySettled}
        isVisible={isStickyBarVisible}
        onScrollToTop={handleScrollToTop}
      />

      {/* Horizon position hero, or Calm boarding-pass flip card */}
      <div ref={heroRef} style={{ marginTop: '16px' }}>
        {isHorizonUi ? (
          <HorizonPositionHero
            eyebrow={horizonEyebrow}
            amount={horizonAmount}
            caption={horizonCaption}
            tone={horizonTone}
            stats={horizonStats}
          />
        ) : (
          <BoardingPassHeroCard
            trip={trip}
            currencySymbol={currencySymbol}
            totalOutstanding={totalOutstanding}
            isFullySettled={isFullySettled}
            transfers={transfers}
            balancesCount={balances.length}
            currentMember={myMemberId ? members[myMemberId] : undefined}
            onOpenSquadBadges={onOpenSquadBadges}
            myNetBalance={myNetBalance}
            myWallet={myWallet}
            myGroup={myGroup}
            settledMemberCount={settledMemberCount}
            travelerNames={travelerNames}
            lastUpdatedAt={lastUpdatedAt}
            totalSpent={totalSpent}
            settledSoFar={settledSoFar}
          />
        )}
        {isHorizonUi && isWebVisualPolish && isTripBudgetEnabled ? (
          <HorizonBudgetPace trip={trip} expenses={activeTripExpenses} />
        ) : null}
      </div>

      {/* 1. Suggested Settlements — Horizon "Settle up" or Calm "Who owes who" */}
      <section className="settlements-section" style={{ marginTop: '20px' }} aria-label={isHorizonUi ? 'Settle up' : 'Who owes who settlements'}>
        {!showFlutterSettlePlan ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '12px',
            padding: '0 4px',
          }}
        >
          <div className="u-row-8" style={{ flexDirection: isHorizonUi ? 'column' : 'row', alignItems: isHorizonUi ? 'flex-start' : 'center', gap: isHorizonUi ? 4 : 8 }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {isHorizonUi ? 'Settle up' : 'Who owes who'}
            </h2>
            {isHorizonUi ? (
              !isFullySettled ? (
                <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
                  {transfers.length === 1
                    ? '1 payment clears the whole trip.'
                    : `${transfers.length} payments clear the whole trip.`}
                </p>
              ) : null
            ) : (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: '9999px',
                background: isFullySettled ? 'rgba(16, 185, 129, 0.12)' : 'rgba(63, 203, 189, 0.12)',
                color: isFullySettled ? 'var(--color-success)' : 'var(--primary-accent)',
              }}
            >
              {isFullySettled ? 'All Settled' : `${transfers.length} Action${transfers.length === 1 ? '' : 's'}`}
            </span>
            )}
          </div>

          <div className="u-row-8">
            {isAdmin && remindableCount >= 2 && (
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '9999px' }}
                disabled={remindAllStatus === 'sending'}
                onClick={handleRemindAll}
              >
                {remindAllStatus === 'sending' ? 'Sending…' : remindAllStatus === 'done' ? '✓ Reminded' : `🔔 Remind all (${remindableCount})`}
              </button>
            )}
            <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.15 }}>
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  fontFamily: 'var(--font-family-mono)',
                  color: isFullySettled ? 'var(--color-success)' : 'var(--accent-orange, #FF7A00)',
                }}
              >
                {isFullySettled ? formatAmount(0, currencySymbol) : formatAmount(totalOutstanding, currencySymbol)}
              </span>
              {passBackOn && !isFullySettled ? (
                <span style={{ fontSize: '11px', fontFamily: 'var(--font-family-mono)', color: 'var(--text-muted)' }}>group to settle</span>
              ) : null}
            </span>
          </div>
        </div>
        ) : null}

        {isApprovalThresholdEnabled && isAdmin && (
          <div style={{ padding: '10px 4px', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label htmlFor="approval-threshold-input" style={{ fontSize: '12px', color: 'var(--text-secondary)', flexShrink: 0 }}>
              Require 2nd approval above
            </label>
            <input
              id="approval-threshold-input"
              type="number"
              min="0"
              inputMode="decimal"
              placeholder="Off"
              className="input-field"
              style={{ width: '90px', fontSize: '13px', padding: '5px 8px' }}
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              onBlur={() => {
                const parsed = thresholdInput.trim() === '' ? null : Number(thresholdInput);
                void updateApprovalThreshold(trip.id, Number.isFinite(parsed) && (parsed as number) > 0 ? parsed : null);
              }}
            />
            <span className="u-hint">{currencySymbol}</span>
          </div>
        )}

        {isSimplifyToggleActive && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 4px',
              marginBottom: '14px',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                background: 'var(--bg-page)',
                borderRadius: '9999px',
                padding: '2px',
                gap: '2px',
              }}
            >
              <button
                type="button"
                style={{
                  border: 'none',
                  padding: '4px 11px',
                  borderRadius: '9999px',
                  background: isSimplified ? 'var(--bg-surface)' : 'transparent',
                  color: isSimplified ? 'var(--primary-accent)' : 'var(--text-muted)',
                  fontWeight: isSimplified ? 700 : 500,
                  fontSize: '11px',
                  boxShadow: isSimplified ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onClick={() => {
                  triggerHaptic('light');
                  setTripSimplifyDebts(trip.id, true);
                }}
              >
                ⚡ Simplified
              </button>
              <button
                type="button"
                style={{
                  border: 'none',
                  padding: '4px 11px',
                  borderRadius: '9999px',
                  background: !isSimplified ? 'var(--bg-surface)' : 'transparent',
                  color: !isSimplified ? 'var(--primary-accent)' : 'var(--text-muted)',
                  fontWeight: !isSimplified ? 700 : 500,
                  fontSize: '11px',
                  boxShadow: !isSimplified ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onClick={() => {
                  triggerHaptic('light');
                  setTripSimplifyDebts(trip.id, false);
                }}
              >
                👥 Direct Debts
              </button>
            </div>
          </div>
        )}

        {showSimplifyInfo && createPortal(
          <div
            ref={simplifyInfoRef}
            tabIndex={-1}
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settlement-algorithm-title"
            onClick={closeSimplifyInfo}
          >
            <div
              className="modal-card"
              style={{
                maxWidth: '420px',
                width: '100%',
                padding: '20px',
                borderRadius: 'var(--border-radius-lg)',
                background: 'var(--bg-surface, #ffffff)',
                border: '1px solid var(--border-color)',
                boxShadow: 'var(--shadow-lg)',
                color: 'var(--text-primary)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 id="settlement-algorithm-title" style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Settlement Algorithm
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSimplifyInfo(false)}
                  aria-label="Close"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  <IconClose size={18} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                <div style={{ padding: '10px 12px', borderRadius: '10px', background: isSimplified ? 'rgba(15, 111, 99, 0.08)' : 'var(--bg-page)', border: isSimplified ? '1px solid rgba(15, 111, 99, 0.28)' : '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <IconSparkles size={14} /><span>Simplified Debts</span>
                    {isSimplified && <span style={{ fontSize: '11px', padding: '1px 6px', borderRadius: '4px', background: 'var(--primary-accent)', color: '#fff' }}>Active</span>}
                  </div>
                  <div>
                    Uses a greedy flow algorithm to minimize the total number of payments across the trip. A member might pay someone they didn't directly split with, but the net group money balances out with fewer total bank transfers.
                  </div>
                </div>

                <div style={{ padding: '10px 12px', borderRadius: '10px', background: !isSimplified ? 'rgba(15, 111, 99, 0.08)' : 'var(--bg-page)', border: !isSimplified ? '1px solid rgba(15, 111, 99, 0.28)' : '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <IconMembers size={14} /><span>Direct Bilateral Debts</span>
                    {!isSimplified && <span style={{ fontSize: '11px', padding: '1px 6px', borderRadius: '4px', background: 'var(--primary-accent)', color: '#fff' }}>Active</span>}
                  </div>
                  <div>
                    You only reimburse the exact person who fronted the money for your share. No debt routing through third parties. Great if you prefer direct 1-on-1 settlements with the payer.
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ padding: '8px 18px', fontSize: '13px', borderRadius: '8px' }}
                  onClick={() => setShowSimplifyInfo(false)}
                >
                  Got it
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

        {!isFullySettled && balances.length > 0 && !passBackOn && (
          <div style={{ padding: '0 4px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>
              <span>{settledMemberCount} of {balances.length} settled up</span>
              <span>{settledPct}%</span>
            </div>
            <div style={{ height: '6px', borderRadius: '9999px', background: 'var(--bg-page)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: '100%',
                  borderRadius: '9999px',
                  background: 'linear-gradient(90deg, var(--primary-accent), var(--color-success))',
                  transformOrigin: 'left',
                  transform: `scaleX(${settledPct / 100})`,
                  transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
          </div>
        )}

        {/* Debt Simplification & Transparency Info */}
        {!isFullySettled && transfers.length > 0 && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'var(--bg-glass-card, rgba(255, 255, 255, 0.04))',
              border: '1px solid var(--border-color, rgba(255, 255, 255, 0.08))',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div className="u-row-8">
              <span style={{ display: 'inline-flex', color: 'var(--primary-accent)' }}><IconSparkles size={16} /></span>
              <div>
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {isSimplified ? 'Simplified Settlements' : 'Direct Settlements'}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  {isSimplified
                    ? `Minimizes group debt to just ${transfers.length} direct ${transfers.length === 1 ? 'payment' : 'payments'}`
                    : 'Each person settles directly with who paid'}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="secondary-btn"
              style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '8px', whiteSpace: 'nowrap' }}
              onClick={() => setShowSimplifyInfo(true)}
            >
              How it works
            </button>
          </div>
        )}

        {/* Transfer Cards List — Flutter settle plan when polish ON; else Horizon cards / Calm groups */}
        {showFlutterSettlePlan ? (
          <>
            <HorizonSettlePlan
              rows={settlePlanRows}
              onSettleUp={
                transfers.length > 0
                  ? () => setSettleDetailOpen(true)
                  : undefined
              }
            />
            {settleDetailOpen && transfers.length > 0
              ? createPortal(
                  <div
                    className="horizon-settle-sheet-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Settle up"
                    data-testid="horizon-settle-sheet"
                    onClick={() => setSettleDetailOpen(false)}
                  >
                    <div
                      className="horizon-settle-sheet polish-app-sheet"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="polish-app-sheet-handle" aria-hidden="true">
                        <span className="polish-app-sheet-handle-bar" />
                      </div>
                      <div className="polish-app-sheet-header">
                        <h3 className="polish-app-sheet-title">Settle up</h3>
                        <button
                          type="button"
                          className="horizon-budget-pace-icon-btn"
                          aria-label="Close"
                          onClick={() => setSettleDetailOpen(false)}
                        >
                          <IconClose size={18} />
                        </button>
                      </div>
                      <div className="horizon-settle-list horizon-settle-sheet-body">
                        <p className="horizon-settle-list-intro">
                          {transfers.length === 1
                            ? '1 payment clears the whole trip.'
                            : `${transfers.length} payments clear the whole trip.`}
                        </p>
                        {orderedTransfers.map((t) => {
                          const rowKey = `${t.from}|${t.to}`;
                          const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
                          return (
                            <TransferRow
                              key={rowKey}
                              transfer={t}
                              rowKey={rowKey}
                              tripId={trip.id}
                              tripName={trip.name}
                              note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                              currencySymbol={currencySymbol}
                              myMemberId={myMemberId}
                              canSettle={canSettleTransfer(t)}
                              customValue={customAmounts[rowKey] || ''}
                              customOpen={!!customOpenKeys[rowKey]}
                              onToggleCustom={() => toggleCustomOpen(rowKey)}
                              onCustomChange={(v) => setCustom(rowKey, v)}
                              onSettle={onSettle}
                              onOpenUpi={(tr) => setUpiTargetTransfer(tr)}
                              isUpiEnabled={isUpiEnabled}
                              isGlobalRailsEnabled={isGlobalRailsEnabled}
                              baseCurrency={trip.baseCurrency}
                              balances={balances}
                              groups={groups}
                              activeTripExpenses={activeTripExpenses}
                              members={members}
                              onMemberClick={onMemberClick}
                              isShareCardEnabled={isShareCardEnabled}
                              horizonUi
                              visualPolish
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>,
                  document.body,
                )
              : null}
          </>
        ) : transfers.length === 0 ? (
          <QuietStatus sentence="Everyone is settled. Nothing left to pay." />
        ) : isHorizonUi ? (
          <div className="horizon-settle-list" data-testid="horizon-settle-list" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {orderedTransfers.map((t) => {
              const rowKey = `${t.from}|${t.to}`;
              const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
              return (
                <TransferRow
                  key={rowKey}
                  transfer={t}
                  rowKey={rowKey}
                  tripId={trip.id}
                  tripName={trip.name}
                  note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                  currencySymbol={currencySymbol}
                  myMemberId={myMemberId}
                  canSettle={canSettleTransfer(t)}
                  customValue={customAmounts[rowKey] || ''}
                  customOpen={!!customOpenKeys[rowKey]}
                  onToggleCustom={() => toggleCustomOpen(rowKey)}
                  onCustomChange={(v) => setCustom(rowKey, v)}
                  onSettle={onSettle}
                  onOpenUpi={(tr) => setUpiTargetTransfer(tr)}
                  isUpiEnabled={isUpiEnabled}
                  isGlobalRailsEnabled={isGlobalRailsEnabled}
                  baseCurrency={trip.baseCurrency}
                  balances={balances}
                  groups={groups}
                  activeTripExpenses={activeTripExpenses}
                  members={members}
                  onMemberClick={onMemberClick}
                  isShareCardEnabled={isShareCardEnabled}
                  horizonUi
                />
              );
            })}
          </div>
        ) : (
          (() => {
            const myTransfers = transfers.filter(
              (t) => (!t.from.startsWith('group:') && t.fromMemberId === myMemberId) || (!t.to.startsWith('group:') && t.toMemberId === myMemberId)
            );
            const otherTransfers = transfers.filter(
              (t) => !myTransfers.includes(t)
            );

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {myTransfers.length > 0 && (
                  <>
                    {otherTransfers.length > 0 && (
                      <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)', padding: '0 4px', marginBottom: '4px' }}>
                        Your Settlements
                      </div>
                    )}
                    {myTransfers.map((t) => {
                      const rowKey = `${t.from}|${t.to}`;
                      const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
                      return (
                        <TransferRow
                          key={rowKey}
                          transfer={t}
                          rowKey={rowKey}
                          tripId={trip.id}
                          tripName={trip.name}
                          note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                          currencySymbol={currencySymbol}
                          myMemberId={myMemberId}
                          canSettle={canSettleTransfer(t)}
                          customValue={customAmounts[rowKey] || ''}
                          customOpen={!!customOpenKeys[rowKey]}
                          onToggleCustom={() => toggleCustomOpen(rowKey)}
                          onCustomChange={(v) => setCustom(rowKey, v)}
                          onSettle={onSettle}
                          onOpenUpi={(t) => setUpiTargetTransfer(t)}
                          isUpiEnabled={isUpiEnabled}
                          isGlobalRailsEnabled={isGlobalRailsEnabled}
                          baseCurrency={trip.baseCurrency}
                          balances={balances}
                          groups={groups}
                          activeTripExpenses={activeTripExpenses}
                          members={members}
                          onMemberClick={onMemberClick}
                          isShareCardEnabled={isShareCardEnabled}
                        />
                      );
                    })}
                  </>
                )}

                {otherTransfers.length > 0 && (
                  <>
                    {myTransfers.length > 0 && (
                      <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)', padding: '0 4px', marginTop: '12px', marginBottom: '4px' }}>
                        Other Group Settlements
                      </div>
                    )}
                    {otherTransfers.map((t) => {
                      const rowKey = `${t.from}|${t.to}`;
                      const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
                      return (
                        <TransferRow
                          key={rowKey}
                          transfer={t}
                          rowKey={rowKey}
                          tripId={trip.id}
                          tripName={trip.name}
                          note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                          currencySymbol={currencySymbol}
                          myMemberId={myMemberId}
                          canSettle={canSettleTransfer(t)}
                          customValue={customAmounts[rowKey] || ''}
                          customOpen={!!customOpenKeys[rowKey]}
                          onToggleCustom={() => toggleCustomOpen(rowKey)}
                          onCustomChange={(v) => setCustom(rowKey, v)}
                          onSettle={onSettle}
                          onOpenUpi={(t) => setUpiTargetTransfer(t)}
                          isUpiEnabled={isUpiEnabled}
                          isGlobalRailsEnabled={isGlobalRailsEnabled}
                          baseCurrency={trip.baseCurrency}
                          balances={balances}
                          groups={groups}
                          activeTripExpenses={activeTripExpenses}
                          members={members}
                          onMemberClick={onMemberClick}
                          isShareCardEnabled={isShareCardEnabled}
                        />
                      );
                    })}
                  </>
                )}
              </div>
            );
          })()
        )}
      </section>

      {/* 1-Tap UPI Payment Deep Link & QR Code Modal */}
      {upiTargetTransfer && (
        <UpiPaymentModal
          fromMember={members[upiTargetTransfer.fromMemberId]}
          toMember={members[upiTargetTransfer.toMemberId]}
          amount={parseFloat(customAmounts[`${upiTargetTransfer.from}|${upiTargetTransfer.to}`]) || upiTargetTransfer.amount}
          currency={trip.baseCurrency}
          tripName={trip.name}
          onClose={() => setUpiTargetTransfer(null)}
          onConfirmSettled={() => {
            const amt = parseFloat(customAmounts[`${upiTargetTransfer.from}|${upiTargetTransfer.to}`]) || upiTargetTransfer.amount;
            const parties = settlementPartiesForRecorder(upiTargetTransfer, myMemberId, groups);
            onSettle(
              parties.fromMemberId,
              parties.toMemberId,
              amt,
              upiTargetTransfer.fromLabel,
              upiTargetTransfer.toLabel,
              upiTargetTransfer.amount
            );
            setUpiTargetTransfer(null);
          }}
        />
      )}
    </div>
  );
}
